import { motion } from "motion/react";
import { Clock, Globe, Satellite, TrendingUp } from "lucide-react";
import { useISSPosition } from "../../hooks/useISSPosition";
import { usePolling } from "../../hooks/usePolling";
import { useRemote } from "../../hooks/useRemote";
import { fetchISSCrew, fetchISSOrbitParams } from "../../services/api";
import { coordinates } from "../../utils/format";

const rise = { hidden: { opacity: 0, y: 16 }, shown: { opacity: 1, y: 0 } };

/** The home page banner: headline, current position and four headline numbers. */
export function HeroSection() {
  // Each value loads on its own, so one slow or failed source does not hold back the rest.
  const { position, loading } = useISSPosition(30000);
  const orbit = usePolling(fetchISSOrbitParams, 30000);
  const crew = useRemote(fetchISSCrew, "crew", 1800000);

  const missing = loading ? "..." : "—";
  const stats = [
    {
      label: "Velocity",
      icon: TrendingUp,
      colour: "text-[var(--space-accent)]",
      value: position ? Math.round(position.velocity).toLocaleString() : missing,
      unit: "km/h",
    },
    { label: "Altitude", icon: Globe, colour: "text-[var(--space-accent-2)]", value: position ? position.altitude.toFixed(0) : missing, unit: "km" },
    {
      label: "Orbit Period",
      icon: Clock,
      colour: "text-[var(--space-accent-3)]",
      value: orbit.data ? orbit.data.orbital_period_minutes.toFixed(2) : "—",
      unit: "minutes",
    },
    {
      label: "Crew",
      icon: Satellite,
      colour: "text-[var(--space-accent)]",
      value: crew.data?.count ?? "—",
      unit: crew.savedAt ? "people in space (saved)" : "people in space",
    },
  ];

  return (
    <div className="hero relative mb-8">
      <div className="hero-text relative py-4 z-10">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--space-accent)]/10 border border-[var(--space-accent)]/30 mb-4">
            <div className="w-2 h-2 rounded-full bg-green-500 pulse-glow"></div>
            <span className="text-xs text-[var(--space-accent)]">
              {position ? `ISS is currently at ${coordinates(position.latitude, position.longitude)}` : "ISS position unavailable"}
            </span>
          </div>

          <h1 className="text-4xl md:text-5xl text-[var(--space-text)] mb-4 glow-text">Track the International Space Station in Real‑Time</h1>
          <p className="text-[var(--space-text-dim)] mb-8 text-lg">
            Follow the ISS journey around Earth, discover upcoming space events, and explore the wonders of space exploration.
          </p>

          <motion.div
            className="grid grid-cols-2 md:grid-cols-4 gap-4"
            initial="hidden"
            animate="shown"
            transition={{ staggerChildren: 0.1, delayChildren: 0.15 }}
          >
            {stats.map(({ label, icon: Icon, colour, value, unit }) => (
              <motion.div
                key={label}
                variants={rise}
                className="p-4 rounded-lg bg-[var(--space-card)]/80 backdrop-blur-sm border border-[var(--space-border)]"
              >
                <div className="flex items-center gap-2 mb-2">
                  <Icon className={`w-4 h-4 ${colour}`} />
                  <span className="text-xs text-[var(--space-text-dim)]">{label}</span>
                </div>
                <p className="text-lg text-[var(--space-text)]">{value}</p>
                <p className="text-xs text-[var(--space-text-dim)]">{unit}</p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </div>
      <div className="hero-art">
        {/* NASA photo s135e011814 with the sky removed. NASA asks to be credited. */}
        <img src="/iss-station.webp" alt="The International Space Station" title="Photo: NASA" width={651} height={856} />
      </div>
    </div>
  );
}
