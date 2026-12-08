import { FormEvent, useEffect, useState } from "react";
import { Eye } from "lucide-react";
import { EmptyState, LoadingPanel, TextButton } from "../../components/Feedback";
import { Panel, PanelHeader } from "../../components/Panel";
import { usePolling } from "../../hooks/usePolling";
import { searchPlace } from "../../services/api";
import { loadTle } from "../../services/tle";
import { clockTime, fullDate } from "../../utils/format";
import { compass, Pass, passes } from "../../utils/geo";

// The stated default until location is allowed or a city is searched.
const DEFAULT_PLACE = { lat: 40.7128, lon: -74.006, label: "New York (default)" };

const strength = (elevation: number) => (elevation > 60 ? "High" : elevation > 30 ? "Medium" : "Low");

function PassRow({ pass }: { pass: Pass }) {
  const height = strength(pass.maxElevation);
  const minutes = Math.max(1, Math.round((pass.set.getTime() - pass.rise.getTime()) / 60000));
  return (
    <li className="rounded-lg bg-[var(--space-card)] border border-[var(--space-border)]" style={{ padding: "8px 12px" }}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm text-[var(--space-text)]">
          {fullDate(pass.rise)}, {clockTime(pass.rise)}
        </p>
        <span
          className={`rounded text-xs ${height === "High" ? "bg-yellow-500/20 text-yellow-300" : "bg-blue-500/20 text-blue-300"}`}
          style={{ padding: "0 6px" }}
        >
          {height}
        </span>
      </div>
      <p className="text-xs text-[var(--space-text-dim)]">
        {minutes} min · max {Math.round(pass.maxElevation)}° · {compass(pass.riseAzimuth)} → {compass(pass.setAzimuth)}
      </p>
    </li>
  );
}

/** When the station will next be above the horizon at a place. */
export function ISSPassTimings({ onViewMore }: { onViewMore?: () => void }) {
  // The home card has a "View More" button and shows less than the full page.
  const count = onViewMore ? 6 : 12;
  const hours = onViewMore ? 48 : 120;
  const [place, setPlace] = useState(DEFAULT_PLACE);
  const [query, setQuery] = useState("");
  const [searchError, setSearchError] = useState("");

  useEffect(() => {
    navigator.geolocation?.getCurrentPosition((p) =>
      setPlace({ lat: p.coords.latitude, lon: p.coords.longitude, label: "Your location" }),
    );
  }, []);

  const { data, error, loading } = usePolling(
    async () => passes(await loadTle(), place.lat, place.lon, new Date(), hours).slice(0, count),
    300000,
    `${place.lat},${place.lon},${hours},${count}`,
  );

  const search = async (event: FormEvent) => {
    event.preventDefault();
    if (!query.trim()) return;
    try {
      const hit = await searchPlace(query.trim());
      if (!hit) return setSearchError("No place found with that name");
      setSearchError("");
      setPlace(hit);
    } catch {
      setSearchError("Place search is unavailable");
    }
  };

  if (loading) return <LoadingPanel label="Loading pass times..." />;

  return (
    <Panel>
      <PanelHeader icon={Eye} title="Upcoming Passes" subtitle={`${place.label}. Above 10°; daylight passes are not visible.`} />

      <form onSubmit={search} className="flex gap-3 mb-4">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search a city"
          aria-label="Search a city"
          className="w-full rounded-lg bg-[var(--space-card)] border border-[var(--space-border)] text-[var(--space-text)] text-sm"
          style={{ padding: "6px 10px", minWidth: 0 }}
        />
        <button type="submit" className="text-sm text-[var(--space-accent)]">
          Search
        </button>
      </form>
      {searchError && (
        <p className="text-xs text-[var(--space-text-dim)] mb-4" role="alert">
          {searchError}
        </p>
      )}

      {!data?.length ? (
        <EmptyState error={error ? "Orbit data unavailable" : null} empty={`No passes in the next ${hours} hours.`} />
      ) : (
        <ul style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(230px, 100%), 1fr))", gap: 8 }}>
          {data.map((pass) => (
            <PassRow key={pass.rise.getTime()} pass={pass} />
          ))}
        </ul>
      )}

      {onViewMore ? (
        <TextButton onClick={onViewMore} label="View More" />
      ) : (
        <p className="text-xs text-[var(--space-text-dim)] mt-4">
          The next 12 passes at most, in this device's local time. Predicted from the current orbit elements; later times are less
          certain.
        </p>
      )}
    </Panel>
  );
}
