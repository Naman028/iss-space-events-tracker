import { FormEvent, useState } from "react";
import { SourceLink } from "../../components/SourceLink";
import { useRemote } from "../../hooks/useRemote";
import { Analysis, fetchAnalysis, fetchAreas } from "./api";
import { card, Choice, dim, fieldClass, MONTHS, text } from "./shared";
import { TemperatureResults } from "./TemperatureResults";

/** Historical Landsat surface temperature: pick an area and years, then analyse. */
export function SurfaceTemperature() {
  const areas = useRemote(fetchAreas, "areas");
  const lastFullYear = new Date().getUTCFullYear() - 1;
  const [area, setArea] = useState("berlin");
  const [month, setMonth] = useState(7);
  const [start, setStart] = useState(lastFullYear - 3);
  const [end, setEnd] = useState(lastFullYear);
  const [result, setResult] = useState<Analysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  const run = async (event: FormEvent) => {
    event.preventDefault();
    setRunning(true);
    setError(null);
    setResult(null);
    try {
      setResult(await fetchAnalysis(area, month, start, end));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRunning(false);
    }
  };

  const years = areas.data
    ? Array.from({ length: new Date().getUTCFullYear() - areas.data.first_year + 1 }, (_, i) => areas.data!.first_year + i)
    : [];

  return (
    <div className="space-y-6">
      <div className={card}>
        <p className={dim}>
          Historical Landsat 8 and 9 surface temperature over a small city area. This is how hot surfaces were at the
          satellite's late-morning overpass, not the air temperature, and not live.
        </p>
        <SourceLink href="https://planetarycomputer.microsoft.com/dataset/landsat-c2-l2" name="Landsat Collection 2 on Microsoft Planetary Computer" />
        {areas.error && (
          <p className={text} role="alert" style={{ marginTop: 12 }}>
            {areas.error}
          </p>
        )}
        {areas.data && (
          <form onSubmit={run} style={{ display: "flex", flexWrap: "wrap", gap: 12, marginTop: 12, alignItems: "flex-end" }}>
            <Choice label="Area" value={area} onChange={setArea} options={areas.data.areas.map((a) => [a.id, a.name])} />
            <Choice label="Month" value={`${month}`} onChange={(v) => setMonth(+v)} options={MONTHS.map((m, i) => [`${i + 1}`, m])} />
            <Choice label="From" value={`${start}`} onChange={(v) => setStart(+v)} options={years.map((y) => [`${y}`, `${y}`])} />
            <Choice label="To" value={`${end}`} onChange={(v) => setEnd(+v)} options={years.map((y) => [`${y}`, `${y}`])} />
            <button type="submit" disabled={running} className={fieldClass} style={{ padding: "8px 16px" }}>
              {running ? "Reading imagery..." : "Analyse"}
            </button>
          </form>
        )}
        {running && (
          <p className={dim} role="status" style={{ marginTop: 12 }}>
            Reading satellite files. Several years can take a minute or more.
          </p>
        )}
        {error && (
          <p className={text} role="alert" style={{ marginTop: 12 }}>
            {error}
          </p>
        )}
      </div>

      {result && <TemperatureResults key={`${result.area.id}-${result.month}-${result.start_year}-${result.end_year}`} result={result} />}
    </div>
  );
}
