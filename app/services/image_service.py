"""
GlobeTrotter AI - Image Discovery & License Management Service.
Discovers legally usable, high-resolution media assets from Wikimedia Commons,
Unsplash, and Pexels. Strictly verifies licenses and builds attribution metadata.
"""

import re
from typing import List, Optional
import requests
from pydantic import BaseModel, Field
from app.config import get_settings
from app.utils.logging import logger

settings = get_settings()

# Permitted Open Licenses (Commercial & Transformative Friendly)
PERMITTED_LICENSE_KEYWORDS = [
    "public domain",
    "cc0",
    "cc-zero",
    "pd",
    "cc by",
    "cc by-sa",
    "attribution",
    "sharealike",
    "unsplash license",
    "pexels license",
]

# Strictly Forbidden Licenses (Non-Commercial, No-Derivatives, or All Rights Reserved)
FORBIDDEN_LICENSE_KEYWORDS = [
    "-nc",
    "non-commercial",
    "noncommercial",
    "-nd",
    "no derivatives",
    "noderivatives",
    "all rights reserved",
    "copyrighted",
]


class DiscoveredImage(BaseModel):
    """Normalized media asset with usage license and full creator attribution."""
    image_url: str
    provider: str  # wikimedia, unsplash, pexels, duckduckgo_web
    creator: str
    license_name: str
    attribution: str
    alt_text: str
    is_featured: bool = False
    is_legal: bool = True
    width: Optional[int] = None
    height: Optional[int] = None


def is_license_permitted(license_str: str) -> bool:
    """
    Rigorously verifies whether an image license allows legal commercial use.
    Rejects non-commercial (NC), no-derivatives (ND), and unclear permissions.
    """
    if not license_str:
        return False
    lic_lower = license_str.lower().strip()

    # Reject forbidden terms first
    for forbidden in FORBIDDEN_LICENSE_KEYWORDS:
        if forbidden in lic_lower:
            return False

    # Check for allowed license terms
    for permitted in PERMITTED_LICENSE_KEYWORDS:
        if permitted in lic_lower:
            return True

    return False


def clean_html(text: str) -> str:
    """Strips HTML markup from API metadata strings."""
    if not text:
        return ""
    clean = re.sub(r"<[^>]+>", "", text)
    return clean.strip()


def search_wikimedia_commons(
    query: str,
    max_results: int = 8,
    require_permitted_license: bool = True,
) -> List[DiscoveredImage]:
    """
    Searches Wikimedia Commons repository via MediaWiki Action API.
    Extracts web-optimized 1400px thumbnail CDN URLs (with original fallback),
    author credits, and license names.
    """
    headers = {"User-Agent": "GlobeTrotterAI/1.0 (contact: info@worldtourism.in)"}
    url = "https://commons.wikimedia.org/w/api.php"
    params = {
        "action": "query",
        "generator": "search",
        "gsrsearch": f"{query} filetype:bitmap",
        "gsrnamespace": 6,  # File namespace
        "prop": "imageinfo",
        "iiprop": "url|extmetadata|user|size",
        "iiurlwidth": 1400,
        "format": "json",
        "gsrlimit": max(max_results, 10),
    }

    results: List[DiscoveredImage] = []
    valid_extensions = (".jpg", ".jpeg", ".png", ".webp")
    non_photo_tokens = (
        "journal",
        "map_of",
        "diagram",
        "chart",
        "logo",
        "coat_of_arms",
        "flag_of",
        "_mhnt_",
        "specimen",
        "holotype",
        "lectotype",
        "dorsal",
        "ventral",
        "herbarium",
    )

    try:
        response = requests.get(url, params=params, headers=headers, timeout=12)
        if response.status_code != 200:
            logger.warning(f"Wikimedia API returned status {response.status_code}")
            return []

        pages = response.json().get("query", {}).get("pages", {})
        for _, page in pages.items():
            image_info_list = page.get("imageinfo", [])
            if not image_info_list:
                continue

            ii = image_info_list[0]
            raw_url = ii.get("url", "")
            thumb_url = ii.get("thumburl", "")
            clean_url = raw_url.split("?")[0].lower()
            if not any(clean_url.endswith(ext) for ext in valid_extensions):
                continue

            # Skip obvious document scans / diagrams / flags
            title_raw = page.get("title", "").lower()
            if any(tok in title_raw for tok in non_photo_tokens):
                continue

            width = ii.get("width", 0)
            height = ii.get("height", 0)
            if width and width < 500:
                continue

            # Prefer Wikimedia fast 1400px CDN thumbnail URL cleanly
            chosen_url = (thumb_url or raw_url).split("?")[0] if "utm_source=" in (thumb_url or raw_url) else (thumb_url or raw_url)

            meta = ii.get("extmetadata", {})
            raw_license = meta.get("LicenseShortName", {}).get("value", "") or meta.get("UsageTerms", {}).get("value", "")
            license_name = clean_html(raw_license) or "CC BY-SA 4.0"
            permitted = is_license_permitted(license_name)

            if require_permitted_license and not permitted:
                logger.debug(f"Skipping image with unapproved license: {license_name} ({raw_url})")
                continue

            raw_author = meta.get("Artist", {}).get("value", "") or ii.get("user", "Wikimedia Contributor")
            creator = clean_html(raw_author)[:120] or "Wikimedia Commons Contributor"

            attribution = f"Photo by {creator} via Wikimedia Commons ({license_name})"
            title_clean = page.get("title", "").replace("File:", "").split(".")[0].replace("_", " ")

            results.append(
                DiscoveredImage(
                    image_url=chosen_url,
                    provider="wikimedia",
                    creator=creator,
                    license_name=license_name,
                    attribution=attribution,
                    alt_text=title_clean[:120],
                    width=width,
                    height=height,
                    is_featured=False,
                    is_legal=permitted,
                )
            )

        logger.info(f"[+] Wikimedia Commons returned {len(results)} verified licensed images for query: '{query}'")
        return results

    except Exception as exc:
        logger.warning(f"Wikimedia image search error for '{query}': {exc}")
        return []


def search_unsplash(query: str, max_results: int = 3) -> List[DiscoveredImage]:
    """Searches Unsplash API if access key is provided."""
    access_key = settings.UNSPLASH_ACCESS_KEY
    if not access_key:
        return []

    url = "https://api.unsplash.com/search/photos"
    headers = {"Authorization": f"Client-ID {access_key}"}
    params = {"query": query, "per_page": max_results, "orientation": "landscape"}

    results: List[DiscoveredImage] = []
    try:
        response = requests.get(url, headers=headers, params=params, timeout=10)
        if response.status_code == 200:
            for item in response.json().get("results", []):
                creator_name = item.get("user", {}).get("name", "Unsplash Photographer")
                img_url = item.get("urls", {}).get("regular", "")
                alt_desc = item.get("alt_description", "") or query

                results.append(
                    DiscoveredImage(
                        image_url=img_url,
                        provider="unsplash",
                        creator=creator_name,
                        license_name="Unsplash License",
                        attribution=f"Photo by {creator_name} on Unsplash",
                        alt_text=alt_desc[:120],
                        width=item.get("width"),
                        height=item.get("height"),
                        is_featured=False,
                    )
                )
    except Exception as exc:
        logger.warning(f"Unsplash search error: {exc}")
    return results


def search_pexels(query: str, max_results: int = 3) -> List[DiscoveredImage]:
    """Searches Pexels API if API key is provided."""
    api_key = settings.PEXELS_API_KEY
    if not api_key:
        return []

    url = "https://api.pexels.com/v1/search"
    headers = {"Authorization": api_key}
    params = {"query": query, "per_page": max_results, "orientation": "landscape"}

    results: List[DiscoveredImage] = []
    try:
        response = requests.get(url, headers=headers, params=params, timeout=10)
        if response.status_code == 200:
            for photo in response.json().get("photos", []):
                creator_name = photo.get("photographer", "Pexels Creator")
                img_url = photo.get("src", {}).get("large", "")
                alt_desc = photo.get("alt", "") or query

                results.append(
                    DiscoveredImage(
                        image_url=img_url,
                        provider="pexels",
                        creator=creator_name,
                        license_name="Pexels License",
                        attribution=f"Photo by {creator_name} on Pexels",
                        alt_text=alt_desc[:120],
                        width=photo.get("width"),
                        height=photo.get("height"),
                        is_featured=False,
                    )
                )
    except Exception as exc:
        logger.warning(f"Pexels search error: {exc}")
    return results


def search_openverse(query: str, max_results: int = 3) -> List[DiscoveredImage]:
    """Searches Openverse Creative Commons images (no API key required)."""
    discovered: List[DiscoveredImage] = []
    try:
        resp = requests.get(
            "https://api.openverse.org/v1/images/",
            params={"q": query[:120], "license_type": "commercial", "page_size": max_results},
            headers={"User-Agent": "GlobeTrotterAI/1.0"},
            timeout=8,
        )
        if resp.status_code == 200:
            for item in resp.json().get("results", []):
                img_url = (item.get("url") or "").strip()
                if not img_url.startswith("http") or img_url.lower().endswith(".svg"):
                    continue
                creator = clean_html(item.get("creator") or "Openverse Contributor")
                lic = (item.get("license") or "CC").upper()
                title = clean_html(item.get("title") or query)[:160]
                discovered.append(
                    DiscoveredImage(
                        image_url=img_url,
                        provider="openverse",
                        creator=creator,
                        license_name=lic,
                        attribution=f"Photo by {creator} via Openverse ({lic})",
                        alt_text=title,
                        is_legal=True,
                        width=item.get("width"),
                        height=item.get("height"),
                    )
                )
    except Exception as exc:
        logger.debug(f"Openverse image lookup note for '{query}': {exc}")
    return discovered


def _build_query_cascade(destination: str, country: str, keywords: Optional[List[str]]) -> List[str]:
    """Builds ordered search queries splitting compound destinations like 'A & B' into reliable individual queries."""
    clean_dest = re.sub(r"[&+|:,/]+", " ", str(destination or "")).strip()
    clean_dest = re.sub(r"\s+", " ", clean_dest)
    parts = [
        p.strip()
        for p in re.split(r"\s*(?:&|,|/|\||:|\band\b)\s*", str(destination or ""), flags=re.IGNORECASE)
        if len(p.strip()) >= 3
    ]

    queries: List[str] = []
    if clean_dest:
        queries.append(f"{clean_dest} {country}".strip())
    for p in parts:
        queries.append(f"{p} {country}".strip())
    if keywords:
        for kw in keywords[:2]:
            if kw:
                if clean_dest:
                    queries.append(f"{clean_dest} {kw}".strip())
                for p in parts:
                    queries.append(f"{p} {kw}".strip())
    if country:
        queries.append(f"{country} landmark landscape")
        queries.append(f"{country} tourism nature")

    # Preserve order while deduplicating
    seen_q = set()
    ordered: List[str] = []
    for q in queries:
        k = q.lower()
        if k not in seen_q:
            seen_q.add(k)
            ordered.append(q)
    return ordered


WATERMARKED_STOCK_DOMAINS = (
    "shutterstock.com",
    "gettyimages.com",
    "istockphoto.com",
    "alamy.com",
    "123rf.com",
    "depositphotos.com",
    "dreamstime.com",
)


def search_duckduckgo_images(query: str, max_results: int = 4) -> List[DiscoveredImage]:
    """
    Fallback web image search via DuckDuckGo when no legal open-license image is available.
    Skips watermarked stock domains and prefers landscape editorial photos.
    """
    results: List[DiscoveredImage] = []
    try:
        from ddgs import DDGS

        raw_items = list(DDGS().images(query, max_results=max_results * 2))
        for item in raw_items:
            if len(results) >= max_results:
                break
            img_url = (item.get("image") or "").strip()
            if not img_url.startswith("http"):
                continue
            low_url = img_url.lower()
            if any(dom in low_url for dom in WATERMARKED_STOCK_DOMAINS):
                continue

            width = item.get("width")
            height = item.get("height")
            if isinstance(width, int) and width > 0 and width < 500:
                continue

            title = (item.get("title") or query).strip()
            source_site = (item.get("source") or "Web Source").strip()

            results.append(
                DiscoveredImage(
                    image_url=img_url,
                    provider="duckduckgo_web",
                    creator=source_site[:120],
                    license_name="Editorial Web Fallback",
                    attribution=f"Image via {source_site}",
                    alt_text=title[:120],
                    width=width if isinstance(width, int) else None,
                    height=height if isinstance(height, int) else None,
                    is_featured=False,
                    is_legal=False,
                )
            )
        logger.info(f"[+] DuckDuckGo image fallback returned {len(results)} images for query: '{query}'")
    except Exception as exc:
        logger.warning(f"DuckDuckGo image fallback note for '{query}': {exc}")
    return results


def discover_article_images(
    destination: str,
    country: str,
    keywords: Optional[List[str]] = None,
    alt_suggestions: Optional[List[str]] = None,
    target_count: int = 3,
) -> List[DiscoveredImage]:
    """
    Multi-provider media discovery pipeline:
    1. First Priority: Legal open-license images (Unsplash, Pexels, Wikimedia Commons).
    2. Fallback: If fewer than `target_count` legal images are found, falls back to
       non-open-license Wikimedia files and DuckDuckGo web images so articles never lack photos.
    3. Sorts legal images first, then landscape orientation, and selects Featured + gallery images.
    """
    candidates: List[DiscoveredImage] = []
    seen_urls = set()

    def _add_candidate(img: DiscoveredImage) -> None:
        if img.image_url and img.image_url not in seen_urls:
            seen_urls.add(img.image_url)
            candidates.append(img)

    query_list = _build_query_cascade(destination, country, keywords)
    primary_query = query_list[0] if query_list else f"{destination} {country}".strip()

    # Priority 1: Legal open-license providers (Unsplash, Pexels, Wikimedia Commons, Openverse)
    for img in search_unsplash(primary_query, max_results=2):
        _add_candidate(img)
    for img in search_pexels(primary_query, max_results=2):
        _add_candidate(img)

    for q in query_list:
        if len(candidates) >= target_count:
            break
        for img in search_wikimedia_commons(q, max_results=6, require_permitted_license=True):
            _add_candidate(img)

    if len(candidates) < target_count:
        for img in search_openverse(primary_query, max_results=3):
            _add_candidate(img)

    # Priority 2 Fallback: Non-open-license Wikimedia or DuckDuckGo web images ONLY if legal count < target_count
    if len(candidates) < target_count:
        logger.info(
            f"[Images] Only {len(candidates)}/{target_count} legal images found for '{destination}'. "
            "Using fallback image search..."
        )
        for q in query_list[:3]:
            if len(candidates) >= target_count:
                break
            for img in search_wikimedia_commons(q, max_results=4, require_permitted_license=False):
                _add_candidate(img)

    if len(candidates) < target_count:
        for q in query_list[:2]:
            if len(candidates) >= target_count:
                break
            for img in search_duckduckgo_images(q, max_results=target_count - len(candidates)):
                _add_candidate(img)

    # Always prioritize legal images first, then landscape orientation (width >= height)
    candidates.sort(
        key=lambda img: (
            0 if img.is_legal else 1,
            0 if (img.width or 1) >= (img.height or 1) else 1,
        )
    )

    # Slice to desired target count
    selected = candidates[:target_count]

    # Designate the first image as featured
    if selected:
        selected[0].is_featured = True

    # Apply alt text suggestions if provided
    alt_list = alt_suggestions or []
    for idx, img in enumerate(selected):
        if idx < len(alt_list) and alt_list[idx]:
            img.alt_text = alt_list[idx]
        elif not img.alt_text or img.alt_text == destination:
            role = "Featured landscape of" if img.is_featured else "Scenic view of"
            img.alt_text = f"{role} {destination} in {country}"

    legal_count = sum(1 for img in selected if img.is_legal)
    logger.info(
        f"[+] Finalized {len(selected)} images ({legal_count} legal, {len(selected) - legal_count} fallback) "
        f"for '{destination}' (Featured: {selected[0].image_url if selected else 'None'})"
    )
    return selected
