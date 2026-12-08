// Orbit geometry and GeoJSON for the ISS. Pure functions: no network, no storage.
// Coordinates are [longitude, latitude] (GeoJSON order).
import {
  twoline2satrec, propagate, gstime, eciToGeodetic, eciToEcf, ecfToLookAngles, degreesLat, degreesLong, type SatRec,
} from "satellite.js";

export type LonLat = [number, number];

/** Mean Earth radius. */
export const EARTH_RADIUS_KM = 6371;
const RAD = Math.PI / 180;

const sources = new WeakMap<SatRec, string>();

/** Turns the two element lines for the ISS (NORAD 25544) into an orbit model. */
export function parseTle(text: string, source = "CelesTrak"): SatRec {
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const line1 = lines.find((l) => l.startsWith("1 25544"));
  const line2 = lines.find((l) => l.startsWith("2 25544"));
  if (!line1 || !line2) throw new Error("No ISS TLE in response");
  const satrec = twoline2satrec(line1, line2);
  sources.set(satrec, source);
  return satrec;
}

/** Which service supplied these orbit elements. */
export const tleSource = (satrec: SatRec) => sources.get(satrec) ?? "CelesTrak";

/** When the orbit elements in use were measured. Predictions degrade as they age. */
export function tleEpoch(satrec: SatRec): Date {
  return new Date((satrec.jdsatepoch - 2440587.5) * 86400000);
}

/** The point on the ground under the satellite, and its height. Null if the model fails. */
export function subpoint(satrec: SatRec, date: Date) {
  const state = propagate(satrec, date);
  if (!state || typeof state.position !== "object") return null;
  const geo = eciToGeodetic(state.position, gstime(date));
  const lon = degreesLong(geo.longitude);
  const lat = degreesLat(geo.latitude);
  if (![lon, lat, geo.height].every(Number.isFinite)) return null;
  return { lon, lat, altKm: geo.height };
}

/** Subpoints from `start` for the given number of minutes. */
export function groundTrack(satrec: SatRec, start: Date, minutes: number, stepSec = 30): LonLat[] {
  const points: LonLat[] = [];
  for (let s = 0; s <= minutes * 60; s += stepSec) {
    const p = subpoint(satrec, new Date(start.getTime() + s * 1000));
    if (p) points.push([p.lon, p.lat]);
  }
  return points;
}

/** Position, altitude and inertial speed at one moment. */
export function stateAt(satrec: SatRec, date: Date) {
  const here = subpoint(satrec, date);
  const state = propagate(satrec, date);
  if (!here || !state || typeof state.velocity !== "object") return null;
  const { x, y, z } = state.velocity; // km/s
  return { ...here, velocityKmh: Math.hypot(x, y, z) * 3600 };
}

export interface Pass {
  rise: Date;
  set: Date;
  maxElevation: number;
  riseAzimuth: number;
  setAzimuth: number;
}

/**
 * Times the satellite climbs above minElevation for an observer.
 * Says nothing about daylight or sunlight, so a pass is not necessarily visible to the eye.
 */
export function passes(satrec: SatRec, lat: number, lon: number, start: Date, hours = 48, minElevation = 10): Pass[] {
  const observer = { latitude: lat * RAD, longitude: lon * RAD, height: 0 };
  const found: Pass[] = [];
  let current: Pass | null = null;
  for (let s = 0; s <= hours * 3600; s += 10) {
    const date = new Date(start.getTime() + s * 1000);
    const state = propagate(satrec, date);
    if (!state || typeof state.position !== "object") continue;
    const look = ecfToLookAngles(observer, eciToEcf(state.position, gstime(date)));
    const elevation = look.elevation / RAD;
    const azimuth = look.azimuth / RAD;
    if (elevation >= minElevation) {
      current ??= { rise: date, set: date, maxElevation: elevation, riseAzimuth: azimuth, setAzimuth: azimuth };
      current.set = date;
      current.setAzimuth = azimuth;
      current.maxElevation = Math.max(current.maxElevation, elevation);
    } else if (current) {
      found.push(current);
      current = null;
    }
  }
  return found;
}

/** The nearest of the eight compass points. */
export function compass(degrees: number): string {
  return ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round((((degrees % 360) + 360) % 360) / 45) % 8];
}

// The path drawn everywhere: a short tail behind and most of an orbit ahead. Together they are
// less than one period, because the ground track does not close on itself (the Earth turns).
export const PAST_MIN = 20;
export const AHEAD_MIN = 60;

/** The ground track behind and ahead of `now`. */
export function trajectory(satrec: SatRec, now: Date) {
  return {
    past: groundTrack(satrec, new Date(now.getTime() - PAST_MIN * 60000), PAST_MIN),
    ahead: groundTrack(satrec, now, AHEAD_MIN),
  };
}

/** three.js position for a point at `radius` Earth radii (y north, -z towards 90 degE). */
export function toScene(lon: number, lat: number, radius: number): [number, number, number] {
  const ring = radius * Math.cos(lat * RAD);
  return [ring * Math.cos(lon * RAD), radius * Math.sin(lat * RAD), -ring * Math.sin(lon * RAD)];
}

/** Where the sun is overhead (US Naval Observatory low-precision formula, about 0.01 deg). */
export function subsolarPoint(date: Date) {
  const days = date.getTime() / 86400000 + 2440587.5 - 2451545;
  const anomaly = (357.529 + 0.98560028 * days) * RAD;
  const longitude = (280.459 + 0.98564736 * days + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)) * RAD;
  const tilt = (23.439 - 0.00000036 * days) * RAD;
  const rightAscension = Math.atan2(Math.cos(tilt) * Math.sin(longitude), Math.cos(longitude));
  const lon = (rightAscension - gstime(date)) / RAD;
  return { lon: ((((lon + 180) % 360) + 360) % 360) - 180, lat: Math.asin(Math.sin(tilt) * Math.sin(longitude)) / RAD };
}

/** True when the sun is below the horizon at a place. */
export function isNight(lat: number, lon: number, date: Date) {
  const sun = subsolarPoint(date);
  const cosine =
    Math.sin(lat * RAD) * Math.sin(sun.lat * RAD) +
    Math.cos(lat * RAD) * Math.cos(sun.lat * RAD) * Math.cos((lon - sun.lon) * RAD);
  return cosine < 0;
}

/** Outline of the night side on a flat map, as [longitude, latitude] points. */
export function nightOutline(date: Date): LonLat[] {
  const sun = subsolarPoint(date);
  const tangent = Math.tan((Math.abs(sun.lat) < 0.01 ? 0.01 : sun.lat) * RAD);
  const outline: LonLat[] = [];
  for (let lon = -180; lon <= 180; lon += 2) {
    outline.push([lon, Math.atan(-Math.cos((lon - sun.lon) * RAD) / tangent) / RAD]);
  }
  const pole = sun.lat > 0 ? -85 : 85; // the pole in darkness
  for (let lon = 180; lon >= -180; lon -= 90) outline.push([lon, pole]);
  return outline;
}

/** Cut a line where it crosses +/-180 deg, adding the crossing point to both sides. */
export function splitAtAntimeridian(points: LonLat[]): LonLat[][] {
  const segments: LonLat[][] = [];
  let current: LonLat[] = [];
  for (const [lon, lat] of points) {
    const prev = current[current.length - 1];
    if (prev && Math.abs(lon - prev[0]) > 180) {
      const edge = prev[0] > 0 ? 180 : -180;
      const unwrapped = lon + 2 * edge;
      const crossLat = prev[1] + ((edge - prev[0]) / (unwrapped - prev[0])) * (lat - prev[1]);
      current.push([edge, crossLat]);
      segments.push(current);
      current = [[-edge, crossLat]];
    }
    current.push([lon, lat]);
  }
  if (current.length > 1) segments.push(current);
  return segments;
}

/** Ground radius of the area from which the satellite is above the horizon. */
export function footprintRadiusKm(altKm: number): number {
  return EARTH_RADIUS_KM * Math.acos(EARTH_RADIUS_KM / (EARTH_RADIUS_KM + altKm));
}

// Keep the part of a ring on one side of a meridian (Sutherland-Hodgman, one edge).
function clip(ring: LonLat[], x: number, keepBelow: boolean): LonLat[] {
  const inside = (p: LonLat) => (keepBelow ? p[0] <= x : p[0] >= x);
  const out: LonLat[] = [];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    if (inside(a)) out.push(a);
    if (inside(a) !== inside(b)) out.push([x, a[1] + ((x - a[0]) / (b[0] - a[0])) * (b[1] - a[1])]);
  });
  return out;
}

/**
 * Footprint as closed counterclockwise rings, split at +/-180 deg.
 * shortcut: assumes the circle never covers a pole, true for the ISS (51.6 deg inclination);
 * handle poles before reusing this for polar satellites.
 */
export function footprintRings(lat: number, lon: number, altKm: number, steps = 90): LonLat[][] {
  const d = footprintRadiusKm(altKm) / EARTH_RADIUS_KM;
  const lat1 = lat * RAD;
  const ring: LonLat[] = [];
  for (let i = steps; i > 0; i--) {
    const bearing = (i / steps) * 2 * Math.PI;
    const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(bearing));
    const dLon = Math.atan2(
      Math.sin(bearing) * Math.sin(d) * Math.cos(lat1),
      Math.cos(d) - Math.sin(lat1) * Math.sin(lat2),
    );
    ring.push([lon + dLon / RAD, lat2 / RAD]); // may run past +/-180 until clipped below
  }

  const parts: LonLat[][] = [clip(clip(ring, 180, true), -180, false)];
  const shift = (r: LonLat[], by: number): LonLat[] => r.map(([x, y]) => [x + by, y]);
  if (ring.some((p) => p[0] > 180)) parts.push(shift(clip(ring, 180, false), -360));
  if (ring.some((p) => p[0] < -180)) parts.push(shift(clip(ring, -180, true), 360));
  return parts.map((r) => [...r, r[0]]);
}

/** Ground track, footprint and subpoint as one GeoJSON FeatureCollection. */
export function toGeoJson(satrec: SatRec, now: Date) {
  const here = subpoint(satrec, now);
  if (!here) return null;
  const path = trajectory(satrec, now);
  const time = now.toISOString();
  return {
    type: "FeatureCollection" as const,
    // A foreign member, allowed by RFC 7946: where the geometry came from.
    metadata: {
      source: `${tleSource(satrec)} TLE for NORAD 25544, propagated with SGP4 (satellite.js)`,
      orbitEpoch: tleEpoch(satrec).toISOString(),
      generated: time,
      crs: "WGS 84 longitude, latitude",
      kind: "model estimate, not a measured position",
    },
    features: [
      {
        type: "Feature" as const,
        properties: { kind: "ground-track", start: time, minutes: AHEAD_MIN },
        geometry: {
          type: "MultiLineString" as const,
          coordinates: splitAtAntimeridian(path.ahead),
        },
      },
      {
        type: "Feature" as const,
        properties: { kind: "footprint", time, radiusKm: Math.round(footprintRadiusKm(here.altKm)) },
        geometry: {
          type: "MultiPolygon" as const,
          coordinates: footprintRings(here.lat, here.lon, here.altKm).map((r) => [r]),
        },
      },
      {
        type: "Feature" as const,
        properties: { kind: "subpoint", time, altitudeKm: Math.round(here.altKm) },
        geometry: { type: "Point" as const, coordinates: [here.lon, here.lat] },
      },
      {
        type: "Feature" as const,
        properties: { kind: "past-track", end: time, minutes: PAST_MIN },
        geometry: {
          type: "MultiLineString" as const,
          coordinates: splitAtAntimeridian(path.past),
        },
      },
    ],
  };
}
