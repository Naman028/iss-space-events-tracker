import { Moon, Rocket, Users } from "lucide-react";

/** Icon and accent for a launch, matched on whole words ("mission" is not "ISS"). */
export function launchKind(name: string) {
  if (/\b(moon|lunar|artemis)\b/i.test(name)) return { icon: Moon, color: "var(--space-accent-3)" };
  if (/\b(iss|crew|spacewalk)\b/i.test(name)) return { icon: Users, color: "var(--space-accent-2)" };
  return { icon: Rocket, color: "var(--space-accent)" };
}

/** The same colour made see-through, for backgrounds and borders. */
export const tint = (color: string, percent: number) => `color-mix(in srgb, ${color} ${percent}%, transparent)`;
