"""People currently in space."""
from core.cache import cached
from core.upstream import get_json, upstream_error

ASTRONAUTS_URL = "https://ll.thespacedevs.com/2.2.0/astronaut/?in_space=true&limit=50"


@cached(1800, keep=7 * 86400)
def get_crew():
    """
    People currently in space (all stations, not only the ISS).
    Returns {"error": ...} rather than a guessed count when the API fails.
    """
    try:
        data = get_json(ASTRONAUTS_URL)
        # The feed counts Starman (a mannequin) and Laika as being in space.
        people = [a for a in data["results"] if (a.get("type") or {}).get("name") != "Non-Human"]
        astronauts = [
            {
                "name": a.get("name"),
                "nationality": a.get("nationality"),
                "agency": (a.get("agency") or {}).get("name"),
                "profile_image": a.get("profile_image"),
            }
            for a in people
        ]
        return {"count": len(people), "astronauts": astronauts}
    except Exception as exc:
        return upstream_error("Launch Library 2", exc)
