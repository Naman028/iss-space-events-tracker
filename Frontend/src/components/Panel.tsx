// The card and heading shared by every dashboard panel.
import type { ReactNode } from "react";
import { ArrowLeft, LucideIcon } from "lucide-react";
import { SavedNote } from "./SavedNote";
import { SourceLink } from "./SourceLink";

// Written out in full because the stylesheet only contains class names it has seen.
const ACCENTS = {
  blue: ["bg-[var(--space-accent)]/10 border border-[var(--space-accent)]/30", "text-[var(--space-accent)]"],
  purple: ["bg-[var(--space-accent-2)]/10 border border-[var(--space-accent-2)]/30", "text-[var(--space-accent-2)]"],
  pink: ["bg-[var(--space-accent-3)]/10 border border-[var(--space-accent-3)]/30", "text-[var(--space-accent-3)]"],
  yellow: ["bg-yellow-500/10 border border-yellow-500/30", "text-yellow-400"],
};

/** The framed card that holds one panel. */
export function Panel({ children, className = "h-full" }: { children: ReactNode; className?: string }) {
  return <div className={`wireframe-border card-3d rounded-lg p-6 ${className}`}>{children}</div>;
}

interface PanelHeaderProps {
  icon: LucideIcon;
  title: string;
  subtitle?: ReactNode;
  accent?: keyof typeof ACCENTS;
  /** The public service behind the panel. */
  source?: { href: string; name: string };
  /** Set while the panel shows a saved copy of its data. */
  savedAt?: number | null;
  /** Adds a back button. */
  onBack?: () => void;
  /** Placed at the right end of the heading. */
  aside?: ReactNode;
}

/** Icon, title and the optional notes under it. */
export function PanelHeader({ icon: Icon, title, subtitle, accent = "blue", source, savedAt, onBack, aside }: PanelHeaderProps) {
  const [box, colour] = ACCENTS[accent];
  return (
    <div className="flex items-center gap-3 mb-4">
      {onBack && (
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="p-2 rounded-lg bg-[var(--space-card)] border border-[var(--space-border)] text-[var(--space-text)] hover:border-[var(--space-accent)] transition-all"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
      )}
      <div className={`p-2 rounded-lg ${box}`}>
        <Icon className={`w-5 h-5 ${colour}`} />
      </div>
      <div className="flex-1">
        <h3 className="text-[var(--space-text)]">{title}</h3>
        {subtitle && <p className="text-xs text-[var(--space-text-dim)]">{subtitle}</p>}
        {source && <SourceLink {...source} />}
        <SavedNote at={savedAt ?? null} />
      </div>
      {aside}
    </div>
  );
}
