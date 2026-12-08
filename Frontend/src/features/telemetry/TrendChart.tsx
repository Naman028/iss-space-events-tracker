import { useId } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { TrendingUp } from "lucide-react";
import type { VelocityAltitudePoint } from "../../services/api";

const tick = { fill: "var(--space-text-dim)", fontSize: 10 };

interface TrendChartProps {
  title: string;
  /** The latest value, already formatted. */
  latest: string;
  data: VelocityAltitudePoint[];
  dataKey: "velocity" | "altitude";
  color: string;
  /** Decimal places on the value axis. */
  decimals: number;
}

/** One labelled line over time with a soft fill under it. */
export function TrendChart({ title, latest, data, dataKey, color, decimals }: TrendChartProps) {
  const gradient = useId();
  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <TrendingUp className="w-4 h-4" style={{ color }} />
        <p className="text-sm text-[var(--space-text-dim)]">{title}</p>
        <span className="ml-auto" style={{ color }}>
          {latest}
        </span>
      </div>
      <div className="h-32">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data}>
            <defs>
              <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={color} stopOpacity={0.3} />
                <stop offset="95%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--space-border)" />
            <XAxis dataKey="time" stroke="var(--space-text-dim)" tick={tick} />
            <YAxis stroke="var(--space-text-dim)" tick={tick} domain={["dataMin", "dataMax"]} tickFormatter={(v: number) => v.toFixed(decimals)} />
            <Tooltip contentStyle={{ background: "var(--space-card)", border: "1px solid var(--space-border)", borderRadius: 8 }} />
            <Area isAnimationActive={false} type="monotone" dataKey={dataKey} stroke={color} strokeWidth={2} fill={`url(#${gradient})`} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
