// Run: npm test
import test from "node:test";
import assert from "node:assert/strict";
import { compass, footprintRadiusKm, footprintRings, isNight, nightOutline, parseTle, passes, splitAtAntimeridian, stateAt, subpoint, subsolarPoint, tleEpoch, toGeoJson, toScene, trajectory } from "./geo.ts";

const TLE = `ISS (ZARYA)
1 25544U 98067A   24001.50000000  .00016717  00000+0  30270-3 0  9991
2 25544  51.6416 247.4627 0006703 130.5360 325.0288 15.49815361432440`;

test("splits a track at the date line, in both directions", () => {
  assert.deepEqual(splitAtAntimeridian([[170, 0], [-170, 10]]), [[[170, 0], [180, 5]], [[-180, 5], [-170, 10]]]);
  assert.deepEqual(splitAtAntimeridian([[-170, 10], [170, 0]]), [[[-170, 10], [-180, 5]], [[180, 5], [170, 0]]]);
});

test("footprint radius and date-line split", () => {
  assert.ok(Math.abs(footprintRadiusKm(420) - 2260) < 20);
  assert.equal(footprintRings(0, 0, 420).length, 1);
  for (const lon of [175, -175]) {
    const rings = footprintRings(20, lon, 420);
    assert.equal(rings.length, 2);
    assert.ok(rings.flat().every(([x]) => x >= -180 && x <= 180));
  }
});

test("builds GeoJSON for the track either side of now from a TLE", () => {
  const geo = toGeoJson(parseTle(TLE), new Date("2024-01-01T12:00:00Z"));
  assert.ok(geo);
  const [track, , point] = geo.features;
  assert.equal(track.properties.minutes, 60);
  const coords = (track.geometry.coordinates as number[][][]).flat();
  assert.ok(coords.every(([lon, lat]) => Math.abs(lon) <= 180 && Math.abs(lat) < 52));
  assert.ok(point.properties.altitudeKm! > 370 && point.properties.altitudeKm! < 460);
  assert.throws(() => parseTle("<html>rate limited</html>"));
});

test("finds a pass over a point the satellite flies across", () => {
  const satrec = parseTle(TLE);
  const overhead = new Date("2024-01-01T12:00:00Z");
  const under = subpoint(satrec, overhead)!;
  const found = passes(satrec, under.lat, under.lon, new Date(overhead.getTime() - 1800000), 1);
  assert.equal(found.length, 1);
  assert.ok(found[0].rise < overhead && overhead < found[0].set);
  assert.ok(found[0].maxElevation > 85);
  assert.ok(Math.abs(stateAt(satrec, overhead)!.velocityKmh - 27580) < 300);
  assert.deepEqual([compass(0), compass(95), compass(-45), compass(359)], ["N", "E", "NW", "N"]);
});

test("one trajectory: the tail joins the path ahead where the station is", () => {
  const satrec = parseTle(TLE);
  const now = new Date("2024-01-01T12:00:00Z");
  const { past, ahead } = trajectory(satrec, now);
  const here = subpoint(satrec, now)!;
  assert.deepEqual(past.at(-1), ahead[0]);
  assert.deepEqual(ahead[0], [here.lon, here.lat]);
  const [x, y, z] = toScene(90, 0, 1);
  assert.ok(Math.abs(x) < 1e-9 && y === 0 && z === -1);
});

test("sun position and night side match known dates", () => {
  const june = subsolarPoint(new Date("2024-06-20T20:51:00Z")); // solstice
  assert.ok(Math.abs(june.lat - 23.44) < 0.05);
  const march = subsolarPoint(new Date("2024-03-20T03:06:00Z")); // equinox
  assert.ok(Math.abs(march.lat) < 0.05);
  const noon = subsolarPoint(new Date("2024-04-15T12:00:00Z")); // equation of time is zero
  assert.ok(Math.abs(noon.lon) < 0.3);

  const midday = new Date("2024-06-20T12:00:00Z");
  assert.equal(isNight(0, 0, midday), false);
  assert.equal(isNight(0, 180, midday), true);
  assert.equal(isNight(-80, 0, midday), true); // polar night
  const outline = nightOutline(midday);
  assert.equal(outline.at(-1)![1], -85);
  assert.ok(outline.every(([lon, lat]) => Math.abs(lon) <= 180 && Math.abs(lat) <= 90));
});

test("downloaded GeoJSON follows RFC 7946 and states where it came from", () => {
  const satrec = parseTle(TLE);
  // Through JSON, as the download does.
  const geo = JSON.parse(JSON.stringify(toGeoJson(satrec, new Date("2024-01-01T12:00:00Z"))));
  assert.equal(geo.type, "FeatureCollection");
  assert.equal(tleEpoch(satrec).toISOString(), "2024-01-01T12:00:00.000Z");
  assert.equal(geo.metadata.orbitEpoch, "2024-01-01T12:00:00.000Z");
  assert.match(geo.metadata.kind, /estimate/);

  const positions: number[][] = [];
  const walk = (c: unknown[]): void => (typeof c[0] === "number" ? void positions.push(c as number[]) : c.forEach((x) => walk(x as unknown[])));
  geo.features.forEach((f: any) => walk(f.geometry.coordinates));
  assert.ok(positions.every(([lon, lat]) => Math.abs(lon) <= 180 && Math.abs(lat) <= 90));

  for (const [ring] of geo.features[1].geometry.coordinates) {
    assert.deepEqual(ring[0], ring.at(-1)); // closed
    const area = ring.slice(1).reduce((sum: number, [x, y]: number[], i: number) => sum + (ring[i][0] * y - x * ring[i][1]), 0);
    assert.ok(area > 0); // exterior rings are counterclockwise
  }
});
