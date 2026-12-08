import { Calendar } from "lucide-react";
import { EmptyState, Spinner } from "../../components/Feedback";
import { Panel, PanelHeader } from "../../components/Panel";
import { longDateTime } from "../../utils/format";
import { LaunchIcon } from "./LaunchIcon";
import { LAUNCH_SOURCE, useLaunches } from "./useLaunches";

/** Every upcoming launch with provider, rocket and site. */
export function SpaceEventsFullCalendar({ onBack }: { onBack?: () => void }) {
  const { launches, error, loading, savedAt } = useLaunches(100, "full-calendar");

  return (
    <Panel className="">
      <PanelHeader
        icon={Calendar}
        accent="pink"
        title="Full Space Events Calendar"
        subtitle="Upcoming launches from Launch Library 2"
        source={LAUNCH_SOURCE}
        savedAt={savedAt}
        onBack={onBack}
      />

      {loading && <Spinner label="Loading events..." />}
      {!loading && launches.length === 0 && <EmptyState error={error} empty="No upcoming launches listed" />}

      <div className="space-y-4 max-h-[600px] overflow-y-auto">
        {launches.map((launch, index) => {
          const details = [
            ["Provider", launch.provider],
            ["Rocket", launch.rocket],
            ["Location", launch.location || launch.pad],
          ].filter(([, value]) => value);
          return (
            <div
              key={index}
              className="group p-5 rounded-lg bg-[var(--space-card)] border border-[var(--space-border)] hover:border-[var(--space-accent)]/50 transition-all"
            >
              <div className="flex items-start gap-4">
                <LaunchIcon icon={launch.icon} color={launch.color} large />
                <div className="flex-1 min-w-0">
                  <h4 className="text-lg text-[var(--space-text)] group-hover:text-[var(--space-accent)] transition-colors mb-1">
                    {launch.title}
                  </h4>
                  <p className="text-sm text-[var(--space-text-dim)] mb-2">{longDateTime(launch.when)}</p>
                  <div className="flex flex-wrap gap-3 mt-3">
                    {details.map(([label, value]) => (
                      <div key={label} className="px-3 py-1 rounded bg-[var(--space-bg)] text-xs text-[var(--space-text-dim)]">
                        {label}: {value}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
