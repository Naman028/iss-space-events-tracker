// Loading, empty and error states, and the "see more" buttons.

/** A turning ring with a line of text. */
export function Spinner({ label }: { label: string }) {
  return (
    <div className="text-center py-8" role="status">
      <div className="w-12 h-12 border-4 border-[var(--space-accent)] border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
      <p className="text-[var(--space-text-dim)]">{label}</p>
    </div>
  );
}

/** A whole card that is still loading. */
export function LoadingPanel({ label }: { label: string }) {
  return (
    <div className="wireframe-border card-3d rounded-lg p-6 h-full flex items-center justify-center">
      <Spinner label={label} />
    </div>
  );
}

/** Why there is nothing to list: the error if there was one, otherwise `empty`. */
export function EmptyState({ error, empty, className = "" }: { error?: string | null; empty: string; className?: string }) {
  return (
    <p className={`text-sm text-[var(--space-text-dim)] text-center py-4 ${className}`} role={error ? "alert" : undefined}>
      {error ?? empty}
    </p>
  );
}

/** A centred link-style button under a panel. */
export function TextButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <div className="mt-4 text-center">
      <button type="button" className="text-[var(--space-accent)] hover:underline" onClick={onClick}>
        {label}
      </button>
    </div>
  );
}

/** A full-width button under a list. */
export function WideButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      className="w-full mt-4 p-3 rounded-lg border border-[var(--space-border)] bg-[var(--space-card)] text-sm text-[var(--space-text)] hover:border-[var(--space-accent)] transition-all"
      onClick={onClick}
    >
      {label}
    </button>
  );
}
