from unittest.mock import Mock, patch

from sources.space_weather import radio_blackout_scale


def test_one_dead_feed_does_not_hide_the_others(client):
    def fake_get(url, **_):
        if "xrays" in url:
            rows = [
                {"energy": "0.1-0.8nm", "flux": 2e-5, "time_tag": "2026-01-01T00:00:00Z"},
                {"energy": "0.05-0.4nm", "flux": 1e-8, "time_tag": "2026-01-01T00:00:00Z"},
            ]
        elif "k-index" in url:
            rows = [{"time_tag": "2026-01-01T00:00:00", "Kp": 2.33}]
        else:
            raise OSError("solar wind feed down")
        return Mock(json=Mock(return_value=rows))

    with patch("core.upstream.requests.get", side_effect=fake_get):
        data = client.get("/api/spaceweather/solar-flares").get_json()

    # The flare band is used even when it is not the last row, and one dead feed hides nothing else.
    assert (data["flare_class"], data["radio_blackout"]) == ("M", 1)
    assert data["kp_history"] == [{"time": "2026-01-01T00:00:00", "kp": 2.33}]
    assert data["solar_wind_speed"] is None
    assert radio_blackout_scale(9e-6) == 0
