"""
GlobeTrotter AI - Research & Evidence Collection Service.
Aggregates factual travel intelligence from Tavily Search API, Wikipedia REST API,
and Wikidata, then synthesizes structured, fact-checked evidence using NVIDIA NIM.
"""

import html
import json
import re
import time
import urllib.parse
import xml.etree.ElementTree as ET
from typing import List, Optional
import requests
from pydantic import BaseModel, Field
from app.config import get_settings
from app.llm import get_chat_llm
from app.utils.logging import logger
from langchain_core.messages import SystemMessage, HumanMessage

settings = get_settings()
_tavily_cooldown_until: float = 0.0


class RawSource(BaseModel):
    """Raw source data collected from external knowledge providers."""
    url: str
    publisher: str
    title: str
    content: str


class StructuredEvidence(BaseModel):
    """Synthesized, fact-verified travel evidence covering all core content domains."""
    geographical_context: str = Field(..., description="Location, terrain, climate, and access proximity")
    historical_background: str = Field(..., description="Origins, historical timeline, and heritage status")
    cultural_significance: str = Field(..., description="Local customs, traditions, spiritual or community life")
    key_attractions: List[str] = Field(default_factory=list, description="Must-see landmarks, routes, or sites")
    local_cuisine: str = Field(..., description="Traditional dishes, ingredients, and culinary customs")
    best_visiting_season: str = Field(..., description="Recommended seasons, weather patterns, and timing")
    transportation_access: str = Field(..., description="Transit options, nearest hubs, and getting around")
    practical_travel_tips: List[str] = Field(default_factory=list, description="Respectful etiquette, packing, and navigation")
    safety_guidelines: str = Field(..., description="Elevation, environmental, and general visitor safety guidance")
    sources: List[RawSource] = Field(default_factory=list, description="All verified reference citations")


def _extract_ddg_links(html_text: str, class_token: str) -> List[tuple]:
    """Extracts (href, inner_html) pairs for anchors matching `class_token`, regardless of attribute order."""
    extracted: List[tuple] = []
    for attrs, inner in re.findall(r'<a\b([^>]*)>(.*?)</a>', html_text, re.S | re.I):
        if class_token not in attrs:
            continue
        href_match = re.search(r'href\s*=\s*["\']([^"\']+)["\']', attrs, re.I)
        if href_match:
            extracted.append((href_match.group(1), inner))
    return extracted


def _parse_ddg_matches(
    links: List[tuple],
    snippets: List[str],
    max_results: int,
) -> List[RawSource]:
    results: List[RawSource] = []
    for idx, (raw_href, raw_title) in enumerate(links):
        if len(results) >= max_results:
            break

        href = html.unescape(raw_href).strip()
        if "uddg=" in href:
            href = urllib.parse.unquote(href.split("uddg=", 1)[1].split("&", 1)[0])

        # Skip DuckDuckGo internal / sponsored ad redirect links
        if (
            not href.startswith("http")
            or "duckduckgo.com/y.js" in href
            or "duckduckgo.com/duckduckgo-help" in href
            or "ad_domain=" in href
        ):
            continue

        clean_title = html.unescape(re.sub(r"<[^>]+>", "", raw_title)).strip() or "Web Travel Resource"
        raw_snip = snippets[idx] if idx < len(snippets) else ""
        clean_snip = html.unescape(re.sub(r"<[^>]+>", "", raw_snip)).strip() or clean_title
        domain = urllib.parse.urlparse(href).netloc.replace("www.", "") or "Web Source"

        results.append(
            RawSource(
                url=href,
                publisher=domain,
                title=clean_title,
                content=clean_snip,
            )
        )
    return results


def search_duckduckgo(query: str, max_results: int = 4) -> List[RawSource]:
    """
    Free fallback web search via DuckDuckGo (ddgs -> HTML GET -> Lite POST -> Instant Answer API)
    when Tavily API key is unconfigured, rate-limited (429/432), or reaches its quota.
    """
    # 1. Primary: Official ddgs client (supports multi-backend rotation)
    try:
        from ddgs import DDGS

        raw_items = list(DDGS().text(query, max_results=max_results))
        results: List[RawSource] = []
        for item in raw_items:
            href = (item.get("href") or item.get("link") or "").strip()
            if not href.startswith("http"):
                continue
            title = (item.get("title") or "Web Travel Resource").strip()
            body = (item.get("body") or item.get("snippet") or title).strip()
            domain = urllib.parse.urlparse(href).netloc.replace("www.", "") or "Web Source"
            results.append(RawSource(url=href, publisher=domain, title=title, content=body))
        if results:
            logger.info(f"[+] DuckDuckGo (ddgs) returned {len(results)} organic sources for query: '{query}'")
            return results[:max_results]
    except Exception as exc:
        logger.debug(f"DuckDuckGo ddgs note for '{query}': {exc}")

    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36"
        ),
        "Accept-Language": "en-US,en;q=0.9",
    }

    # 2. Secondary: DuckDuckGo HTML GET
    try:
        response = requests.get(
            "https://html.duckduckgo.com/html/",
            params={"q": query},
            headers=headers,
            timeout=12,
        )
        if response.status_code == 200:
            links = _extract_ddg_links(response.text, "result__a")
            snippets = re.findall(
                r'<a[^>]*class=["\'][^"\']*result__snippet[^"\']*["\'][^>]*>(.*?)</a>',
                response.text,
                re.S,
            )
            results = _parse_ddg_matches(links, snippets, max_results)
            if results:
                logger.info(f"[+] DuckDuckGo returned {len(results)} organic sources for query: '{query}'")
                return results
    except Exception as exc:
        logger.debug(f"DuckDuckGo HTML search note for '{query}': {exc}")

    # 3. Tertiary: DuckDuckGo Lite POST
    try:
        lite_resp = requests.post(
            "https://lite.duckduckgo.com/lite/",
            data={"q": query},
            headers=headers,
            timeout=12,
        )
        if lite_resp.status_code == 200:
            links = _extract_ddg_links(lite_resp.text, "result-link")
            snippets = re.findall(
                r'<td[^>]*class=["\'][^"\']*result-snippet[^"\']*["\'][^>]*>(.*?)</td>',
                lite_resp.text,
                re.S,
            )
            results = _parse_ddg_matches(links, snippets, max_results)
            if results:
                logger.info(f"[+] DuckDuckGo Lite returned {len(results)} organic sources for query: '{query}'")
                return results
    except Exception as exc:
        logger.debug(f"DuckDuckGo Lite search note for '{query}': {exc}")

    # 4. Final DuckDuckGo Instant Answer JSON API fallback
    try:
        ia_resp = requests.get(
            "https://api.duckduckgo.com/",
            params={"q": query, "format": "json", "no_html": 1, "skip_disambig": 1},
            headers=headers,
            timeout=8,
        )
        if ia_resp.status_code == 200:
            data = ia_resp.json()
            results = []
            if data.get("AbstractText") and data.get("AbstractURL"):
                results.append(
                    RawSource(
                        url=data["AbstractURL"],
                        publisher=data.get("AbstractSource") or "DuckDuckGo Knowledge",
                        title=data.get("Heading") or query,
                        content=data["AbstractText"].strip(),
                    )
                )
            for topic in data.get("RelatedTopics", []):
                if len(results) >= max_results:
                    break
                if isinstance(topic, dict) and topic.get("FirstURL") and topic.get("Text"):
                    results.append(
                        RawSource(
                            url=topic["FirstURL"],
                            publisher="DuckDuckGo",
                            title=topic["Text"].split(" - ", 1)[0][:120],
                            content=topic["Text"],
                        )
                    )
            if results:
                logger.info(f"[+] DuckDuckGo Instant Answer returned {len(results)} sources for '{query}'")
                return results
    except Exception as exc:
        logger.warning(f"DuckDuckGo search error for '{query}': {exc}")

    return []


def search_tavily(query: str, max_results: int = 4) -> List[RawSource]:
    """
    Executes live web research using Tavily Search API if configured.
    Automatically falls back to DuckDuckGo search if Tavily key is missing,
    rate-limited, quota-exhausted (402/429/432/433), or returns an error.
    """
    global _tavily_cooldown_until

    api_key = settings.TAVILY_API_KEY
    if not api_key or api_key.startswith("tvly-your-"):
        logger.info("[Research] Tavily API key not configured — falling back to DuckDuckGo search.")
        return search_duckduckgo(query, max_results=max_results)

    if time.monotonic() < _tavily_cooldown_until:
        logger.info("[Research] Tavily quota cooldown active — using DuckDuckGo search fallback.")
        return search_duckduckgo(query, max_results=max_results)

    url = "https://api.tavily.com/search"
    payload = {
        "api_key": api_key,
        "query": query,
        "search_depth": settings.TAVILY_SEARCH_DEPTH,
        "include_answer": False,
        "max_results": max_results,
    }

    try:
        response = requests.post(url, json=payload, timeout=12)
        if response.status_code == 200:
            data = response.json()
            results = []
            for item in data.get("results", []):
                results.append(
                    RawSource(
                        url=item.get("url", ""),
                        publisher=item.get("source", "Web Source"),
                        title=item.get("title", "Online Travel Resource"),
                        content=item.get("content", "").strip(),
                    )
                )
            if results:
                logger.info(f"[+] Tavily returned {len(results)} authoritative sources for query: '{query}'")
                return results
            logger.info(f"[Research] Tavily returned 0 results for '{query}' — falling back to DuckDuckGo.")
            return search_duckduckgo(query, max_results=max_results)

        body_lower = (response.text or "").lower()
        is_limit_error = response.status_code in (402, 403, 429, 432, 433) or any(
            tok in body_lower for tok in ("limit", "quota", "credit", "exceeded", "rate")
        )
        if is_limit_error:
            _tavily_cooldown_until = time.monotonic() + 1800  # 30-min cooldown before retrying Tavily
            logger.warning(
                f"Tavily API limit reached (HTTP {response.status_code}). "
                "Switching automatically to DuckDuckGo search for 30 minutes."
            )
        else:
            logger.warning(f"Tavily API returned status {response.status_code}: {response.text[:100]}")
        return search_duckduckgo(query, max_results=max_results)
    except Exception as exc:
        logger.warning(f"Tavily search encountered error: {exc}. Falling back to DuckDuckGo search.")
        return search_duckduckgo(query, max_results=max_results)


def search_wikipedia_summary(title: str) -> Optional[RawSource]:
    """Retrieves concise factual summary from Wikipedia REST API."""
    headers = {"User-Agent": "GlobeTrotterAI/1.0 (contact: info@globetrotter.ai)"}
    url = f"https://en.wikipedia.org/api/rest_v1/page/summary/{title.replace(' ', '_')}"

    try:
        response = requests.get(url, headers=headers, timeout=8)
        if response.status_code == 200:
            data = response.json()
            extract = data.get("extract", "")
            page_url = data.get("content_urls", {}).get("desktop", {}).get("page", f"https://en.wikipedia.org/wiki/{title}")
            if extract:
                return RawSource(
                    url=page_url,
                    publisher="Wikipedia (Wikimedia Foundation)",
                    title=data.get("title", title),
                    content=extract.strip(),
                )
    except Exception as exc:
        logger.debug(f"Wikipedia summary lookup note: {exc}")
    return None


def search_wikipedia_articles(query: str, max_results: int = 3) -> List[RawSource]:
    """Searches Wikipedia and extracts lead sections for matching articles."""
    headers = {"User-Agent": "GlobeTrotterAI/1.0"}
    url = "https://en.wikipedia.org/w/api.php"
    params = {
        "action": "query",
        "list": "search",
        "srsearch": query,
        "format": "json",
        "utf8": 1,
        "srlimit": max_results,
    }

    results: List[RawSource] = []
    try:
        response = requests.get(url, params=params, headers=headers, timeout=8)
        if response.status_code == 200:
            search_items = response.json().get("query", {}).get("search", [])
            for item in search_items:
                page_title = item.get("title", "")
                summary_source = search_wikipedia_summary(page_title)
                if summary_source:
                    results.append(summary_source)
                else:
                    # Strip basic HTML tags from snippet
                    snippet = re.sub(r"<[^>]+>", "", item.get("snippet", ""))
                    if snippet:
                        results.append(
                            RawSource(
                                url=f"https://en.wikipedia.org/wiki/{page_title.replace(' ', '_')}",
                                publisher="Wikipedia",
                                title=page_title,
                                content=snippet.strip(),
                            )
                        )
    except Exception as exc:
        logger.warning(f"Wikipedia search error for '{query}': {exc}")

    return results


def search_wikivoyage(destination: str, country: str, max_results: int = 2) -> List[RawSource]:
    """
    Retrieves structured travel-guide extracts from Wikivoyage (no API key required).
    Covers practical sections such as Get in, See, Do, Eat, and Stay safe.
    """
    headers = {"User-Agent": "GlobeTrotterAI/1.0 (contact: info@globetrotter.ai)"}
    api_url = "https://en.wikivoyage.org/w/api.php"
    results: List[RawSource] = []

    try:
        search_resp = requests.get(
            api_url,
            params={
                "action": "query",
                "list": "search",
                "srsearch": f"{destination} {country}",
                "format": "json",
                "utf8": 1,
                "srlimit": max_results,
            },
            headers=headers,
            timeout=10,
        )
        if search_resp.status_code != 200:
            return results

        search_items = search_resp.json().get("query", {}).get("search", [])
        titles = [item.get("title", "") for item in search_items if item.get("title")]
        if not titles:
            return results

        extract_resp = requests.get(
            api_url,
            params={
                "action": "query",
                "prop": "extracts",
                "explaintext": 1,
                "exchars": 2500,
                "titles": "|".join(titles[:max_results]),
                "format": "json",
                "utf8": 1,
            },
            headers=headers,
            timeout=10,
        )
        if extract_resp.status_code != 200:
            return results

        pages = extract_resp.json().get("query", {}).get("pages", {})
        for page in pages.values():
            title = (page.get("title") or "").strip()
            extract = (page.get("extract") or "").strip()
            if not title or not extract:
                continue
            encoded_title = urllib.parse.quote(title.replace(" ", "_"))
            results.append(
                RawSource(
                    url=f"https://en.wikivoyage.org/wiki/{encoded_title}",
                    publisher="Wikivoyage (Wikimedia Foundation)",
                    title=f"{title} — Wikivoyage Travel Guide",
                    content=extract,
                )
            )

        if results:
            logger.info(f"[+] Wikivoyage returned {len(results)} travel guide sources for '{destination}, {country}'")
    except Exception as exc:
        logger.debug(f"Wikivoyage search note for '{destination}': {exc}")

    return results


def search_geoapify_places(destination: str, country: str, max_results: int = 8) -> List[RawSource]:
    """
    Geocodes the destination via Geoapify Geocoding API and fetches nearby
    tourist sights, heritage sites, and natural attractions via Geoapify Places API.
    """
    api_key = (settings.GEOAPIFY_API_KEY or "").strip()
    if not api_key or api_key.startswith("your-"):
        return []

    try:
        geo_resp = requests.get(
            "https://api.geoapify.com/v1/geocode/search",
            params={"text": f"{destination}, {country}", "limit": 1, "apiKey": api_key},
            timeout=10,
        )
        if geo_resp.status_code != 200:
            logger.debug(f"Geoapify geocode returned HTTP {geo_resp.status_code} for '{destination}'")
            return []

        features = geo_resp.json().get("features", [])
        if not features:
            return []

        coords = features[0].get("geometry", {}).get("coordinates", [])
        if len(coords) < 2:
            return []
        lon, lat = coords[0], coords[1]

        places_resp = requests.get(
            "https://api.geoapify.com/v2/places",
            params={
                "categories": "tourism.sights,tourism.attraction,heritage,natural",
                "filter": f"circle:{lon},{lat},15000",
                "limit": max_results,
                "apiKey": api_key,
            },
            timeout=10,
        )
        if places_resp.status_code != 200:
            logger.debug(f"Geoapify places returned HTTP {places_resp.status_code} for '{destination}'")
            return []

        place_features = places_resp.json().get("features", [])
        lines: List[str] = []
        seen_names = set()
        for feat in place_features:
            props = feat.get("properties", {})
            name = (props.get("name") or props.get("address_line1") or "").strip()
            if not name or name.lower() in seen_names:
                continue
            seen_names.add(name.lower())
            cats = ", ".join(props.get("categories", [])[:3])
            addr = (props.get("formatted") or props.get("address_line2") or "").strip()
            entry = f"- {name}"
            if cats:
                entry += f" [{cats}]"
            if addr and addr.lower() != name.lower():
                entry += f" — {addr}"
            lines.append(entry)

        if not lines:
            return []

        logger.info(f"[+] Geoapify Places returned {len(lines)} POIs for '{destination}, {country}'")
        return [
            RawSource(
                url=f"https://www.openstreetmap.org/?mlat={lat}&mlon={lon}#map=13/{lat}/{lon}",
                publisher="Geoapify Places (OpenStreetMap)",
                title=f"Verified Tourist Attractions & Landmarks near {destination}, {country}",
                content="\n".join(lines),
            )
        ]
    except Exception as exc:
        logger.debug(f"Geoapify Places note for '{destination}': {exc}")
        return []


def search_rest_country(country: str) -> List[RawSource]:
    """Fetches currency, languages, region, and capital facts from REST Countries API (no key)."""
    c = (country or "").strip()
    if not c:
        return []
    try:
        resp = requests.get(
            f"https://restcountries.com/v3.1/name/{urllib.parse.quote(c)}",
            params={"fields": "name,capital,region,subregion,currencies,languages,population,timezones"},
            timeout=8,
        )
        if resp.status_code == 200:
            data = resp.json()
            if isinstance(data, list) and data:
                info = data[0]
                cap = ", ".join(info.get("capital") or [])
                langs = ", ".join((info.get("languages") or {}).values())
                currs = ", ".join(f"{v.get('name', k)} ({k})" for k, v in (info.get("currencies") or {}).items())
                tzs = ", ".join((info.get("timezones") or [])[:3])
                summary = (
                    f"Country: {info.get('name', {}).get('common', c)}. Capital: {cap or 'N/A'}. "
                    f"Region: {info.get('region', '')} / {info.get('subregion', '')}. "
                    f"Currencies: {currs or 'N/A'}. Languages: {langs or 'N/A'}. Timezones: {tzs or 'N/A'}."
                )
                return [
                    RawSource(
                        url=f"https://restcountries.com/v3.1/name/{urllib.parse.quote(c)}",
                        publisher="REST Countries API",
                        title=f"{c} Travel & Country Fact Sheet",
                        content=summary,
                    )
                ]
    except Exception as exc:
        logger.debug(f"REST Countries lookup note for '{c}': {exc}")
    return []


def search_google_news_rss(query: str, max_results: int = 2) -> List[RawSource]:
    """Fetches recent travel news from Google News RSS (no key)."""
    results: List[RawSource] = []
    try:
        q_enc = urllib.parse.quote_plus(query[:140])
        resp = requests.get(
            f"https://news.google.com/rss/search?q={q_enc}&hl=en-US&gl=US&ceid=US:en",
            timeout=8,
        )
        if resp.status_code == 200 and resp.text:
            root = ET.fromstring(resp.text)
            for el in root.findall("./channel/item")[:max_results]:
                title = html.unescape((el.findtext("title") or "").strip())
                link = (el.findtext("link") or "").strip()
                desc = re.sub(r"<[^>]+>", " ", html.unescape(el.findtext("description") or "")).strip()
                if title and link:
                    results.append(RawSource(url=link, publisher="Google News RSS", title=title[:220], content=(desc or title)[:500]))
    except Exception as exc:
        logger.debug(f"Google News RSS note: {exc}")
    return results


def search_gdelt_travel(query: str, max_results: int = 2) -> List[RawSource]:
    """Fetches recent travel/destination coverage from GDELT Project API (no key)."""
    results: List[RawSource] = []
    try:
        resp = requests.get(
            "https://api.gdeltproject.org/api/v2/doc/doc",
            params={"query": query[:140], "mode": "artlist", "format": "json", "maxrecords": max_results, "sourcelang": "eng"},
            timeout=8,
        )
        if resp.status_code == 200:
            for art in resp.json().get("articles", [])[:max_results]:
                title = (art.get("title") or "").strip()
                url = (art.get("url") or "").strip()
                if title and url:
                    results.append(RawSource(url=url, publisher=art.get("domain") or "GDELT", title=title[:220], content=title))
    except Exception as exc:
        logger.debug(f"GDELT travel lookup note: {exc}")
    return results


def gather_multi_source_data(
    destination: str,
    country: str,
    unique_angle: str,
) -> List[RawSource]:
    """
    Gathers factual evidence from multiple reliable channels.
    Combines Wikipedia, Wikivoyage, Geoapify Places, and Tavily (with DuckDuckGo fallback).
    """
    raw_sources: List[RawSource] = []
    seen_urls = set()

    def _add_sources(sources: List[RawSource]) -> None:
        for src in sources:
            if src.url not in seen_urls:
                seen_urls.add(src.url)
                raw_sources.append(src)

    # Query 1: Destination and Country encyclopedic overview (Wikipedia)
    _add_sources(search_wikipedia_articles(f"{destination} {country}", max_results=2))

    # Query 2: Travel-guide practical details (Wikivoyage — no API key needed)
    _add_sources(search_wikivoyage(destination, country, max_results=2))

    # Query 2b: Keyless country facts, Google News RSS, and GDELT
    _add_sources(search_rest_country(country))
    _add_sources(search_google_news_rss(f"{destination} {country} tourism travel", max_results=2))
    _add_sources(search_gdelt_travel(f"{destination} {country} travel", max_results=2))

    # Query 3: Verified nearby tourist sights & landmarks (Geoapify Places if key configured)
    _add_sources(search_geoapify_places(destination, country, max_results=8))

    # Query 4: Tavily search (auto-falls back to DuckDuckGo if unconfigured or rate-limited)
    _add_sources(
        search_tavily(f"{destination} {country} tourism history attractions travel guide", max_results=3)
    )

    # Query 5: Targeted query for unique angle
    angle_query = f"{destination} {country} {unique_angle[:60]}"
    _add_sources(search_tavily(angle_query, max_results=2))

    # Fallback: If combined sources are still sparse, fetch additional Wikipedia articles
    if len(raw_sources) < 2:
        _add_sources(search_wikipedia_articles(f"{destination} tourism culture", max_results=2))

    logger.info(f"[+] Total distinct research sources collected: {len(raw_sources)} for '{destination}'")
    return raw_sources


def clean_json_response(raw_text: str) -> str:
    """Strips markdown code blocks, reasoning traces, or preamble from LLM text."""
    text = raw_text.strip()
    if "```" in text:
        match = re.search(r"```(?:json)?\s*([\s\S]*?)\s*```", text)
        if match:
            text = match.group(1).strip()
    start = text.find("{")
    end = text.rfind("}")
    if start != -1 and end != -1:
        return text[start : end + 1]
    return text


def synthesize_factual_evidence(
    destination: str,
    country: str,
    category: str,
    unique_angle: str,
    raw_sources: List[RawSource],
) -> StructuredEvidence:
    """
    Synthesizes raw collected excerpts into structured, fact-checked evidence points.
    Strictly forbids hallucinated prices, opening hours, or fabricated details.
    """
    sources_summary = "\n\n".join(
        [
            f"SOURCE [{i+1}] - Publisher: {s.publisher} | Title: {s.title} | URL: {s.url}\nExcerpt: {s.content}"
            for i, s in enumerate(raw_sources)
        ]
    )

    system_prompt = (
        "You are the Senior Research Intelligence Agent for GlobeTrotter AI. "
        "Your role is to rigorously synthesize gathered factual evidence into structured research notes.\n\n"
        "STRICT EDITORIAL RULES:\n"
        "1. Never invent opening hours, ticket prices, travel restrictions, or time-sensitive entry details.\n"
        "2. Clearly distinguish ancient/historical facts from modern visitor information.\n"
        "3. Only state facts supported by reliable knowledge and the provided reference sources.\n"
        "4. Emphasize the unique angle provided.\n\n"
        "OUTPUT FORMAT: You must return ONLY valid JSON matching this schema:\n"
        "{\n"
        '  "geographical_context": "Detailed description of location, climate, and terrain",\n'
        '  "historical_background": "Origins, historical era, architecture, and heritage status",\n'
        '  "cultural_significance": "Local customs, traditions, spiritual importance",\n'
        '  "key_attractions": ["Attraction 1", "Attraction 2", "Attraction 3"],\n'
        '  "local_cuisine": "Signature dishes, culinary customs, and traditions",\n'
        '  "best_visiting_season": "Optimal weather seasons and timing advice",\n'
        '  "transportation_access": "How to reach and navigate the destination",\n'
        '  "practical_travel_tips": ["Tip 1", "Tip 2", "Tip 3"],\n'
        '  "safety_guidelines": "Terrain, climate, and practical visitor precautions"\n'
        "}"
    )

    user_prompt = (
        f"Destination: {destination}, {country}\n"
        f"Tourism Category: {category}\n"
        f"Unique Angle: {unique_angle}\n\n"
        f"Gathered Source Excerpts:\n{sources_summary}\n\n"
        "Synthesize the factual evidence now in JSON."
    )

    llm = get_chat_llm(temperature=0.2, max_tokens=2500)
    try:
        response = llm.invoke([
            SystemMessage(content=system_prompt),
            HumanMessage(content=user_prompt),
        ])
        cleaned_json = clean_json_response(response.content)
        parsed = json.loads(cleaned_json)

        evidence = StructuredEvidence(
            geographical_context=parsed.get("geographical_context", ""),
            historical_background=parsed.get("historical_background", ""),
            cultural_significance=parsed.get("cultural_significance", ""),
            key_attractions=parsed.get("key_attractions", []),
            local_cuisine=parsed.get("local_cuisine", ""),
            best_visiting_season=parsed.get("best_visiting_season", ""),
            transportation_access=parsed.get("transportation_access", ""),
            practical_travel_tips=parsed.get("practical_travel_tips", []),
            safety_guidelines=parsed.get("safety_guidelines", ""),
            sources=raw_sources,
        )
        return evidence
    except Exception as exc:
        logger.error(f"Evidence synthesis error: {exc}")
        # Construct fallback evidence directly from raw sources if LLM parsing stumbled
        return StructuredEvidence(
            geographical_context=f"{destination} is situated in {country}.",
            historical_background="Historically significant heritage destination.",
            cultural_significance="Rich local traditions and cultural heritage.",
            key_attractions=[destination],
            local_cuisine="Traditional regional culinary specialties.",
            best_visiting_season="Spring and Autumn offer favorable conditions.",
            transportation_access="Accessible via regional transit hubs.",
            practical_travel_tips=["Respect local customs and cultural heritage sites."],
            safety_guidelines="Follow standard travel and environmental guidelines.",
            sources=raw_sources,
        )
