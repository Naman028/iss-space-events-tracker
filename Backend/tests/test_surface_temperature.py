"""
Landsat processing tests.

Fixtures are SYNTHETIC: tiny GeoTIFFs written by these tests with chosen digital
numbers in the Collection 2 Level-2 layout (UTM 33N, 30 m; uint16 ST_B10 and
QA_PIXEL, int16 ST_QA). They are not measurements of any place. The only external
reference value is the USGS worked example: DN 44947 is 302.6 K.
"""
import numpy as np
import pytest
import rasterio
from rasterio.transform import from_origin
from rasterio.warp import transform_bounds

from analytics import landsat
from analytics import surface_temperature as st

CLEAR = 1 << 6
WATER = CLEAR | (1 << 7)
EXAMPLE_DN = 44947
EXAMPLE_C = 29.48  # 302.6 K - 273.15


def write_tif(path, array, nodata):
    with rasterio.open(
        path, "w", driver="GTiff", height=array.shape[0], width=array.shape[1], count=1,
        dtype=array.dtype, crs="EPSG:32633", transform=from_origin(390000, 5820000, 30, 30), nodata=nodata,
    ) as out:
        out.write(array, 1)
    return str(path)


def inside_box(path):
    """A lon/lat box well inside a fixture raster."""
    with rasterio.open(path) as source:
        left, bottom, right, top = source.bounds
        return list(transform_bounds(source.crs, "EPSG:4326", left + 150, bottom + 150, right - 150, top - 150))


def test_scaling_matches_usgs_worked_example():
    celsius, _ = st.decode(np.array([[EXAMPLE_DN]], "uint16"), np.array([[CLEAR]], "uint16"))
    assert celsius[0, 0] == pytest.approx(EXAMPLE_C, abs=0.05)


def test_every_quality_rule_removes_its_pixel_and_only_that():
    dn = np.array([0, EXAMPLE_DN, EXAMPLE_DN, EXAMPLE_DN, EXAMPLE_DN, EXAMPLE_DN, EXAMPLE_DN,
                   292, 61441, 293, 61440, EXAMPLE_DN], "uint16")
    qa = np.array([CLEAR, st.QA_FILL, st.QA_DILATED_CLOUD, st.QA_CIRRUS, st.QA_CLOUD,
                   st.QA_CLOUD_SHADOW, st.QA_SNOW, CLEAR, CLEAR, CLEAR, CLEAR, WATER], "uint16")

    celsius, counts = st.decode(dn, qa)

    assert counts["excluded"] == {
        "fill": 2, "cloud": 3, "cloud_shadow": 1, "snow_or_ice": 1, "out_of_valid_range": 2,
    }
    assert counts["valid"] == 3 and np.isfinite(celsius).tolist() == [False] * 9 + [True] * 3


def test_statistics_and_uncertainty_use_only_valid_pixels():
    celsius = np.array([10.0, 20.0, 30.0, np.nan], "float32")
    stats, histogram = st.summarise(celsius)

    assert (stats["min"], stats["median"], stats["mean"], stats["max"]) == (10, 20, 20, 30)
    assert sum(histogram["pixel_counts"]) == 3
    uncertainty = st.median_uncertainty_k(np.array([200, 300, st.ST_QA_FILL, 9000], "int16"), celsius)
    assert uncertainty == 2.5


def test_no_usable_pixels_gives_no_numbers():
    nothing = np.full((2, 2), np.nan, "float32")
    assert st.summarise(nothing) == (None, None)
    assert st.median_uncertainty_k(np.zeros((2, 2), "int16"), nothing) is None


def test_area_outside_the_scene_is_fill_not_data(tmp_path):
    path = write_tif(tmp_path / "st.tif", np.full((40, 40), EXAMPLE_DN, "uint16"), 0)
    west, south, east, north = inside_box(path)

    inside = landsat.read_window(path, [west, south, east, north], st.ST_FILL)
    straddling = landsat.read_window(path, [west - 0.05, south, east, north], st.ST_FILL)

    assert (inside == EXAMPLE_DN).all()
    assert (straddling == st.ST_FILL).any() and (straddling == EXAMPLE_DN).any()


@pytest.fixture
def scenes(tmp_path, monkeypatch):
    """2021: one clear and one cloudy scene. 2022: nothing in the catalogue."""
    def item(name, date, qa_value):
        shape = (40, 40)
        assets = {
            "lwir11": write_tif(tmp_path / f"{name}_st.tif", np.full(shape, EXAMPLE_DN, "uint16"), 0),
            "qa_pixel": write_tif(tmp_path / f"{name}_qa.tif", np.full(shape, qa_value, "uint16"), 1),
            "qa": write_tif(tmp_path / f"{name}_unc.tif", np.full(shape, 250, "int16"), -9999),
        }
        return {
            "id": name,
            "properties": {"datetime": f"{date}T10:00:00Z", "platform": "landsat-8", "eo:cloud_cover": 1},
            "assets": {key: {"href": value} for key, value in assets.items()},
        }

    items = [item("clear_scene", "2021-07-05", CLEAR), item("cloudy_scene", "2021-07-21", st.QA_CLOUD)]
    monkeypatch.setitem(landsat.AREAS, "fixture",
                        {"name": "Synthetic", "bbox": inside_box(items[0]["assets"]["lwir11"]["href"])})
    monkeypatch.setattr(landsat, "search_scenes", lambda bbox, year, month: items if year == 2021 else [])
    monkeypatch.setattr(landsat, "asset_path", lambda item, key: item["assets"][key]["href"])
    landsat._results.clear()
    landsat._pixels.clear()
    return items


URL = "/api/environment/surface-temperature?area=fixture&month=7&start=2021&end=2022"


def test_analysis_reports_used_excluded_and_missing(client, scenes):
    data = client.get(URL).get_json()

    clear, cloudy = data["scenes"]
    assert clear["used"] and clear["stats"]["median"] == pytest.approx(EXAMPLE_C, abs=0.05)
    assert clear["uncertainty_k_median"] == 2.5
    assert not cloudy["used"] and cloudy["stats"] is None and "0%" in cloudy["reason"]
    assert data["summary"]["scenes_used"] == 1
    assert [u["year"] for u in data["unavailable_years"]] == [2022]

    png = client.get("/api/environment/map/fixture/clear_scene.png?min=20&max=40")
    assert png.status_code == 200 and png.data.startswith(b"\x89PNG")
    assert client.get("/api/environment/map/fixture/cloudy_scene.png?min=20&max=40").status_code == 404


def test_unreadable_scene_is_reported_and_not_cached(client, scenes, monkeypatch):
    working = landsat.asset_path

    def broken(item, key):
        if item["id"] == "clear_scene":
            raise OSError("https://example.invalid/file.tif?sig=SECRET")
        return working(item, key)

    monkeypatch.setattr(landsat, "asset_path", broken)
    first = client.get(URL)
    assert "SECRET" not in first.get_data(as_text=True)
    assert first.get_json()["scenes"][0]["reason"] == "The scene files could not be read"
    assert first.get_json()["summary"] is None

    monkeypatch.setattr(landsat, "asset_path", working)
    assert client.get(URL).get_json()["summary"]["scenes_used"] == 1


def test_catalogue_failure_is_a_502(client):
    # The autouse fixture blocks the network, so the real search fails.
    landsat._results.clear()
    response = client.get("/api/environment/surface-temperature?area=berlin&month=7&start=2023&end=2023")

    assert response.status_code == 502
    assert response.get_json() == {"error": "Planetary Computer is unavailable"}


@pytest.mark.parametrize("query", [
    "area=atlantis&month=7&start=2021&end=2022",
    "area=berlin&month=13&start=2021&end=2022",
    "area=berlin&month=7&start=2012&end=2014",
    "area=berlin&month=7&start=2013&end=2024",
    "area=berlin&month=7&start=2022&end=2021",
    "area=berlin&month=x&start=2021&end=2022",
])
def test_bad_queries_are_rejected(client, query):
    assert client.get(f"/api/environment/surface-temperature?{query}").status_code == 400
