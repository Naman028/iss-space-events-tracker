"""
Finds Landsat 8-9 Level-2 scenes and reads only the pixels over a study area.

Catalogue and Cloud-Optimized GeoTIFFs: Microsoft Planetary Computer (a public mirror
of the USGS Collection 2 archive; no account needed). Files are read over HTTP by
window, never downloaded whole, and nothing is written to disk.
"""
import calendar
import threading
import time
from collections import OrderedDict
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone

import rasterio
import requests
from rasterio.warp import transform_bounds
from rasterio.windows import from_bounds

from analytics import surface_temperature as st
from core.upstream import upstream_error

STAC_URL = "https://planetarycomputer.microsoft.com/api/stac/v1"
TOKEN_URL = "https://planetarycomputer.microsoft.com/api/sas/v1/token/landsat-c2-l2"
SOURCE = "Planetary Computer"

# Fixed areas keep every request small (a few hundred pixels a side). bbox: W, S, E, N.
AREAS = {
    "berlin": {"name": "Berlin, Germany", "bbox": [13.30, 52.47, 13.48, 52.56]},
    "heidelberg": {"name": "Heidelberg, Germany", "bbox": [8.61, 49.37, 8.75, 49.45]},
    "delhi": {"name": "Delhi, India", "bbox": [77.14, 28.57, 77.30, 28.68]},
}

FIRST_YEAR = 2013  # Landsat 8 data starts in April 2013
MAX_YEARS = 8
SCENES_PER_YEAR = 2
MIN_VALID_FRACTION = 0.5

_pixels = OrderedDict()  # (area, scene id) -> celsius array, for the map images
_results = {}  # query -> (expires, result)
_token = {"value": None, "expires": 0.0}
_lock = threading.Lock()


class InvalidQuery(ValueError):
    """The request asks for an area, month or years that cannot be served."""


def validate(area, month, start, end):
    """Raise InvalidQuery before any network call is made."""
    this_year = datetime.now(timezone.utc).year
    if area not in AREAS:
        raise InvalidQuery(f"area must be one of: {', '.join(AREAS)}")
    if month is None or not 1 <= month <= 12:
        raise InvalidQuery("month must be 1-12")
    if start is None or end is None or not FIRST_YEAR <= start <= end <= this_year:
        raise InvalidQuery(f"years must satisfy {FIRST_YEAR} <= start <= end <= {this_year}")
    if end - start + 1 > MAX_YEARS:
        raise InvalidQuery(f"at most {MAX_YEARS} years per request")


def search_scenes(bbox, year, month):
    """Tier 1 L2SP scenes from Landsat 8 and 9 for one month, least cloudy first."""
    last = calendar.monthrange(year, month)[1]
    response = requests.post(
        f"{STAC_URL}/search",
        json={
            "collections": ["landsat-c2-l2"],
            "bbox": bbox,
            "datetime": f"{year}-{month:02d}-01T00:00:00Z/{year}-{month:02d}-{last}T23:59:59Z",
            "query": {
                "platform": {"in": ["landsat-8", "landsat-9"]},
                "landsat:collection_category": {"eq": "T1"},
            },
            "limit": 100,
        },
        timeout=30,
    )
    response.raise_for_status()
    scenes = [
        item for item in response.json()["features"]
        # L2SR products have no surface temperature band.
        if item["properties"].get("landsat:correction") == "L2SP"
        and {"lwir11", "qa_pixel", "qa"} <= set(item["assets"])
    ]
    return sorted(scenes, key=lambda item: item["properties"].get("eo:cloud_cover", 100))


def _sas_token():
    """Short-lived read token for the imagery files, shared between threads."""
    with _lock:
        if time.monotonic() >= _token["expires"]:
            response = requests.get(TOKEN_URL, timeout=30)
            response.raise_for_status()
            _token.update(value=response.json()["token"], expires=time.monotonic() + 1800)
        return _token["value"]


def read_window(path, bbox, fill):
    """The raster's pixels covering a lon/lat box; parts outside the scene become `fill`."""
    options = {"GDAL_DISABLE_READDIR_ON_OPEN": "EMPTY_DIR", "GDAL_HTTP_TIMEOUT": "30", "GDAL_HTTP_MAX_RETRY": "2"}
    with rasterio.Env(**options), rasterio.open(path) as source:
        bounds = transform_bounds("EPSG:4326", source.crs, *bbox)
        window = from_bounds(*bounds, transform=source.transform).round_offsets().round_lengths()
        return source.read(1, window=window, boundless=True, fill_value=fill)


def asset_path(item, key):
    """Signed address of one file belonging to a scene."""
    return f"{item['assets'][key]['href']}?{_sas_token()}"


def analyse_scene(area, item):
    """Read one scene over the area and return its statistics, or why it was left out."""
    bbox = AREAS[area]["bbox"]
    properties = item["properties"]
    scene = {
        "id": item["id"],
        "acquired": properties["datetime"],
        "platform": properties.get("platform"),
        "scene_cloud_cover_percent": properties.get("eo:cloud_cover"),
        "metadata_url": f"{STAC_URL}/collections/landsat-c2-l2/items/{item['id']}",
        "used": False,
        "reason": None,
        "pixels": None,
        "stats": None,
        "histogram": None,
        "uncertainty_k_median": None,
    }
    try:
        dn = read_window(asset_path(item, "lwir11"), bbox, st.ST_FILL)
        qa_pixel = read_window(asset_path(item, "qa_pixel"), bbox, st.QA_PIXEL_FILL)
        st_qa = read_window(asset_path(item, "qa"), bbox, st.ST_QA_FILL)
        celsius, counts = st.decode(dn, qa_pixel)
        scene["pixels"] = counts
        if counts["valid_fraction"] < MIN_VALID_FRACTION:
            scene["reason"] = (
                f"Only {counts['valid_fraction']:.0%} of the area is usable "
                f"(at least {MIN_VALID_FRACTION:.0%} is required)"
            )
            return scene
        scene["stats"], scene["histogram"] = st.summarise(celsius)
        scene["uncertainty_k_median"] = st.median_uncertainty_k(st_qa, celsius)
        scene["used"] = True
        with _lock:
            _pixels[(area, item["id"])] = celsius
            while len(_pixels) > 48:  # about 60 MB at most
                _pixels.popitem(last=False)
    except Exception as exc:  # one unreadable scene must not lose the others
        # The exception text can hold the signed URL, so only its type is logged.
        upstream_error(SOURCE, exc)
        scene["reason"] = "The scene files could not be read"
        scene["read_failed"] = True
    return scene


def pixels_for(area, scene_id):
    """Temperatures of an analysed scene, or None if it is no longer held."""
    with _lock:
        return _pixels.get((area, scene_id))


def surface_temperature(area, month, start, end):
    """Per-scene statistics for one calendar month across several years."""
    validate(area, month, start, end)
    key = (area, month, start, end)
    hit = _results.get(key)
    if hit and time.monotonic() < hit[0] and all(
        pixels_for(area, s["id"]) is not None for s in hit[1]["scenes"] if s["used"]
    ):
        return hit[1]

    bbox = AREAS[area]["bbox"]
    chosen, unavailable = [], []
    try:
        for year in range(start, end + 1):
            found = search_scenes(bbox, year, month)
            if not found:
                unavailable.append({"year": year, "reason": "No Tier 1 Level-2 scene for this month"})
            # One per date: neighbouring rows from one overpass would count the same day twice.
            by_date = {}
            for item in found:
                by_date.setdefault(item["properties"]["datetime"][:10], item)
            chosen += list(by_date.values())[:SCENES_PER_YEAR]
        with ThreadPoolExecutor(max_workers=4) as pool:
            scenes = list(pool.map(lambda item: analyse_scene(area, item), chosen))
    except Exception as exc:
        return upstream_error(SOURCE, exc)

    if scenes and all(s.get("read_failed") for s in scenes):
        return {"error": f"{SOURCE} scene files could not be read"}

    scenes.sort(key=lambda s: s["acquired"])
    used = [s for s in scenes if s["used"]]
    for year in range(start, end + 1):
        has_scene = any(s["acquired"].startswith(str(year)) for s in scenes)
        if has_scene and not any(s["acquired"].startswith(str(year)) for s in used):
            unavailable.append({"year": year, "reason": "No scene with enough usable pixels"})

    result = {
        "area": {"id": area, **AREAS[area]},
        "month": month,
        "start_year": start,
        "end_year": end,
        "unit": "degrees Celsius (land and water surface, not air temperature)",
        "scenes": scenes,
        "unavailable_years": sorted(unavailable, key=lambda u: u["year"]),
        "summary": _summary(used),
        "colour_scale_c": _colour_scale(used),
        "provenance": provenance(),
    }
    if not any(s.get("read_failed") for s in scenes):  # try failed reads again next time
        if len(_results) >= 32:
            _results.clear()
        _results[key] = (time.monotonic() + 86400, result)
    return result


def _summary(used):
    """Figures across the scenes that were used, or None if there were none."""
    if not used:
        return None
    medians = sorted(s["stats"]["median"] for s in used)
    middle = len(medians) // 2
    return {
        "scenes_used": len(used),
        "median_of_scene_medians": round((medians[middle] + medians[-middle - 1]) / 2, 2),
        "lowest_scene_median": medians[0],
        "highest_scene_median": medians[-1],
    }


def _colour_scale(used):
    """One scale for all scenes of a request, so their maps can be compared."""
    if not used:
        return None
    return {
        "min": int(min(s["stats"]["p5"] for s in used) // 1),
        "max": int(-(-max(s["stats"]["p95"] for s in used) // 1)),
    }


def provenance():
    """Where the numbers come from and what they do not mean."""
    return {
        "dataset": "Landsat 8-9 OLI/TIRS Collection 2 Level-2, Surface Temperature (ST_B10)",
        "producer": "U.S. Geological Survey (EROS Center)",
        "doi": "https://doi.org/10.5066/P9OGBGM6",
        "accessed_through": "Microsoft Planetary Computer, collection landsat-c2-l2",
        "retrieved": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
        "conversion": "kelvin = DN x 0.00341802 + 149.0, then minus 273.15 for Celsius",
        "pixels_excluded": "fill, cloud, dilated cloud, cirrus, cloud shadow, snow or ice (QA_PIXEL), "
                           "and DN outside 293-61440",
        "selection": f"Tier 1 scenes, up to {SCENES_PER_YEAR} least cloudy dates per year; "
                     f"a scene needs at least {MIN_VALID_FRACTION:.0%} usable pixels",
        "guide": "USGS LSDS-1619, Landsat 8-9 Collection 2 Level 2 Science Product Guide",
        "limitations": [
            "This is the temperature of surfaces (roofs, soil, water, canopy), not of the air.",
            "Each value is one late-morning overpass, not a daily or monthly mean.",
            "A few scenes per year cannot establish a climate trend.",
            "Thermal data are measured at about 100 m and delivered on a 30 m grid.",
            "USGS notes errors near clouds and shadows, and where vegetation has changed since the "
            "2000-2008 emissivity data.",
            "The area is the UTM pixel rectangle enclosing the stated longitude-latitude box.",
        ],
    }
