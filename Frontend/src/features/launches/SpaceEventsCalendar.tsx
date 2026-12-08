import { Calendar } from "lucide-react";
import { EmptyState, LoadingPanel, WideButton } from "../../components/Feedback";
import { Panel, PanelHeader } from "../../components/Panel";
import { shortDate } from "../../utils/format";
import { LaunchIcon } from "./LaunchIcon";
import { LAUNCH_SOURCE, useLaunches } from "./useLaunches";

/** The next five launches. */
export function SpaceEventsCalendar({ onViewMore }: { onViewMore?: () => void }) {
  const { launches, error, loading, savedAt } = useLaunches(5, "calendar", 300000);

  if (loading && launches.length === 0) return <LoadingPanel label="Loading events..." />;

  return (
    <Panel>
      <PanelHeader icon={Calendar} accent="pink" title="Upcoming Space Events" subtitle="Next launches" source={LAUNCH_SOURCE} savedAt={savedAt} />

      <div className="space-y-3">
        {launches.length === 0 && <EmptyState error={error} empty="No upcoming launches listed" />}
        {launches.map((launch, index) => (
          <div
            key={index}
            className="group p-4 rounded-lg bg-[var(--space-card)] border border-[var(--space-border)] hover:border-[var(--space-accent)]/50 transition-all"
          >
            <div className="flex items-center gap-3">
              <LaunchIcon icon={launch.icon} color={launch.color} />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-[var(--space-text)] group-hover:text-[var(--space-accent)] transition-colors">{launch.title}</p>
                <p className="text-xs text-[var(--space-text-dim)]">{shortDate(launch.when)}</p>
              </div>
              <div className="px-2 py-1 rounded bg-[var(--space-bg)] text-xs text-[var(--space-text-dim)]">Launch</div>
            </div>
          </div>
        ))}
      </div>

      {onViewMore && <WideButton onClick={onViewMore} label="View Full Calendar" />}
    </Panel>
  );
}
