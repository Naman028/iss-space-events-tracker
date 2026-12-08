import { useEffect, useState } from "react";
import { nightOutline } from "../../utils/geo";
import { DAILY_LAYER, latestImageryDate, tileUrl } from "../../services/gibs";
import { isLightTheme } from "../../utils/theme";
import { BelowStation } from "./BelowStation";
import { useGroundTrack } from "./useGroundTrack";

const box = "p-3 rounded-lg bg-[var(--space-card)] border border-[var(--space-border)]";
const dim = "text-xs text-[var(--space-text-dim)]";

/**
 * Night shading and imagery on the map, plus the panels under it.
 * `map` is null when Google is unavailable: the panels still work.
 */
export function EarthLayers({ map, panel }: { map: any; panel?: boolean }) {
  const { geo, failed } = useGroundTrack();
  const [imagery, setImagery] = useState(false);
  const [date, setDate] = useState(latestImageryDate);

  // Shade the side of the Earth where it is night now.
  useEffect(() => {
    if (!map) return;
    const shade = new window.google.maps.Polygon({
      map,
      clickable: false,
      strokeOpacity: 0,
      // A light blue-grey tint by day; a deep shadow in the dark theme.
      ...(isLightTheme()
        ? { fillColor: "#1e3a8a", fillOpacity: 0.14 }
        : { fillColor: "#020617", fillOpacity: 0.42 }),
    });
    const update = () => shade.setPath(nightOutline(new Date()).map(([lng, lat]) => ({ lat, lng })));
    update();
    const timer = setInterval(update, 60000);
    return () => {
      clearInterval(timer);
      shade.setMap(null);
    };
  }, [map]);

  // The map draws exactly the GeoJSON that can be downloaded.
  useEffect(() => {
    if (!map || !geo) return;
    map.data.setStyle((feature: any) => {
      // One path in one colour: faded behind the station, solid ahead of it.
      const strokeOpacity = feature.getProperty("kind") === "past-track" ? 0.4 : 1;
      return { strokeColor: "#eab308", strokeOpacity, strokeWeight: 3, fillColor: "#eab308", fillOpacity: 0.08, clickable: false };
    });
    map.data.addGeoJson({
      ...geo,
      features: geo.features.filter((f) => f.geometry.type !== "Point"),
    });
    // addGeoJson returns nothing while Google is still loading its data module, so
    // remove whatever the layer holds (only these features) rather than its result.
    return () => map.data.forEach((f: any) => map.data.remove(f));
  }, [map, geo]);

  useEffect(() => {
    if (!map || !imagery || !date) return;
    const layer = new window.google.maps.ImageMapType({
      tileSize: new window.google.maps.Size(256, 256),
      maxZoom: 9,
      getTileUrl: (tile: { x: number; y: number }, zoom: number) => {
        const n = 2 ** zoom;
        if (tile.y < 0 || tile.y >= n) return null;
        const x = ((tile.x % n) + n) % n;
        return tileUrl(DAILY_LAYER, date, zoom, x, tile.y);
      },
    });
    map.overlayMapTypes.push(layer);
    return () => {
      const i = map.overlayMapTypes.getArray().indexOf(layer);
      if (i >= 0) map.overlayMapTypes.removeAt(i);
    };
  }, [map, imagery, date]);

  const position = (geo?.features[2].geometry.coordinates as [number, number] | undefined) ?? null;

  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(geo)], { type: "application/geo+json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "iss-ground-track.geojson";
    a.click();
    // Some browsers read the blob after click() returns.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (!panel) return null;

  return (
    <div className="mt-4" style={{ display: "grid", gap: 12 }}>
      <div className={box}>
        <p className={dim}>Ground track (faded: last 20 min, solid: next 60 min), footprint and night shading</p>
        {failed && <p className="text-[var(--space-text)]" role="alert">Orbit data unavailable</p>}
        {!failed && !geo && <p className="text-[var(--space-text)]">Loading orbit data...</p>}
        {geo && (
          <>
            <p className="text-[var(--space-accent)]">
              Footprint radius {geo.features[1].properties.radiusKm} km
            </p>
            <p className={dim}>
              SGP4 estimate from orbit elements (NORAD 25544) dated {geo.metadata.orbitEpoch.slice(0, 16).replace("T", " ")} UTC
            </p>
            <button type="button" onClick={download} className="text-xs text-[var(--space-accent)]" style={{ padding: "6px 0" }}>
              Download GeoJSON
            </button>
          </>
        )}
        {map && (
          <p className={dim} style={{ marginTop: 8 }}>
            <label>
              <input type="checkbox" checked={imagery} onChange={(e) => setImagery(e.target.checked)} /> Satellite
              imagery
            </label>
          </p>
        )}
        <p className={dim}>
          <label>
            Imagery date{" "}
            <input type="date" value={date} max={latestImageryDate()} onChange={(e) => setDate(e.target.value)} />
          </label>
        </p>
      </div>

      <div className={box}>
        <p className={dim}>Below the ISS</p>
        <BelowStation position={position} date={date} />
      </div>
    </div>
  );
}
