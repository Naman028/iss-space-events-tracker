// The shell: sky, theme switch, sidebar and the current page.
import { useEffect, useState } from "react";
import { motion, MotionConfig } from "motion/react";
import { Menu, Moon, Sun, X } from "lucide-react";
import { applyTheme, storedTheme } from "../utils/theme";
import { Page } from "./pages";
import { Sidebar } from "./Sidebar";
import { SkyBackground } from "./SkyBackground";

const barButton =
  "p-2 rounded-lg bg-[var(--space-card)] border border-[var(--space-border)] text-[var(--space-text)] hover:border-[var(--space-accent)]";

/** Holds the three pieces of page state: theme, current page and whether the menu is open. */
export default function App() {
  const [theme, setTheme] = useState(storedTheme);
  const [page, setPage] = useState("home");
  // Only matters on narrow screens; wide ones always show the sidebar.
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Applied during render, so panels created in this pass already see the new theme.
  applyTheme(theme);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [page]);

  const go = (next: string) => {
    setPage(next);
    setSidebarOpen(false);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen">
        <SkyBackground />

        {/* A bar on narrow screens; on wide ones only the theme button shows, in the corner. */}
        <header className="topbar">
          <button
            type="button"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label={sidebarOpen ? "Close menu" : "Open menu"}
            aria-expanded={sidebarOpen}
            className={`${barButton} lg:hidden`}
          >
            {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <motion.button
            type="button"
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className={barButton}
            style={{ marginLeft: "auto" }}
            aria-label={theme === "dark" ? "Switch to white theme" : "Switch to black theme"}
          >
            <motion.span key={theme} className="block" initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }}>
              {theme === "dark" ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </motion.span>
          </motion.button>
        </header>

        <Sidebar active={page} open={sidebarOpen} onSelect={go} />

        <main className="min-h-screen lg:ml-64">
          <div className="page-content p-6 lg:p-8 relative z-10">
            <motion.div key={page} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: "easeOut" }}>
              <Page id={page} go={go} theme={theme} />
            </motion.div>
          </div>
        </main>
      </div>
    </MotionConfig>
  );
}
