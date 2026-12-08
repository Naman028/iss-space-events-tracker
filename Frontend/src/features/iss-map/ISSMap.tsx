import { useEffect, useRef, useState } from "react";
import { Globe } from "lucide-react";
import { LoadingPanel, TextButton } from "../../components/Feedback";
import { Panel, PanelHeader } from "../../components/Panel";
import { useISSPosition } from "../../hooks/useISSPosition";
import { isLightTheme } from "../../utils/theme";
import { EarthLayers } from "./EarthLayers";
import { FlatMap } from "./FlatMap";
import { loadGoogleMaps } from "./googleMaps";
import { DARK_MAP_STYLE } from "./mapStyle";

// Google can fail without telling us, so check that it has drawn after this long.
const DRAW_TIMEOUT_MS = 4000;
// Remembered so later visits show the built-in map at once instead of waiting again.
let googleFailure: string | null = null;

/**
 * Live position on Google Maps, or on the built-in map when Google cannot draw.
 * `earthLayers` adds the ground track details and imagery panels.
 */
export function ISSMap({ earthLayers }: { earthLayers?: boolean }) {
  const container = useRef<HTMLDivElement>(null);
  const marker = useRef<any>(null);
  const { position, loading } = useISSPosition(2000);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [map, setMap] = useState<any>(null);
  const [mapError, setError] = useState<string | null>(googleFailure);
  // Off once the visitor drags the Google map, so their view is left alone.
  const [following, setFollowing] = useState(true);
  const fail = (message: string) => setError((googleFailure = message));

  useEffect(() => {
    if (googleFailure) return;
    let live = true;
    // Google calls this when it refuses the key: wrong key, restriction, billing or quota.
    window.gm_authFailure = () => fail("Google Maps refused the key (invalid, restricted or over its daily quota).");
    loadGoogleMaps()
      .then(() => live && setMapLoaded(true))
      .catch((e: Error) => live && fail(e.message));
    return () => {
      live = false;
    };
  }, []);

  // Create the map once the Google script is ready.
  useEffect(() => {
    if (!mapLoaded || !container.current) return;
    const { maps } = window.google;
    const light = isLightTheme();
    try {
      const created = new maps.Map(container.current, {
        center: { lat: 0, lng: 0 },
        zoom: 2,
        minZoom: 2,
        maxZoom: 8,
        styles: light ? [] : DARK_MAP_STYLE,
        backgroundColor: light ? "#e5e7eb" : "#0a0e27",
        streetViewControl: false,
        mapTypeControl: false,
      });
      created.addListener("dragstart", () => setFollowing(false));
      setMap(created);
      marker.current = new maps.Marker({
        title: "International Space Station",
        icon: { url: "/iss.svg", scaledSize: new maps.Size(48, 48), anchor: new maps.Point(24, 24) },
        zIndex: 1000,
      });
    } catch (error) {
      console.error("Could not create the map:", error);
    }
    // Over quota, Google draws nothing and does not call gm_authFailure.
    const check = window.setTimeout(() => {
      if (!container.current?.querySelector(".gm-style")) fail("Google Maps did not draw; its daily quota may be used up.");
    }, DRAW_TIMEOUT_MS);
    return () => {
      window.clearTimeout(check);
      marker.current?.setMap(null);
    };
  }, [mapLoaded]);

  // Move the marker; it joins the map only once a real position is known.
  useEffect(() => {
    if (!map || !marker.current) return;
    if (!position) {
      marker.current.setMap(null);
      return;
    }
    const here = { lat: position.latitude, lng: position.longitude };
    if (!marker.current.getPosition()) map.setCenter(here);
    marker.current.setPosition(here);
    marker.current.setMap(map);
    const bounds = map.getBounds();
    if (following && bounds && !bounds.contains(here)) map.panTo(here);
  }, [map, position, following]);

  if (loading && !mapLoaded && !mapError) return <LoadingPanel label="Loading map and ISS position..." />;

  return (
    <Panel className="h-full flex flex-col">
      <PanelHeader
        icon={Globe}
        title="ISS Live Position"
        subtitle="Updates every 2 seconds"
        aside={position && <div className="w-3 h-3 rounded-full bg-green-500 pulse-glow" title="Receiving positions"></div>}
      />

      {mapError && (
        <>
          <p className="mb-2 text-xs text-[var(--space-text-dim)]" role="status">
            {mapError} Showing the built-in map.
          </p>
          <FlatMap fill={!earthLayers} />
        </>
      )}
      <div
        ref={container}
        className="relative w-full bg-[var(--space-bg)] rounded-lg overflow-hidden border border-[var(--space-border)]"
        style={mapError ? { display: "none" } : earthLayers ? { height: 460 } : { flex: 1, minHeight: 300 }}
      />

      {map && !mapError && !following && position && (
        <TextButton
          label="Follow the ISS again"
          onClick={() => {
            setFollowing(true);
            map.panTo({ lat: position.latitude, lng: position.longitude });
          }}
        />
      )}

      {(map || mapError) && <EarthLayers map={mapError ? null : map} panel={earthLayers} />}

      {!position && !loading && (
        <p className="mt-4 text-[var(--space-text)]" role="alert">
          Live position unavailable
        </p>
      )}

      {position && (
        <div className="mt-4 grid grid-cols-2 gap-3">
          {[
            ["Latitude", position.latitude],
            ["Longitude", position.longitude],
          ].map(([label, value]) => (
            <div key={label} className="p-3 rounded-lg bg-[var(--space-card)] border border-[var(--space-border)]">
              <p className="text-xs text-[var(--space-text-dim)]">{label}</p>
              <p className="text-[var(--space-accent)]">{(value as number).toFixed(2)}°</p>
            </div>
          ))}
        </div>
      )}
    </Panel>
  );
}
