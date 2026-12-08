"""
Pure processing of Landsat 8-9 Collection 2 Level-2 surface temperature (no network).

Constants come from the USGS "Landsat 8-9 Collection 2 Level 2 Science Product Guide"
(LSDS-1619, v6.0), Table 6-1 (bands) and section 6.1.1 (QA_PIXEL bits):
  ST_B10    uint16, kelvin = DN * 0.00341802 + 149.0, fill 0, valid DN 293-61440
  ST_QA     int16, uncertainty of ST in kelvin = DN * 0.01, fill -9999
  QA_PIXEL  uint16 bit field
"""
import numpy as np
from rasterio.io import MemoryFile

ST_SCALE, ST_OFFSET = 0.00341802, 149.0
ST_FILL = 0
ST_VALID_DN = (293, 61440)
ST_QA_SCALE, ST_QA_FILL = 0.01, -9999
QA_PIXEL_FILL = 1  # only the fill bit set
KELVIN = 273.15

QA_FILL = 1 << 0
QA_DILATED_CLOUD = 1 << 1
QA_CIRRUS = 1 << 2
QA_CLOUD = 1 << 3
QA_CLOUD_SHADOW = 1 << 4
QA_SNOW = 1 << 5

HISTOGRAM_BIN_C = 2


def decode(st_dn, qa_pixel):
    """
    Surface temperature in degrees Celsius, NaN wherever the pixel must not be used,
    plus how many pixels each rule removed (a pixel is counted once, first rule wins).
    Water is kept: its surface temperature is a real measurement.
    """
    rules = [
        ("fill", (st_dn == ST_FILL) | ((qa_pixel & QA_FILL) != 0)),
        ("cloud", (qa_pixel & (QA_DILATED_CLOUD | QA_CIRRUS | QA_CLOUD)) != 0),
        ("cloud_shadow", (qa_pixel & QA_CLOUD_SHADOW) != 0),
        ("snow_or_ice", (qa_pixel & QA_SNOW) != 0),
        ("out_of_valid_range", (st_dn < ST_VALID_DN[0]) | (st_dn > ST_VALID_DN[1])),
    ]
    removed = np.zeros(st_dn.shape, dtype=bool)
    excluded = {}
    for name, rule in rules:
        excluded[name] = int((rule & ~removed).sum())
        removed |= rule

    celsius = (st_dn.astype("float32") * ST_SCALE + ST_OFFSET - KELVIN).astype("float32")
    celsius[removed] = np.nan
    total = int(st_dn.size)
    valid = total - int(removed.sum())
    counts = {
        "total": total,
        "valid": valid,
        "valid_fraction": round(valid / total, 4) if total else 0.0,
        "excluded": excluded,
    }
    return celsius, counts


def summarise(celsius):
    """Statistics and histogram of the usable pixels, or (None, None) if there are none."""
    values = celsius[np.isfinite(celsius)].astype("float64")
    if not values.size:
        return None, None
    p5, median, p95 = np.percentile(values, [5, 50, 95])
    stats = {
        "min": values.min(), "p5": p5, "median": median, "mean": values.mean(),
        "p95": p95, "max": values.max(), "std": values.std(),
    }
    low = np.floor(values.min() / HISTOGRAM_BIN_C) * HISTOGRAM_BIN_C
    high = np.floor(values.max() / HISTOGRAM_BIN_C) * HISTOGRAM_BIN_C + HISTOGRAM_BIN_C
    edges = np.arange(low, high + HISTOGRAM_BIN_C, HISTOGRAM_BIN_C)
    counts, edges = np.histogram(values, bins=edges)
    return (
        {key: round(float(value), 2) for key, value in stats.items()},
        {"bin_edges_c": [float(e) for e in edges], "pixel_counts": [int(c) for c in counts]},
    )


def median_uncertainty_k(st_qa, celsius):
    """Median ST_QA uncertainty over the pixels that were used."""
    use = np.isfinite(celsius) & (st_qa != ST_QA_FILL)
    return round(float(np.median(st_qa[use])) * ST_QA_SCALE, 2) if use.any() else None


# Inferno, sampled: perceptually uniform and readable with colour blindness.
COLOUR_STOPS = np.array(
    [[0, 0, 4], [40, 11, 84], [101, 21, 110], [159, 42, 99],
     [212, 72, 66], [245, 125, 21], [250, 193, 39], [252, 255, 164]],
    dtype="float32",
)


def render_png(celsius, low, high):
    """Map image of one scene; unusable pixels are fully transparent."""
    known = np.isfinite(celsius)
    position = np.clip((np.nan_to_num(celsius, nan=low) - low) / max(high - low, 1e-6), 0, 1)
    stops = np.linspace(0, 1, len(COLOUR_STOPS))
    bands = [np.interp(position, stops, COLOUR_STOPS[:, i]).astype("uint8") for i in range(3)]
    bands.append(np.where(known, 255, 0).astype("uint8"))
    height, width = celsius.shape
    with MemoryFile() as memory:
        with memory.open(driver="PNG", width=width, height=height, count=4, dtype="uint8") as out:
            out.write(np.stack(bands))
        return memory.read()
