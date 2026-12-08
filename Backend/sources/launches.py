"""Upcoming rocket launches."""
from core.cache import cached
from core.upstream import get_json, upstream_error

UPCOMING_LAUNCHES_URL = "https://ll.thespacedevs.com/2.2.0/launch/upcoming/"


@cached(900, keep=7 * 86400)  # the free tier allows 15 requests an hour
def _fetch_all():
    """Download the next 100 launches in one request."""
    try:
        data = get_json(
            UPCOMING_LAUNCHES_URL,
            timeout=30,
            # "normal" is much smaller than "detailed"; yesterday's launches are not "upcoming".
            params={"limit": 100, "mode": "normal", "hide_recent_previous": "true", "ordering": "window_start"},
            headers={"Accept": "application/json"},
        )
        events = []
        for launch in data["results"]:
            when = launch.get("window_start") or launch.get("net")
            if not when:
                continue
            pad = launch.get("pad") or {}
            events.append({
                "mission": launch.get("name"),
                "provider": (launch.get("launch_service_provider") or {}).get("name"),
                "rocket": ((launch.get("rocket") or {}).get("configuration") or {}).get("name"),
                "launch_pad": pad.get("name"),
                "location": (pad.get("location") or {}).get("name"),
                "launch_time": when,
            })
        return {"events": events}
    except Exception as exc:
        return upstream_error("Launch Library 2", exc)


def fetch_upcoming_launches(limit=10):
    """Upcoming launches. One upstream request serves every page size."""
    data = _fetch_all()
    if "error" in data:
        return {"count": 0, "events": [], **data}
    events = data["events"][: max(1, min(limit, 100))]
    marks = {key: data[key] for key in ("stale", "saved_at") if key in data}
    return {"count": len(events), "events": events, **marks}
