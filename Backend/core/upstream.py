"""
Calls to public APIs, and the one safe shape for their failures.
Error results never carry exception text, URLs or tracebacks.
"""
import logging
import re

import requests

log = logging.getLogger(__name__)
DEFAULT_RETRY_SECONDS = 600
MAX_RETRY_SECONDS = 3600


def get(url, timeout=10, **options):
    """GET that raises on any HTTP error status."""
    response = requests.get(url, timeout=timeout, **options)
    response.raise_for_status()
    return response


def get_json(url, timeout=10, **options):
    """GET a URL and decode the JSON body."""
    return get(url, timeout, **options).json()


def upstream_error(source, exc):
    """Describe a failed call to `source`, including the wait when it is rate limiting."""
    log.warning("%s failed: %s", source, type(exc).__name__)
    response = getattr(exc, "response", None)
    if isinstance(exc, requests.HTTPError) and response is not None and response.status_code == 429:
        wait = _retry_after(response)
        return {
            "error": f"{source} is rate limiting requests. Try again in about {max(1, round(wait / 60))} min.",
            "rate_limited": True,
            "retry_after_seconds": wait,
        }
    return {"error": f"{source} is unavailable"}


def _retry_after(response):
    """Seconds to wait before asking a rate-limiting source again."""
    header = str(response.headers.get("Retry-After", ""))
    if header.isdigit():
        return min(int(header), MAX_RETRY_SECONDS)
    # Launch Library 2 states the wait in its message instead of the header.
    match = re.search(r"available in (\d+) seconds", response.text or "")
    return min(int(match.group(1)), MAX_RETRY_SECONDS) if match else DEFAULT_RETRY_SECONDS
