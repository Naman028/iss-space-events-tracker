import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ErrorBar, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Analysis, mapUrl, Scene } from "./api";
import { card, Choice, dim, MONTHS, text } from "./shared";

// Same stops as the backend's map colours.
const COLOURS = "linear-gradient(to right, #00040f, #280b54, #65156e, #9f2a63, #d44842, #f57d15, #fac127, #fcffa4)";
const tick = { fill: "var(--space-text-dim)", fontSize: 11 };
const tooltip = { background: "var(--space-card)", border: "1px solid var(--space-border)", borderRadius: 8 };

const day = (scene: Scene) => scene.acquired.slice(0, 10);
const percent = (fraction: number) => `${Math.round(fraction * 100)}%`;

/** Statistics, charts, map, scene table and provenance for one analysis. */
export function TemperatureResults({ result }: { result: Analysis }) {
  const used = result.scenes.filter((s) => s.used);
  const [selected, setSelected] = useState(used.at(-1)?.id ?? "");
  const [mapFailed, setMapFailed] = useState(false);
  const scene = used.find((s) => s.id === selected);
  const series = used.map((s) => ({
    date: day(s),
    median: s.stats!.median,
    range: [s.stats!.median - s.stats!.p5, s.stats!.p95 - s.stats!.median],
  }));
  const bins = scene?.histogram?.pixel_counts.map((count, i) => ({
    from: scene.histogram!.bin_edges_c[i],
    count,
  }));
  const { summary, colour_scale_c: scale } = result;

  return (
    <>
      <div className={card}>
        <h3 className="text-[var(--space-text)] mb-2">
          {result.area.name}, {MONTHS[result.month - 1]} {result.start_year}-{result.end_year}
        </h3>
        {summary ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12 }}>
            <Stat label="Median of scene medians" value={`${summary.median_of_scene_medians} °C`} />
            <Stat label="Lowest scene median" value={`${summary.lowest_scene_median} °C`} />
            <Stat label="Highest scene median" value={`${summary.highest_scene_median} °C`} />
            <Stat label="Scenes used / found" value={`${summary.scenes_used} / ${result.scenes.length}`} />
          </div>
        ) : (
          <p className={text} role="alert">
            No usable scene for this selection, so no temperature is shown.
          </p>
        )}
        {result.unavailable_years.length > 0 && (
          <ul className={dim} style={{ marginTop: 12 }}>
            {result.unavailable_years.map((u) => (
              <li key={u.year}>
                {u.year}: unavailable. {u.reason}.
              </li>
            ))}
          </ul>
        )}
      </div>

      {series.length > 0 && (
        <div className={card}>
          <h3 className="text-[var(--space-text)] mb-2">Surface temperature by acquisition date (°C)</h3>
          <p className={dim}>Dot: median of the area. Bar: 5th to 95th percentile. Dates are not evenly spaced.</p>
          <div style={{ height: 260 }}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series} margin={{ top: 12, right: 12, bottom: 0, left: -12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--space-border)" />
                <XAxis dataKey="date" tick={tick} stroke="var(--space-text-dim)" padding={{ left: 24, right: 24 }} />
                <YAxis tick={tick} stroke="var(--space-text-dim)" domain={[scale!.min - 2, scale!.max + 2]} />
                <Tooltip contentStyle={tooltip} formatter={(value: number) => [`${value} °C`, "median"]} />
                {/* No connecting line: nothing is known between two overpasses. */}
                <Line dataKey="median" stroke="transparent" dot={{ r: 5, fill: "var(--space-accent-3)", stroke: "none" }} isAnimationActive={false}>
                  <ErrorBar dataKey="range" stroke="var(--space-text-dim)" width={6} />
                </Line>
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {scene && scale && (
        <div className={card}>
          <Choice
            label="Scene to show"
            value={selected}
            onChange={(id) => {
              setSelected(id);
              setMapFailed(false);
            }}
            options={used.map((s) => [s.id, `${day(s)} (${s.platform})`])}
          />
          <p className={dim} style={{ margin: "8px 0" }}>
            Acquired {scene.acquired.slice(0, 16).replace("T", " ")} UTC. {percent(scene.pixels!.valid_fraction)} of pixels
            usable. Median ST uncertainty{" "}
            {scene.uncertainty_k_median === null ? "unavailable" : `±${scene.uncertainty_k_median} K`}.
          </p>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16 }}>
            <div>
              {mapFailed ? (
                <p className={text} role="alert">
                  Map image unavailable. Run the analysis again.
                </p>
              ) : (
                <img
                  src={mapUrl(result.area.id, scene.id, scale)}
                  onError={() => setMapFailed(true)}
                  alt={`Surface temperature map of ${result.area.name} on ${day(scene)}, median ${scene.stats!.median} degrees Celsius`}
                  style={{ width: "100%", imageRendering: "pixelated" }}
                />
              )}
              <div style={{ height: 10, background: COLOURS, borderRadius: 4, marginTop: 8 }} />
              <div className={dim} style={{ display: "flex", justifyContent: "space-between" }}>
                <span>{scale.min} °C or lower</span>
                <span>{scale.max} °C or higher</span>
              </div>
              <p className={dim}>
                Gaps (see-through) are excluded pixels. North is up (UTM grid). Bounding box {result.area.bbox.join(", ")}{" "}
                (W, S, E, N).
              </p>
            </div>
            <div>
              <p className={dim}>Pixels per 2 °C bin</p>
              <div style={{ height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bins} margin={{ top: 8, right: 8, bottom: 0, left: -4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--space-border)" />
                    <XAxis dataKey="from" tick={tick} stroke="var(--space-text-dim)" unit="°" />
                    <YAxis tick={tick} stroke="var(--space-text-dim)" />
                    <Tooltip contentStyle={tooltip} labelFormatter={(from) => `${from} to ${Number(from) + 2} °C`} />
                    <Bar dataKey="count" name="pixels" fill="var(--space-accent)" isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <p className={dim}>
                Excluded pixels:{" "}
                {Object.entries(scene.pixels!.excluded)
                  .map(([reason, count]) => `${reason.replace(/_/g, " ")} ${count.toLocaleString()}`)
                  .join(", ")}
                .
              </p>
            </div>
          </div>
        </div>
      )}

      <div className={card}>
        <h3 className="text-[var(--space-text)] mb-2">All scenes</h3>
        <div style={{ overflowX: "auto" }}>
          <table className={text} style={{ width: "100%", minWidth: 620, textAlign: "left" }}>
            <thead>
              <tr className={dim}>
                <th>Date (UTC)</th>
                <th>Median °C</th>
                <th>Mean °C</th>
                <th>5th-95th °C</th>
                <th>Usable</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {result.scenes.map((s) => (
                <tr key={s.id}>
                  <td>
                    <a href={s.metadata_url} target="_blank" rel="noopener noreferrer" title={s.id}>
                      {day(s)}
                    </a>
                  </td>
                  <td>{s.stats?.median ?? "—"}</td>
                  <td>{s.stats?.mean ?? "—"}</td>
                  <td>{s.stats ? `${s.stats.p5} to ${s.stats.p95}` : "—"}</td>
                  <td>{s.pixels ? percent(s.pixels.valid_fraction) : "—"}</td>
                  <td>{s.used ? "Used" : s.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className={card}>
        <h3 className="text-[var(--space-text)] mb-2">Data provenance and limitations</h3>
        <dl className={dim}>
          {Object.entries(result.provenance)
            .filter(([key]) => key !== "limitations")
            .map(([key, value]) => (
              <div key={key} style={{ marginBottom: 6, overflowWrap: "anywhere" }}>
                <dt className="text-[var(--space-text)] capitalize">{key.replace(/_/g, " ")}</dt>
                <dd>{value as string}</dd>
              </div>
            ))}
        </dl>
        <ul className={dim} style={{ listStyle: "disc", paddingLeft: 18, marginTop: 8 }}>
          {result.provenance.limitations.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
    </>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="p-3 rounded-lg bg-[var(--space-card)] border border-[var(--space-border)]">
      <p className={dim}>{label}</p>
      <p className="text-[var(--space-accent)]">{value}</p>
    </div>
  );
}
