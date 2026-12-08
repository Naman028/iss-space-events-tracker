import { useState } from "react";
import { Rocket } from "lucide-react";
import { EmptyState, Spinner } from "../../components/Feedback";
import { Panel, PanelHeader } from "../../components/Panel";
import { clockTime, fullDate } from "../../utils/format";
import { tint } from "./launchKind";
import { LAUNCH_SOURCE, useLaunches } from "./useLaunches";

/** Upcoming launches on a vertical line. Selecting one shows its time and site. */
export function SpaceTimeline() {
  const [activeIndex, setActiveIndex] = useState(0);
  const { launches, error, loading, savedAt } = useLaunches(10, "timeline", 300000);

  return (
    <Panel>
      <PanelHeader
        icon={Rocket}
        title="Space Events Timeline"
        subtitle="Upcoming launches. Select one for its time and site."
        source={LAUNCH_SOURCE}
        savedAt={savedAt}
      />

      <div className="relative">
        <div className="absolute left-6 top-0 bottom-0 w-0.5 bg-gradient-to-b from-[var(--space-accent)] via-[var(--space-accent-2)] to-[var(--space-accent-3)]"></div>

        <div className="space-y-6">
          {loading && launches.length === 0 && <Spinner label="Loading timeline..." />}
          {!loading && launches.length === 0 && <EmptyState error={error} empty="No upcoming launches listed" />}

          {launches.map((launch, index) => {
            const Icon = launch.icon;
            const isActive = index === activeIndex;
            const site = [launch.pad, launch.location].filter(Boolean).join(", ") || "Launch site not listed";

            return (
              <div
                key={index}
                className="relative pl-16 cursor-pointer"
                role="button"
                tabIndex={0}
                aria-expanded={isActive}
                onClick={() => setActiveIndex(index)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" && e.key !== " ") return;
                  e.preventDefault();
                  setActiveIndex(index);
                }}
              >
                {/* Marker on the line */}
                <div
                  className="absolute left-0 w-12 h-12 rounded-full flex items-center justify-center border-2 transition-all"
                  style={{
                    borderColor: launch.color,
                    backgroundColor: isActive ? tint(launch.color, 20) : "var(--space-card)",
                    boxShadow: isActive ? `0 0 20px ${tint(launch.color, 40)}` : "none",
                  }}
                >
                  <Icon className="w-5 h-5" style={{ color: launch.color }} />
                </div>

                <div
                  className={`p-4 rounded-lg border transition-all ${
                    isActive
                      ? "bg-[var(--space-card)] border-[var(--space-accent)] shadow-lg"
                      : "bg-[var(--space-card)]/50 border-[var(--space-border)]"
                  }`}
                >
                  <div className="flex items-start justify-between mb-1">
                    <p className="text-sm text-[var(--space-text)]">{launch.title}</p>
                    <span className="text-xs px-2 py-0.5 rounded" style={{ backgroundColor: tint(launch.color, 12), color: launch.color }}>
                      {fullDate(launch.when)}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--space-text-dim)]">
                    {[launch.provider, launch.rocket].filter(Boolean).join(" - ") || "Provider not listed"}
                  </p>

                  {isActive && (
                    <div className="mt-3 pt-3 border-t border-[var(--space-border)]">
                      <p className="text-xs text-[var(--space-text-dim)]">
                        {clockTime(launch.when)} (your time) · {site}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Panel>
  );
}
