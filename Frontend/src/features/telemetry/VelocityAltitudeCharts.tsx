import { Activity } from "lucide-react";
import { LoadingPanel, TextButton } from "../../components/Feedback";
import { Panel, PanelHeader } from "../../components/Panel";
import { usePolling } from "../../hooks/usePolling";
import { fetchVelocityAltitudeHistory } from "../../services/api";
import { TrendChart } from "./TrendChart";

/** Speed and height of the station over the last 20 minutes. */
export function VelocityAltitudeCharts({ onViewMore }: { onViewMore?: () => void }) {
  const { data, loading } = usePolling(fetchVelocityAltitudeHistory, 30000);
  const latest = data?.at(-1);

  if (loading) return <LoadingPanel label="Loading data..." />;

  return (
    <Panel>
      <PanelHeader icon={Activity} accent="pink" title="Velocity & Altitude" subtitle="Last 20 minutes, SGP4 estimate from the current orbit elements" />

      {!data || !latest ? (
        <p className="text-sm text-[var(--space-text-dim)] text-center py-4" role="alert">
          Orbit data unavailable. Trying again every 30 seconds.
        </p>
      ) : (
        <div className="space-y-6">
          <TrendChart
            title="Velocity (km/h)"
            latest={`${latest.velocity.toLocaleString()} km/h`}
            data={data}
            dataKey="velocity"
            color="var(--space-accent)"
            decimals={0}
          />
          <TrendChart
            title="Altitude (km)"
            latest={`${latest.altitude.toFixed(1)} km`}
            data={data}
            dataKey="altitude"
            color="var(--space-accent-2)"
            decimals={1}
          />
        </div>
      )}

      {onViewMore && <TextButton onClick={onViewMore} label="View More" />}
    </Panel>
  );
}
