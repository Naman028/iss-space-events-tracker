import { Orbit } from "lucide-react";
import { TextButton } from "../../components/Feedback";
import { Panel, PanelHeader } from "../../components/Panel";
import { useISSPosition } from "../../hooks/useISSPosition";
import { usePolling } from "../../hooks/usePolling";
import { fetchISSOrbitParams } from "../../services/api";
import { ThreeEarth } from "./ThreeEarth";

/** The globe view of the orbit with the current numbers under it. */
export function FlightPath({ onViewMore }: { onViewMore?: () => void }) {
  const { position } = useISSPosition(1000);
  const { data: orbit } = usePolling(fetchISSOrbitParams, 60000);

  const rows = [
    ["Latitude", position ? `${position.latitude.toFixed(2)}°` : "Unavailable"],
    ["Longitude", position ? `${position.longitude.toFixed(2)}°` : "Unavailable"],
    ["Altitude", position ? `${position.altitude.toFixed(1)} km` : "Unavailable"],
    ["Orbital Period", orbit ? `${orbit.orbital_period_minutes.toFixed(2)} min` : "Unavailable"],
    ["Inclination", orbit ? `${orbit.inclination_deg.toFixed(2)}°` : "Unavailable"],
  ];

  return (
    <Panel>
      <PanelHeader
        icon={Orbit}
        accent="purple"
        title="Flight Path Trajectory"
        subtitle="Same ground track as the map, drawn at orbit height. Drag to rotate, double-click to recentre."
      />

      <div className="relative w-full rounded-lg overflow-hidden" style={{ height: onViewMore ? 300 : 480 }}>
        <ThreeEarth interactive showPath />
      </div>

      <p className="text-xs text-[var(--space-text-dim)]" style={{ marginTop: 6 }}>
        Faded: last 20 minutes. Solid: next 60 minutes. Day and night follow the sun now. The station is a simplified
        model, much larger than life.
      </p>

      <div className="mt-4" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 8 }}>
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between items-center p-2 rounded bg-[var(--space-card)]">
            <span className="text-xs text-[var(--space-text-dim)]">{label}</span>
            <span className="text-sm text-[var(--space-accent-2)]">{value}</span>
          </div>
        ))}
      </div>

      {onViewMore && <TextButton onClick={onViewMore} label="View larger" />}
    </Panel>
  );
}
