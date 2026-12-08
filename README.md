# ISS & Space Events Tracker

A React dashboard with a Flask backend that tracks the International Space Station, lists upcoming launches, shows space weather, news and NASA images, and analyses historical Landsat surface temperature over small city areas.

Built as part of the Software Development Practice end examination project.

**Team:** Abhilash Anuku, Saquib Khan, Naman Patel, Veera Venkat Sai Kondaiahpalupu

## Screenshots

![Home page, dark theme](docs/images/home-dark.png)

| Light theme | Live ISS map |
|---|---|
| ![Home page, light theme](docs/images/home-light.png) | ![Live ISS map with ground track and night side](docs/images/live-map.png) |
| **Flight path** | **Velocity and altitude** |
| ![3D globe with the ground track](docs/images/flight-path.png) | ![Velocity and altitude charts](docs/images/charts.png) |

![Space weather page](docs/images/weather.png)

The maps shown are the built-in fallback, used when Google Maps is not available.

## Quick start (Windows)

With Python and Node.js installed, from the project folder:

```powershell
.\start.cmd
```

It installs what is missing, opens the backend in its own window and starts the web app. Set the Maps key first (see Configure). The steps below do the same by hand.

## Install

Needs Python 3.13 and Node.js 22.6 or newer (tested with Python 3.13.2, Node 22.23.5, Windows 11).

Backend, from `Backend/`:

```powershell
python -m venv .venv
```

```powershell
.venv\Scripts\python -m pip install -r requirements-dev.txt
```

(On macOS or Linux use `.venv/bin/python`. `requirements.txt` alone is enough to run without tests.)

Frontend, from `Frontend/`:

```powershell
npm ci
```

## Configure

Copy `Frontend/.env.example` to `Frontend/.env.local` and set `VITE_GOOGLE_MAPS_API_KEY`. The file is ignored by git. Without a key, or when Google cannot draw (a "demo key" has a small daily quota), the app shows a built-in world map instead: NASA Blue Marble with the position, ground track, footprint and night side. It can be dragged and zoomed (or moved with the arrow, + and - keys) but has no labels. Dragging the Google map stops it following the station until "Follow the ISS again" is pressed.

A key shipped to a browser is visible to anyone who opens the page, so restrict it in Google Cloud Console: application restriction "HTTP referrers" (for example `http://localhost:3000/*`) and API restriction "Maps JavaScript API".

> An earlier key was committed to this project's original Git history. It must be rotated; removing it from the current files does not revoke it.

Optional: `VITE_API_URL` (default `http://localhost:5000`). `FLASK_DEBUG=1` turns on the Flask debugger, which is off by default.

## Run

```powershell
.venv\Scripts\python app.py
```

from `Backend/`, and

```powershell
npm run dev
```

from `Frontend/` (opens `http://localhost:3000`).

## Check

| What | Where | Command |
|---|---|---|
| Backend tests (offline) | `Backend/` | `.venv\Scripts\python -m pytest tests` |
| Frontend tests | `Frontend/` | `npm test` |
| TypeScript type-check | `Frontend/` | `npm run typecheck` |
| Production build | `Frontend/` | `npm run build` |

Recorded results: [docs/TEST_RESULTS.md](docs/TEST_RESULTS.md).

## Data sources

| Shown | Source | Computed where |
|---|---|---|
| ISS position, speed, altitude history, passes, orbit, GeoJSON | TLE for NORAD 25544 from [CelesTrak](https://celestrak.org), or [wheretheiss.at](https://wheretheiss.at) when CelesTrak cannot be reached; the backend fetches it at most every 2 hours | Browser, SGP4 (satellite.js): model estimates |
| Position fallback | [wheretheiss.at](https://wheretheiss.at) | Backend |
| Launches, people in space | [Launch Library 2](https://thespacedevs.com/llapi) (free tier: 15 requests an hour) | Backend |
| Space weather | [NOAA SWPC](https://services.swpc.noaa.gov) | Backend |
| Images | [NASA Image and Video Library](https://images.nasa.gov) | Backend |
| News | [Spaceflight News API](https://api.spaceflightnewsapi.net) | Browser |
| City search | [Open-Meteo geocoding](https://open-meteo.com/en/docs/geocoding-api) | Browser |
| Home page picture of the station (`Frontend/public/iss-station.webp`) | NASA photo [s135e011814](https://images.nasa.gov/details/s135e011814), cropped, sky removed and shaded panels filled in; [NASA media guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/) ask for credit | Stored in the project |
| Satellite imagery and globe texture | [NASA GIBS](https://nasa-gibs.github.io/gibs-api-docs/) | Browser |
| Surface temperature | USGS Landsat Collection 2 Level-2, read through [Microsoft Planetary Computer](https://planetarycomputer.microsoft.com/dataset/landsat-c2-l2) | Backend (Rasterio, NumPy) |

When a source fails, the app says so. It does not substitute sample values. A rate-limited source is reported with the wait time and is not called again before then. If no orbit source can be reached, the browser may use orbit elements it saved earlier (under 3 days old); their date is shown beside the GeoJSON download.

## Earth observation and geospatial layers (Live ISS Map)

- Ground track (last 20 minutes and next 60 minutes) and the visibility footprint, split at the ±180° meridian. The 3D globe draws the same points at orbit height
- Night side shaded on the map; day and night (with city lights) on the globe, from a low-precision solar position formula
- Download as GeoJSON (WGS 84), with a `metadata` member giving source, orbit epoch and generation time
- NASA GIBS true-colour imagery overlay (VIIRS NOAA-20) with a date picker, and a daytime image of the area below the station, requested again every 10 seconds with a countdown (not live)

## Surface temperature analytics

Pick an area (Berlin, Heidelberg, Delhi), a month and up to 8 years from 2013. For each year the backend takes up to two least-cloudy Tier 1 Landsat 8/9 dates, reads only the pixels over the area from the Cloud-Optimized GeoTIFFs (nothing is saved to disk), and reports per scene: minimum, 5th percentile, median, mean, 95th percentile, maximum, standard deviation, a histogram, a map, the USGS uncertainty estimate and how many pixels were excluded and why.

Processing rules, from the USGS [Landsat 8-9 Collection 2 Level-2 Science Product Guide](https://www.usgs.gov/media/files/landsat-8-9-collection-2-level-2-science-product-guide) (LSDS-1619):

- Kelvin = `ST_B10 × 0.00341802 + 149.0`; Celsius = Kelvin − 273.15
- Fill value 0; valid digital numbers 293 to 61440 (the USGS scale-factor FAQ gives an upper bound of 65535; this project follows the product guide)
- Excluded using `QA_PIXEL`: fill (bit 0), dilated cloud (1), cirrus (2), cloud (3), cloud shadow (4), snow or ice (5). Water is kept
- Uncertainty = `ST_QA × 0.01` K, fill −9999
- A scene with less than 50% usable pixels is listed but not used; a year without a usable scene is listed as unavailable

**Limitations.** These are surface temperatures, not air temperatures. Each value is a single late-morning overpass. A few scenes a year cannot establish a trend, and scenes differ in date within the month. Thermal data are measured at about 100 m and delivered on a 30 m grid. USGS notes errors near clouds and where vegetation has changed since the 2000–2008 emissivity data. The area is the UTM pixel rectangle around the box, slightly larger than the box itself.

**Data credit.** Earth Resources Observation and Science (EROS) Center (2020). *Landsat 8-9 Operational Land Imager / Thermal Infrared Sensor Level-2, Collection 2* [dataset]. U.S. Geological Survey. https://doi.org/10.5066/P9OGBGM6

## Saved data and costs

Launches, crew, NASA images, space weather and orbit elements keep their last good answer: the backend in `Backend/.cache/` (safe to delete), and the web app in the browser. While a service is rate limiting or down, that copy is shown at once with its date. The first ever load still waits, because there is nothing saved yet. No Redis is needed.

None of the services needs payment for this app's use, but check their terms before a public or commercial launch:

- Google Maps: a demo key has no billing and pauses when its daily quota is used. A normal key needs a billing account and **charges** beyond the monthly free allowance ([pricing](https://developers.google.com/maps/billing-and-pricing/pricing)); set a quota cap and budget alert.
- Open-Meteo place search: the free API is for non-commercial use only ([terms](https://open-meteo.com/en/terms)).
- Launch Library 2: about 15 requests an hour without payment.

## API

| Route | Returns |
|---|---|
| `GET /api/iss/altitude-velocity` | Position, altitude and speed |
| `GET /api/iss/tle` | ISS two-line elements and which service supplied them |
| `GET /api/iss/crew` | People in space |
| `GET /api/space/events?limit=` | Upcoming launches |
| `GET /api/spaceweather/solar-flares` | Flare class, Kp, solar wind |
| `GET /api/nasa/images?query=&limit=&page=` | One page of image metadata; no query means the whole library (NASA allows paging through the first 10,000 results) |
| `GET /api/environment/areas` | Study areas and year limits |
| `GET /api/environment/surface-temperature?area=&month=&start=&end=` | Per-scene statistics and provenance |
| `GET /api/environment/map/<area>/<scene>.png?min=&max=` | Map of an analysed scene |

Errors are `{"error": "..."}` with 400 (bad query), 429 (rate limited, with `Retry-After`) or 502 (source unavailable).

## Layout

```
start.cmd              Windows: install if needed, then run both

Backend/
  app.py               every HTTP route
  sources/             one module per upstream service
  core/                caching and safe upstream errors
  analytics/           Landsat catalogue access and raster processing
  tests/               offline pytest suite (synthetic GeoTIFF fixtures)

Frontend/src/
  app/                 shell: sidebar, background and the page table (pages.tsx)
  features/            one folder per panel or page (iss-map, flight-path, launches, ...)
  components/          UI shared by features: panel frame, loading and empty states
  hooks/               polling and saved-copy loading
  services/            backend requests, orbit elements, NASA imagery addresses
  utils/               orbit math and GeoJSON, formatting, theme
  styles/              theme.css is edited by hand; utilities.css is generated Tailwind output
```

To add a page, add an entry in `app/navigation.ts` and one in `app/pages.tsx`.

`styles/utilities.css` is a fixed Tailwind v4 build: only the class names already in it have any effect.

The layout is for local use: the Flask server is a development server and the API has no authentication.
