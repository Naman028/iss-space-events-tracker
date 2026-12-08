import { clockTime, shortDate } from "../utils/format";

/** Shown while a panel holds an earlier copy of its data. */
export function SavedNote({ at }: { at: number | null }) {
  if (!at) return null;
  const when = new Date(at);
  return (
    <p className="text-xs text-[var(--space-text-dim)]" role="status">
      Saved data from {shortDate(when)}, {clockTime(when)}; updates when the source answers.
    </p>
  );
}
