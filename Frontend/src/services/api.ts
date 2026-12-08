// Data access. Orbit values come from the TLE; everything else from the Flask backend.
// Failures throw (or return an empty list): nothing here invents a value.
import { stateAt } from "../utils/geo";
import { loadTle } from "./tle";

export interface ISSPosition {
  latitude: number;
  longitude: number;
  altitude: number;
  velocity: number;
  timestamp: string;
}

export interface SpaceWeatherData {
  flare_class: "A" | "B" | "C" | "M" | "X";
  xray_flux: number;
  radio_blackout: number;
  kp_history: Array<{ time: string; kp: number }>;
  solar_wind_speed: number | null;
  timestamp: string;
}

export interface VelocityAltitudePoint {
  time: string;
  velocity: number;
  altitude: number;
}

/** The Flask backend. Override with VITE_API_URL. */
export const API_BASE_URL: string = import.meta.env.VITE_API_URL || "http://localhost:5000";

const stale = new WeakMap<object, number>();

/** When the backend saved this answer, if it is not a fresh one. */
export const savedSince = (data: unknown) => (typeof data === "object" && data ? (stale.get(data) ?? null) : null);

/** Throws with a message fit to show the user; never returns a stand-in value. */
export async function getJson(path: string, timeoutMs = 20000) {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { signal: AbortSignal.timeout(timeoutMs) });
  } catch {
    throw new Error("The backend is not running. Start it with start.cmd in the project folder.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || data.error) throw new Error(data?.error ?? `Request failed: ${response.status}`);
  if (data.stale) stale.set(data, Date.parse(data.saved_at));
  return data;
}

// Computed from the orbit data (instant, matches the map track); the backend is the fallback.
export async function fetchISSPosition(): Promise<ISSPosition> {
  try {
    const now = new Date();
    const state = stateAt(await loadTle(), now);
    if (!state) throw new Error("Could not propagate the orbit");
    return {
      latitude: state.lat,
      longitude: state.lon,
      altitude: state.altKm,
      velocity: state.velocityKmh,
      timestamp: now.toISOString(),
    };
  } catch {
    const data = await getJson("/api/iss/altitude-velocity", 30000);
    return {
      latitude: data.latitude,
      longitude: data.longitude,
      altitude: data.altitude_km,
      velocity: data.velocity_kmh,
      timestamp: data.timestamp,
    };
  }
}

// The last 20 minutes, one point a minute, propagated from the orbit data.
export async function fetchVelocityAltitudeHistory(): Promise<VelocityAltitudePoint[]> {
  const satrec = await loadTle();
  const now = Date.now();
  return Array.from({ length: 21 }, (_, i) => {
    const date = new Date(now - (20 - i) * 60000);
    const state = stateAt(satrec, date);
    if (!state) throw new Error("Could not propagate the orbit");
    return {
      time: date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      velocity: Math.round(state.velocityKmh),
      altitude: Math.round(state.altKm * 10) / 10,
    };
  });
}

/** Current solar and geomagnetic readings. */
export function fetchSpaceWeather(): Promise<SpaceWeatherData> {
  return getJson("/api/spaceweather/solar-flares");
}

// Read from the TLE already loaded for the map, so no second CelesTrak request is needed.
export async function fetchISSOrbitParams() {
  const { no, inclo } = await loadTle(); // radians per minute, radians
  return { orbital_period_minutes: (2 * Math.PI) / no, inclination_deg: (inclo * 180) / Math.PI };
}

/** How many people are in space. */
export function fetchISSCrew(): Promise<{ count: number }> {
  return getJson("/api/iss/crew");
}

export interface Launch {
  mission: string | null;
  provider: string | null;
  rocket: string | null;
  location: string | null;
  launch_pad: string | null;
  launch_time: string;
}

/** Upcoming launches, soonest first. */
export async function fetchSpaceEvents(limit = 10): Promise<Launch[]> {
  const data = await getJson(`/api/space/events?limit=${limit}`, 35000);
  const since = savedSince(data);
  if (since) stale.set(data.events, since);
  return data.events;
}

export interface NasaImage {
  nasa_id: string | null;
  title: string | null;
  description: string;
  date_created: string | null;
  image_url: string;
}

export interface NasaImagePage {
  total_hits: number;
  page: number;
  pages: number;
  images: NasaImage[];
}

/** An empty query returns the whole library, page by page. */
export function fetchNASAImages(query = "", limit = 10, page = 1): Promise<NasaImagePage> {
  return getJson(`/api/nasa/images?query=${encodeURIComponent(query)}&limit=${limit}&page=${page}`);
}

/** The public page for one image. */
export const nasaDetailsUrl = (id: string | null) =>
  id ? `https://images.nasa.gov/details/${encodeURIComponent(id)}` : "https://images.nasa.gov/";

export interface NewsArticle {
  id: number;
  title: string;
  url: string;
  image_url: string;
  news_site: string;
  summary: string;
  published_at: string;
}

// Public API with CORS enabled, so no backend step is needed.
export async function fetchSpaceNews(limit: number): Promise<NewsArticle[]> {
  const response = await fetch(`https://api.spaceflightnewsapi.net/v4/articles/?limit=${limit}`, {
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`News request failed: ${response.status}`);
  const { results } = await response.json();
  // Links come from outside: accept web addresses only.
  return results.filter((a: NewsArticle) => /^https?:\/\//.test(a.url));
}

/** Coordinates for a city name (Open-Meteo), or null if there is none. */
export async function searchPlace(name: string): Promise<{ lat: number; lon: number; label: string } | null> {
  const response = await fetch(
    `https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(name)}`,
    { signal: AbortSignal.timeout(10000) },
  );
  if (!response.ok) throw new Error(`Place search failed: ${response.status}`);
  const hit = (await response.json()).results?.[0];
  return hit ? { lat: hit.latitude, lon: hit.longitude, label: `${hit.name}, ${hit.country ?? ""}` } : null;
}
