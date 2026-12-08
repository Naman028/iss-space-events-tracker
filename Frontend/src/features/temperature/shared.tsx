// Class names and the drop-down used by both halves of the surface temperature page.
export const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const card = "wireframe-border rounded-lg p-6";
export const dim = "text-xs text-[var(--space-text-dim)]";
export const text = "text-sm text-[var(--space-text)]";
const field = "rounded-lg bg-[var(--space-card)] border border-[var(--space-border)] text-[var(--space-text)] text-sm";
export const fieldClass = field;

/** A labelled drop-down. `options` are [value, label] pairs. */
export function Choice(props: { label: string; value: string; options: string[][]; onChange: (value: string) => void }) {
  return (
    <label className={dim}>
      {props.label}
      <br />
      <select className={field} style={{ padding: "6px 10px" }} value={props.value} onChange={(e) => props.onChange(e.target.value)}>
        {props.options.map(([value, name]) => (
          <option key={value} value={value}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
