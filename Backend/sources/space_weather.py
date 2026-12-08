"""Space weather from NOAA SWPC: solar flares, Kp index and solar wind."""
from core.cache import cached
from core.upstream import get_json, upstream_error

SOLAR_FLARE_URL = "https://services.swpc.noaa.gov/json/goes/primary/xrays-1-day.json"
KP_URL = "https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json"
WIND_URL = "https://services.swpc.noaa.gov/products/summary/solar-wind-speed.json"
FLARE_BAND = "0.1-0.8nm"  # NOAA flare classes are defined on this X-ray band


def classify_flare(flux):
    """
    NOAA flare classification:
    A: < 1e-7
    B: 1e-7 - 1e-6
    C: 1e-6 - 1e-5
    M: 1e-5 - 1e-4
    X: > 1e-4
    """
    if flux < 1e-7:
        return "A"
    elif flux < 1e-6:
        return "B"
    elif flux < 1e-5:
        return "C"
    elif flux < 1e-4:
        return "M"
    else:
        return "X"


def radio_blackout_scale(flux):
    """NOAA R scale: R0 (none) to R5."""
    return sum(flux >= limit for limit in (1e-5, 5e-5, 1e-4, 1e-3, 2e-3))


@cached(60, keep=6 * 3600)  # "current conditions" older than this are not worth showing
def get_space_weather():
    """X-ray flux, Kp history and solar wind speed from NOAA."""
    try:
        latest = [r for r in get_json(SOLAR_FLARE_URL) if r.get("energy") == FLARE_BAND][-1]
        flux = float(latest["flux"])
        flare_class = classify_flare(flux)
        result = {
            "timestamp": latest["time_tag"],
            "xray_flux": flux,
            "flare_class": flare_class,
            "radio_blackout": radio_blackout_scale(flux),
        }
    except Exception as exc:
        return upstream_error("NOAA SWPC", exc)

    # Each extra reading is optional: one failing must not hide the others.
    try:
        result["kp_history"] = [
            {"time": r["time_tag"], "kp": float(r["Kp"])} for r in get_json(KP_URL)[-5:]
        ]
    except Exception:
        result["kp_history"] = []
    try:
        result["solar_wind_speed"] = float(get_json(WIND_URL)[-1]["proton_speed"])
    except Exception:
        result["solar_wind_speed"] = None
    return result
