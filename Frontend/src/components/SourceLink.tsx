/** The free public service behind a panel. */
export function SourceLink({ href, name }: { href: string; name: string }) {
  return (
    <p className="text-xs text-[var(--space-text-dim)]">
      Free data from{" "}
      <a href={href} target="_blank" rel="noreferrer" className="text-[var(--space-accent)] hover:underline">
        {name}
      </a>
    </p>
  );
}
