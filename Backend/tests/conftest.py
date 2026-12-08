import os
import sys

import pytest
import requests

# Ensure Backend root folder is added to path
ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT_DIR)

from app import app  # noqa: E402
from core import cache  # noqa: E402
from sources import crew, launches, nasa_images, space_weather, station  # noqa: E402

CACHED = [
    station.get_position,
    station.get_tle,
    crew.get_crew,
    nasa_images.fetch_nasa_images,
    space_weather.get_space_weather,
    launches._fetch_all,
]


@pytest.fixture(autouse=True)
def offline(monkeypatch, tmp_path):
    """Tests never touch the network and never see another test's cached result."""
    def refuse(*_, **__):
        raise requests.ConnectionError("network disabled in tests")

    monkeypatch.setattr(requests.sessions.Session, "request", refuse)
    monkeypatch.setattr(cache, "DIRECTORY", str(tmp_path))  # never touch the real saved data
    for function in CACHED:
        function.cache_clear()


@pytest.fixture
def client():
    app.testing = True
    return app.test_client()
