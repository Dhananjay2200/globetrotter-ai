"""Stable media identities and optional travel illustration fallback."""
import base64
import hashlib
import re
from io import BytesIO
from urllib.parse import urlsplit, unquote, parse_qsl, urlencode

import httpx
from PIL import Image, ImageOps
from app.config import get_settings
from app.database.models import TravelIllustration
from app.services.image_service import DiscoveredImage
from app.utils.logging import logger

def image_key(url):
    if not url:
        return ""
    try:
        parts = urlsplit(url.strip())
    except ValueError:
        return url.strip()
    host = (parts.hostname or "").lower()
    path = unquote(parts.path)
    if host in {"upload.wikimedia.org", "thumb.wikimedia.org"}:
        if "/thumb/" in path:
            path = path.replace("/thumb/", "/", 1).rsplit("/", 1)[0]
        return "upload.wikimedia.org" + path.replace(" ", "_")
    if host in {"images.unsplash.com", "images.pexels.com"}:
        return host + path
    if host.endswith(".staticflickr.com"):
        match = re.search(r"/(\d+)_[a-zA-Z0-9]+", path)
        if match:
            return "flickr:" + match[1]
    params = [(k, v) for k, v in parse_qsl(parts.query)
              if k.lower() not in {"w", "h", "width", "height", "q", "quality", "fit", "auto", "dpr"}]
    return host + path + ("?" + urlencode(sorted(params)) if params else "")


def illustrate(db, article, topic):
    cfg = get_settings()
    if not (cfg.CLOUDFLARE_ACCOUNT_ID and cfg.CLOUDFLARE_API_TOKEN):
        return None
    model = cfg.CLOUDFLARE_IMAGE_MODEL
    prompt = (f"Editorial travel illustration of {topic.destination}, {topic.country}. "
              f"Theme: {article.title[:220]}. {str(article.summary or '')[:300]}. "
              "Wide landscape, natural light, authentic local scenery, no text, labels or logos.")
    try:
        response = httpx.post(
            f"https://api.cloudflare.com/client/v4/accounts/{cfg.CLOUDFLARE_ACCOUNT_ID}/ai/run/{model}",
            headers={"Authorization": "Bearer " + cfg.CLOUDFLARE_API_TOKEN},
            json={"prompt":prompt, **({"steps":4} if model.endswith("/flux-1-schnell") else {})}, timeout=30)
        response.raise_for_status()
        if response.headers.get("content-type","").startswith("image/"):
            raw = response.content
        else:
            data = response.json()
            raw = base64.b64decode(data.get("result",data)["image"], validate=True)
        with Image.open(BytesIO(raw)) as image:
            if image.width * image.height > 16000000 or min(image.size) < 320:
                return None
            image.thumbnail((1600,1200))
            output = BytesIO()
            ImageOps.exif_transpose(image).convert("RGB").save(output, "WEBP", quality=87)
        body = output.getvalue()
    except (ValueError, OSError, KeyError, TypeError, AttributeError, httpx.HTTPError, Image.DecompressionBombError) as exc:
        logger.warning("Illustration unavailable: %s", type(exc).__name__)
        return None
    digest = hashlib.sha256(body).hexdigest()
    if db.get(TravelIllustration, digest):
        return None
    db.add(TravelIllustration(digest=digest, content=body))
    return DiscoveredImage(image_url=f"/api/v1/travel/illustrations/{digest}.webp", provider="cloudflare",
        creator="World Tourism", license_name="AI-generated illustration",
        attribution="AI-generated travel illustration via Workers AI",
        alt_text=f"Illustration of {topic.destination}, {topic.country}")
