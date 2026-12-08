import { motion } from "motion/react";
import { MENU } from "./navigation";

/** Logo and page menu. On narrow screens it slides in when `open`. */
export function Sidebar({ active, open, onSelect }: { active: string; open: boolean; onSelect: (id: string) => void }) {
  return (
    <aside
      className={`sidebar fixed top-0 left-0 h-full w-64 border-r border-[var(--space-border)] z-40 transition-transform duration-300 ${
        open ? "translate-x-0" : "-translate-x-full"
      } lg:translate-x-0`}
    >
      <div className="flex flex-col h-full">
        <div className="p-6 border-b border-[var(--space-border)]">
          <div className="flex items-center gap-3">
            <img src="/iss.svg" alt="" width={44} height={44} />
            <div>
              <h1 className="text-[var(--space-text)]">ISS Tracker</h1>
              <p className="text-xs text-[var(--space-text-dim)]">Space Events</p>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-4 overflow-y-auto">
          <div className="space-y-1">
            {MENU.map(({ id, label, icon: Icon }) => {
              const isActive = active === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => onSelect(id)}
                  className={`relative w-full flex items-center gap-3 px-4 py-3 rounded-lg text-left transition-colors ${
                    isActive ? "text-[var(--space-accent)]" : "text-[var(--space-text-dim)] hover:bg-[var(--space-bg)] hover:text-[var(--space-text)]"
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="nav-active"
                      className="absolute inset-0 rounded-lg bg-[var(--space-accent)]/10 border border-[var(--space-accent)]/30"
                      transition={{ type: "spring", stiffness: 400, damping: 32 }}
                    />
                  )}
                  <Icon className="relative w-5 h-5 flex-shrink-0" />
                  <span className="relative text-sm">{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </aside>
  );
}
