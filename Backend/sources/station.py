"""ISS position and orbit elements (NORAD 25544)."""
import logging
import time
from datetime import datetime, timezone

from core.cache import cached
from core.upstream import get, get_json, upstream_error

log = logging.getLogger(__name__)

CELESTRAK_TLE_URL = "https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE"
WHERETHEISS_URL = "https://api.wheretheiss.at/v1/satellites/25544"
WHERETHEISS_TLE_URL = f"{WHERETHEISS_URL}/tles"


@cached(3)  # the source allows about one request a second
def get_position(attempts=2):
    """Where the station is now: latitude, longitude, altitude and speed."""
    for attempt in range(1, attempts + 1):
        try:
            data = get_json(WHERETHEISS_URL)
            when = datetime.fromtimestamp(data["timestamp"], timezone.utc)
            return {
                "latitude": float(data["latitude"]),
                "longitude": float(data["longitude"]),
                "altitude_km": round(float(data["altitude"]), 2),
                "velocity_kmh": round(float(data["velocity"]), 2),
                "timestamp": when.strftime("%Y-%m-%d %H:%M:%S"),
            }
        except Exception as exc:
            log.warning("wheretheiss.at attempt %s failed: %s", attempt, type(exc).__name__)
            if attempt < attempts:
                time.sleep(2)
    return {"error": "wheretheiss.at is unavailable"}


def _iss_lines(line1, line2):
    """Reject anything that is not a pair of ISS element lines."""
    line1, line2 = line1.strip(), line2.strip()
    if not (line1.startswith("1 25544") and line2.startswith("2 25544")):
        raise ValueError("not ISS orbit elements")
    return line1, line2


def _from_celestrak():
    """Orbit elements from CelesTrak."""
    lines = [line.strip() for line in get(CELESTRAK_TLE_URL, timeout=5).text.splitlines()]
    return _iss_lines(
        next((line for line in lines if line.startswith("1 ")), ""),
        next((line for line in lines if line.startswith("2 ")), ""),
    )


def _from_wheretheiss():
    """Orbit elements from wheretheiss.at, the second source."""
    data = get_json(WHERETHEISS_TLE_URL, timeout=8)
    return _iss_lines(data["line1"], data["line2"])


@cached(7200, keep=3 * 86400)  # CelesTrak asks clients not to refetch more than every 2 hours
def get_tle():
    """The two-line elements and which service supplied them."""
    failure = None
    # CelesTrak publishes the elements; wheretheiss.at serves a copy when it cannot be reached.
    for source, fetch in (("CelesTrak", _from_celestrak), ("wheretheiss.at", _from_wheretheiss)):
        try:
            line1, line2 = fetch()
            return {"line1": line1, "line2": line2, "source": source}
        except Exception as exc:
            failure = exc
    return upstream_error("Orbit data", failure)
