from unittest.mock import Mock, patch

import pytest
import requests
from core import cache

LAUNCH = {"name": "Falcon 9 | Test", "window_start": "2025-03-01T10:00:00Z"}


def ok(payload):
    return Mock(status_code=200, json=Mock(return_value=payload))


def rate_limited():
    response = Mock(status_code=429, headers={}, text='{"detail": "Expected available in 120 seconds."}')
    response.raise_for_status.side_effect = requests.HTTPError("429", response=response)
    return response


def test_launches_share_one_upstream_request(client):
    with patch("core.upstream.requests.get", return_value=ok({"results": [LAUNCH, LAUNCH]})) as get:
        first = client.get("/api/space/events?limit=1").get_json()
        second = client.get("/api/space/events?limit=100").get_json()

    assert (first["count"], second["count"], get.call_count) == (1, 2, 1)
    # Missing details stay missing instead of becoming made-up names.
    assert first["events"][0]["provider"] is None


@pytest.mark.parametrize("url,target", [
    ("/api/space/events", "core.upstream.requests.get"),
    ("/api/iss/crew", "core.upstream.requests.get"),
])
def test_rate_limit_is_reported_and_not_retried_early(client, url, target):
    with patch(target, return_value=rate_limited()) as get:
        first, second = client.get(url), client.get(url)

    assert (first.status_code, second.status_code, get.call_count) == (429, 429, 1)
    assert first.headers["Retry-After"] == "120"
    assert first.get_json()["rate_limited"] is True


@pytest.mark.parametrize("url", [
    "/api/space/events",
    "/api/iss/crew",
    "/api/nasa/images",
    "/api/spaceweather/solar-flares",
    "/api/iss/altitude-velocity",
    "/api/iss/tle",
])
def test_dead_source_is_a_502_without_internal_detail(client, url, monkeypatch):
    monkeypatch.setattr("sources.station.time.sleep", lambda _: None)
    response = client.get(url)

    assert response.status_code == 502
    body = response.get_data(as_text=True)
    assert "error" in body and "network disabled" not in body and "http" not in body


def test_dead_position_source_gives_no_numbers(client, monkeypatch):
    monkeypatch.setattr("sources.station.time.sleep", lambda _: None)
    response = client.get("/api/iss/altitude-velocity")

    assert response.status_code == 502
    assert set(response.get_json()) == {"error"}


def test_nasa_gallery_asks_for_every_image_and_stays_inside_the_paging_limit(client, monkeypatch):
    asked = {}

    class Reply:
        def raise_for_status(self):
            pass

        def json(self):
            return {"collection": {"metadata": {"total_hits": 232415}, "items": [{
                "data": [{"nasa_id": "PIA1", "title": "Fixture"}],
                "links": [{"href": "https://example.test/PIA1~orig.jpg"}, {"href": "https://example.test/PIA1~small.jpg"}],
            }]}}

    def fake_get(url, timeout, params):
        asked.update(params)
        return Reply()

    monkeypatch.setattr("core.upstream.requests.get", fake_get)
    body = client.get("/api/nasa/images?limit=24&page=9999").get_json()

    assert "q" not in asked and asked["page"] == 416  # 10,000 // 24
    assert (body["total_hits"], body["pages"]) == (232415, 416)
    assert body["images"][0]["image_url"].endswith("~small.jpg")
    assert body["images"][0]["nasa_id"] == "PIA1"


def test_orbit_data_comes_from_the_second_source_when_celestrak_is_down(client, monkeypatch):
    line1 = "1 25544U 98067A   24001.50000000  .00016717  00000-0  10270-3 0  9005"
    line2 = "2 25544  51.6416  21.4611 0004421  80.0000 280.0000 15.49000000100005"
    calls = []

    class Reply:
        def raise_for_status(self):
            pass

        def json(self):
            return {"line1": line1, "line2": line2}

    def fake_get(url, timeout):
        calls.append(url)
        if "celestrak" in url:
            raise ConnectionError("blocked")
        return Reply()

    monkeypatch.setattr("core.upstream.requests.get", fake_get)
    body = client.get("/api/iss/tle").get_json()
    assert body == {"line1": line1, "line2": line2, "source": "wheretheiss.at"}
    assert client.get("/api/iss/tle").get_json() == body
    assert len(calls) == 2  # one attempt each, then served from the cache


def test_saved_answer_is_served_while_the_source_is_down():
    answers = [{"value": 1}, {"error": "down"}]

    @cache.cached(0, keep=60)
    def source():
        return answers.pop(0) if answers else {"error": "down"}

    assert source() == {"value": 1}
    later = source()
    assert later["value"] == 1 and later["stale"] and later["saved_at"]


def test_answer_older_than_keep_is_not_served():
    answers = [{"value": 1}, {"error": "down"}]

    @cache.cached(0, keep=0)
    def source():
        return answers.pop(0)

    source()
    assert source() == {"error": "down"}
