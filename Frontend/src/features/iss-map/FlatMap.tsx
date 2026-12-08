import { KeyboardEvent, PointerEvent, useRef, useState } from "react";
import { DAY_TEXTURE } from "../../services/gibs";
import { LonLat, nightOutline } from "../../utils/geo";
import { isLightTheme } from "../../utils/theme";
import { Centre, moveCentre } from "./mapView";
import { useGroundTrack } from "./useGroundTrack";

const MAX_ZOOM = 4; // the background picture blurs beyond this
const STEP = 15; // degrees per arrow key press at zoom 1
const button =
  "rounded-lg bg-[var(--space-card)] border border-[var(--space-border)] text-sm text-[var(--space-text)] hover:border-[var(--space-accent)]";

// SVG y grows downwards, so latitude is negated.
const points = (line: number[][]) => line.map(([lon, lat]) => `${lon},${-lat}`).join(" ");

/**
 * World map that needs no key, used when Google Maps cannot draw.
 * Drag or use the arrow keys to move it; the buttons zoom and reset.
 */
export function FlatMap({ fill }: { fill?: boolean }) {
  const { geo, failed } = useGroundTrack();
  const [zoom, setZoom] = useState(1);
  // null until the visitor moves the map; until then it uses the default view.
  const [moved, setMoved] = useState<Centre | null>(null);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);

  const light = isLightTheme();
  // Yellow disappears against the bright day map.
  const track = light ? "#ea580c" : "#facc15";
  // The night outline closes at +/-85 deg; stretch that edge to the pole.
  const night = nightOutline(new Date()).map(([lon, lat]): LonLat => [lon, Math.abs(lat) === 85 ? Math.sign(lat) * 90 : lat]);
  const [ahead, footprint, here, past] = geo?.features ?? [];
  const lines = (feature: typeof ahead, opacity: number) =>
    (feature?.geometry.coordinates as LonLat[][] | undefined)?.map((line, i) => (
      <polyline key={i} points={points(line)} fill="none" stroke={track} strokeWidth={2.5} strokeOpacity={opacity} vectorEffect="non-scaling-stroke" />
    ));
  const [lon, lat] = (here?.geometry.coordinates as LonLat | undefined) ?? [0, 0];

  const width = (fill ? 180 : 360) / zoom;
  const height = 180 / zoom;
  // A wide card crops the top and bottom, so the default view has to follow the latitude too.
  const box = svg.current?.getBoundingClientRect();
  const halfShown = box?.width ? Math.min(height, (width * box.height) / box.width) / 2 : height / 2;
  // By default the card view follows the station and the full map shows the whole world.
  const centre = moved ?? (fill ? moveCentre({ x: lon, y: 0 }, 0, -lat, halfShown) : { x: 0, y: 0 });
  const station = 18 / zoom;

  // `dx` and `dy` are in degrees.
  const move = (dx: number, dy: number) => {
    const element = svg.current;
    const scale = element?.getScreenCTM()?.a;
    if (!element || !scale) return;
    const halfHeight = element.getBoundingClientRect().height / scale / 2;
    setMoved((previous) => moveCentre(previous ?? centre, dx, dy, halfHeight));
  };

  const drag = (event: PointerEvent) => {
    const scale = svg.current?.getScreenCTM()?.a;
    if (!pointer.current || !scale) return;
    move((pointer.current.x - event.clientX) / scale, (pointer.current.y - event.clientY) / scale);
    pointer.current = { x: event.clientX, y: event.clientY };
  };

  const changeZoom = (factor: number) => setZoom((z) => Math.min(MAX_ZOOM, Math.max(1, z * factor)));
  const reset = () => {
    setZoom(1);
    setMoved(null);
  };

  const keys = (event: KeyboardEvent) => {
    const step = STEP / zoom;
    const actions: Record<string, () => void> = {
      ArrowLeft: () => move(-step, 0),
      ArrowRight: () => move(step, 0),
      ArrowUp: () => move(0, -step),
      ArrowDown: () => move(0, step),
      "+": () => changeZoom(2),
      "=": () => changeZoom(2),
      "-": () => changeZoom(0.5),
    };
    if (!actions[event.key]) return;
    event.preventDefault();
    actions[event.key]();
  };

  const world = (
    <>
      <image href={DAY_TEXTURE} x={-180} y={-90} width={360} height={180} preserveAspectRatio="none" style={{ filter: light ? "brightness(1.9) saturate(0.85)" : "brightness(0.7)" }} />
      <polygon points={points(night)} fill={light ? "#1e3a8a" : "#020617"} fillOpacity={light ? 0.18 : 0.6} />
      {(footprint?.geometry.coordinates as LonLat[][][] | undefined)?.map(([ring], i) => (
        <polygon key={i} points={points(ring)} fill="#facc15" fillOpacity={0.14} stroke={track} vectorEffect="non-scaling-stroke" />
      ))}
      {lines(past, 0.45)}
      {lines(ahead, 1)}
      {here && <image href="/iss.svg" x={lon - station / 2} y={-lat - station / 2} width={station} height={station} />}
    </>
  );

  return (
    <>
      <div
        className="rounded-lg overflow-hidden border border-[var(--space-border)]"
        style={{ position: "relative", ...(fill ? { flex: 1, minHeight: 300 } : {}) }}
      >
        <svg
          ref={svg}
          viewBox={`${centre.x - width / 2} ${centre.y - height / 2} ${width} ${height}`}
          preserveAspectRatio={fill ? "xMidYMid slice" : "xMidYMid meet"}
          style={{
            cursor: "grab",
            touchAction: "none",
            userSelect: "none",
            ...(fill ? { position: "absolute", inset: 0, width: "100%", height: "100%" } : { display: "block", width: "100%", height: "auto" }),
          }}
          tabIndex={0}
          role="application"
          aria-label="World map with the ISS position, ground track, footprint and night side. Drag or use the arrow keys to move, plus and minus to zoom."
          onKeyDown={keys}
          onPointerDown={(event) => {
            event.currentTarget.setPointerCapture(event.pointerId);
            pointer.current = { x: event.clientX, y: event.clientY };
          }}
          onPointerMove={drag}
          onPointerUp={() => (pointer.current = null)}
          onPointerCancel={() => (pointer.current = null)}
        >
          {/* Repeated on both sides so the view can cross +/-180 deg. */}
          {[-360, 0, 360].map((shift) => (
            <g key={shift} transform={`translate(${shift} 0)`}>
              {world}
            </g>
          ))}
        </svg>
        <div className="flex gap-2" style={{ position: "absolute", right: 8, bottom: 8 }}>
          {(moved || zoom > 1) && (
            <button type="button" onClick={reset} className={button} style={{ padding: "4px 10px" }}>
              Reset view
            </button>
          )}
          <button type="button" onClick={() => changeZoom(2)} disabled={zoom >= MAX_ZOOM} aria-label="Zoom in" className={button} style={{ width: 32, height: 32 }}>
            +
          </button>
          <button type="button" onClick={() => changeZoom(0.5)} disabled={zoom <= 1} aria-label="Zoom out" className={button} style={{ width: 32, height: 32 }}>
            -
          </button>
        </div>
      </div>
      <p className="text-xs text-[var(--space-text-dim)]" style={{ marginTop: 4 }}>
        {failed ? "Orbit data unavailable. " : ""}Drag to move. Imagery: NASA Blue Marble. Track: last 20 min faded, next 60 min solid.
      </p>
    </>
  );
}
