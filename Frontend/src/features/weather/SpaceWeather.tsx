import { Cloud, Sun, Wind, Zap } from "lucide-react";
import { Panel, PanelHeader } from "../../components/Panel";
import { useRemote } from "../../hooks/useRemote";
import { fetchSpaceWeather } from "../../services/api";

const SOURCE = { href: "https://services.swpc.noaa.gov/json/", name: "NOAA Space Weather Prediction Center" };
const MAX_SAVED_AGE = 6 * 3600000; // older conditions are not "current"
const ACTIVITY = { A: "Quiet", B: "Low", C: "Moderate", M: "High", X: "Extreme" };

// Written out in full because the stylesheet only contains class names it has seen.
const TONES = {
  yellow: ["from-yellow-500/10 to-orange-500/10 border border-yellow-500/30", "text-yellow-400"],
  purple: ["from-purple-500/10 to-pink-500/10 border border-purple-500/30", "text-purple-400"],
  blue: ["from-blue-500/10 to-cyan-500/10 border border-blue-500/30", "text-cyan-400"],
  green: ["from-green-500/10 to-emerald-500/10 border border-green-500/30", "text-green-400"],
};

/** Solar flares, geomagnetic activity, solar wind and radio blackout risk. */
export function SpaceWeather() {
  const { data, loading, savedAt } = useRemote(fetchSpaceWeather, "weather", 60000, MAX_SAVED_AGE);

  const none = loading ? "..." : "Unavailable";
  const kp = data?.kp_history?.at(-1)?.kp ?? null;
  const wind = data?.solar_wind_speed ?? null;
  // Kp 5 and above is a geomagnetic storm.
  const level = (storm: string, active: string, quiet: string) => (kp === null ? none : kp >= 5 ? storm : kp >= 4 ? active : quiet);

  const readings = [
    {
      label: "Solar Activity",
      icon: Sun,
      tone: TONES.yellow,
      value: data ? ACTIVITY[data.flare_class] : none,
      note: data ? `Class ${data.flare_class} X-ray level` : "",
    },
    { label: "Geomagnetic", icon: Zap, tone: TONES.purple, value: `Kp ${kp === null ? "—" : kp.toFixed(1)}`, note: level("Storm", "Active", "Quiet") },
    {
      label: "Solar Wind",
      icon: Wind,
      tone: TONES.blue,
      value: `${wind === null ? "—" : Math.round(wind)} km/s`,
      note: wind === null ? none : wind > 500 ? "High Speed" : wind < 300 ? "Slow Speed" : "Normal Speed",
    },
    {
      label: "Radio Blackout",
      icon: Cloud,
      tone: TONES.green,
      value: data ? `R${data.radio_blackout}` : "—",
      note: data ? (data.radio_blackout ? "Blackout risk" : "No blackout") : none,
    },
  ];

  return (
    <Panel>
      <PanelHeader icon={Sun} accent="yellow" title="Space Weather" subtitle="Current conditions" source={SOURCE} savedAt={savedAt} />

      <div className="grid grid-cols-2 gap-3 mb-4">
        {readings.map(({ label, icon: Icon, tone: [box, colour], value, note }) => (
          <div key={label} className={`p-4 rounded-lg bg-gradient-to-br ${box}`}>
            <div className="flex items-center gap-2 mb-2">
              <Icon className={`w-4 h-4 ${colour}`} />
              <span className="text-xs text-[var(--space-text-dim)]">{label}</span>
            </div>
            <p className={`text-xl ${colour}`}>{value}</p>
            <p className="text-xs text-[var(--space-text-dim)] mt-1">{note}</p>
          </div>
        ))}
      </div>

      <div className="p-4 rounded-lg bg-[var(--space-card)] border border-[var(--space-border)]">
        <div className="flex items-start justify-between mb-2">
          <p className="text-sm text-[var(--space-text)]">Aurora Outlook</p>
          <span className="px-2 py-0.5 rounded bg-green-500/20 text-xs text-green-300">{level("Likely", "Possible", "Unlikely")}</span>
        </div>
        <p className="text-xs text-[var(--space-text-dim)]">
          {kp === null ? "No geomagnetic reading." : "A rough guide from the latest Kp index. Bars show the last five 3-hour readings (UTC)."}
        </p>
        <div className="mt-3 flex gap-2">
          {(data?.kp_history ?? []).map((reading) => (
            <div key={reading.time} title={`Kp ${reading.kp}`} className="flex-1 flex flex-col items-center gap-1">
              <div className="w-full bg-[var(--space-bg)] rounded-sm overflow-hidden h-12" style={{ display: "flex", alignItems: "flex-end" }}>
                <div
                  className="w-full bg-gradient-to-t from-green-500 to-green-400 rounded-sm transition-all"
                  style={{ height: `${(reading.kp / 9) * 100}%` }}
                ></div>
              </div>
              <span className="text-[10px] text-[var(--space-text-dim)]">{reading.time.slice(11, 13)}:00</span>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}
