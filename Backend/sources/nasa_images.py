"""Search the NASA Image and Video Library."""
from core.cache import cached
from core.upstream import get_json, upstream_error

NASA_IMAGE_SEARCH = "https://images-api.nasa.gov/search"
NASA_MAX_RESULTS = 10000  # the service refuses to page past this many


def _preview_url(links):
    """A small rendition when there is one: the originals can be many megabytes."""
    hrefs = [link["href"] for link in links if link.get("href")]
    for wanted in ("~small.", "~thumb."):
        for href in hrefs:
            if wanted in href:
                return href
    return hrefs[0] if hrefs else None


@cached(900, keep=7 * 86400)
def fetch_nasa_images(query="", limit=10, page=1):
    """One page of the NASA Image and Video Library; an empty query means every image."""
    limit = max(1, min(limit, 100))
    page = max(1, min(page, NASA_MAX_RESULTS // limit))
    params = {"media_type": "image", "page_size": limit, "page": page}
    if query.strip():
        params["q"] = query.strip()[:100]
    try:
        collection = get_json(NASA_IMAGE_SEARCH, timeout=15, params=params)["collection"]
        total = collection["metadata"]["total_hits"]
        results = []
        for item in collection["items"][:limit]:
            data = (item.get("data") or [{}])[0]
            image_url = _preview_url(item.get("links") or [])
            if image_url:
                results.append({
                    "nasa_id": data.get("nasa_id"),
                    "title": data.get("title"),
                    "description": data.get("description", ""),
                    "date_created": data.get("date_created"),
                    "image_url": image_url,
                })
        reachable = min(total, NASA_MAX_RESULTS)
        pages = min(-(-reachable // limit), NASA_MAX_RESULTS // limit)
        return {"total_hits": total, "page": page, "pages": pages, "images": results}
    except Exception as exc:
        return upstream_error("NASA Image Library", exc)
