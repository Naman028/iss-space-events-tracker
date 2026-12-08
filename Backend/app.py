"""HTTP API for the ISS and space events dashboard."""
import os

from flask import Flask, Response, jsonify, request
from flask_cors import CORS

from analytics import landsat
from analytics.surface_temperature import render_png
from sources.crew import get_crew
from sources.launches import fetch_upcoming_launches
from sources.nasa_images import fetch_nasa_images
from sources.space_weather import get_space_weather
from sources.station import get_position, get_tle

app = Flask(__name__)
CORS(app)


def respond(result):
    """A failed upstream source must not look like a successful answer."""
    if "error" not in result:
        return jsonify(result)
    if result.get("rate_limited"):
        response = jsonify(result)
        response.headers["Retry-After"] = str(result["retry_after_seconds"])
        return response, 429
    return jsonify(result), 502


@app.route("/", methods=["GET"])
def home():
    """Health check listing the available routes."""
    return jsonify({
        "message": "ISS & Space Events API is running.",
        "routes": sorted(str(rule) for rule in app.url_map.iter_rules() if str(rule).startswith("/api")),
    })


@app.route("/api/iss/altitude-velocity", methods=["GET"])
def iss_altitude_velocity():
    """The station's position, altitude and speed now."""
    return respond(get_position())


@app.route("/api/iss/tle", methods=["GET"])
def iss_tle():
    """Orbit elements for the browser to propagate."""
    return respond(get_tle())


@app.route("/api/iss/crew", methods=["GET"])
def iss_crew():
    """How many people are in space."""
    return respond(get_crew())


@app.route("/api/spaceweather/solar-flares", methods=["GET"])
def solar_flares():
    """Space weather readings."""
    return respond(get_space_weather())


@app.route("/api/space/events", methods=["GET"])
def space_events():
    """Upcoming launches. ?limit="""
    return respond(fetch_upcoming_launches(request.args.get("limit", default=10, type=int)))


@app.route("/api/nasa/images", methods=["GET"])
def nasa_images():
    """Search the NASA image library. ?query= &limit= &page="""
    query = request.args.get("query", default="")
    limit = request.args.get("limit", default=10, type=int)
    page = request.args.get("page", default=1, type=int)
    return respond(fetch_nasa_images(query, limit, page))


@app.route("/api/environment/areas", methods=["GET"])
def environment_areas():
    """The areas and years the surface temperature page can ask for."""
    return jsonify({
        "areas": [{"id": key, **value} for key, value in landsat.AREAS.items()],
        "first_year": landsat.FIRST_YEAR,
        "max_years": landsat.MAX_YEARS,
    })


@app.route("/api/environment/surface-temperature", methods=["GET"])
def environment_surface_temperature():
    """Surface temperature statistics. ?area= &month= &start= &end="""
    try:
        result = landsat.surface_temperature(
            request.args.get("area", ""),
            request.args.get("month", type=int),
            request.args.get("start", type=int),
            request.args.get("end", type=int),
        )
    except landsat.InvalidQuery as exc:
        return jsonify({"error": str(exc)}), 400
    return respond(result)


@app.route("/api/environment/map/<area>/<scene_id>.png", methods=["GET"])
def environment_map(area, scene_id):
    """PNG of one analysed scene on a colour scale from ?min= to ?max= (Celsius)."""
    celsius = landsat.pixels_for(area, scene_id)
    low, high = request.args.get("min", type=float), request.args.get("max", type=float)
    if celsius is None:
        return jsonify({"error": "Scene not loaded; run the analysis again"}), 404
    if low is None or high is None or not -150 <= low < high <= 150:
        return jsonify({"error": "min and max must be a temperature range"}), 400
    return Response(render_png(celsius, low, high), mimetype="image/png")


if __name__ == "__main__":
    # The Werkzeug debugger runs code from the browser, so it is opt-in.
    app.run(debug=os.environ.get("FLASK_DEBUG") == "1")
