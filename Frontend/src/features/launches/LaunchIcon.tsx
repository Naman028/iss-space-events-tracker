import type { LucideIcon } from "lucide-react";
import { tint } from "./launchKind";

/** The coloured square icon beside a launch. */
export function LaunchIcon({ icon: Icon, color, large }: { icon: LucideIcon; color: string; large?: boolean }) {
  return (
    <div
      className={`rounded-lg flex-shrink-0 ${large ? "p-3" : "p-2"}`}
      style={{ backgroundColor: tint(color, 12), border: `1px solid ${tint(color, 25)}` }}
    >
      <Icon className={large ? "w-6 h-6" : "w-4 h-4"} style={{ color }} />
    </div>
  );
}
