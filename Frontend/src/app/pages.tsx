// What each page shows.
import type { ReactNode } from "react";
import { motion } from "motion/react";
import { FlightPath } from "../features/flight-path/FlightPath";
import { SpaceGallery } from "../features/gallery/SpaceGallery";
import { SpaceGalleryFull } from "../features/gallery/SpaceGalleryFull";
import { HeroSection } from "../features/home/HeroSection";
import { ISSMap } from "../features/iss-map/ISSMap";
import { SpaceEventsCalendar } from "../features/launches/SpaceEventsCalendar";
import { SpaceEventsFullCalendar } from "../features/launches/SpaceEventsFullCalendar";
import { SpaceTimeline } from "../features/launches/SpaceTimeline";
import { SpaceNews } from "../features/news/SpaceNews";
import { ISSPassTimings } from "../features/passes/ISSPassTimings";
import { VelocityAltitudeCharts } from "../features/telemetry/VelocityAltitudeCharts";
import { SurfaceTemperature } from "../features/temperature/SurfaceTemperature";
import { SpaceWeather } from "../features/weather/SpaceWeather";
import type { Theme } from "../utils/theme";

type Go = (page: string) => void;

// Rows rise into place the first time they scroll into view.
const reveal = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: { duration: 0.5, ease: "easeOut" },
} as const;

function Row({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <motion.div {...reveal} className={className}>
      {children}
    </motion.div>
  );
}

// The map is keyed by theme so that it is rebuilt with the matching colours.
function HomePage({ go, theme }: { go: Go; theme: Theme }) {
  return (
    <div className="space-y-8">
      <HeroSection />
      <Row className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ISSMap key={theme} />
        <FlightPath onViewMore={() => go("trajectory")} />
      </Row>
      <Row className="grid grid-cols-1 gap-6 home-trio">
        <VelocityAltitudeCharts onViewMore={() => go("metrics")} />
        <ISSPassTimings onViewMore={() => go("pass-times")} />
        <SpaceWeather />
      </Row>
      <Row className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <SpaceEventsCalendar onViewMore={() => go("events")} />
        <SpaceGallery onViewMore={() => go("gallery")} />
      </Row>
      <Row>
        <SpaceTimeline />
      </Row>
      <Row>
        <SpaceNews limit={3} onViewAll={() => go("articles")} />
      </Row>
    </div>
  );
}

function Titled({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <h2 className="text-2xl text-[var(--space-text)] mb-6 glow-text">{title}</h2>
      {children}
    </>
  );
}

/** The content for one sidebar entry. `go` moves to another page. */
export function Page({ id, go, theme }: { id: string; go: Go; theme: Theme }) {
  if (id === "home") return <HomePage go={go} theme={theme} />;
  if (id === "articles") return <SpaceNews limit={24} />;

  const pages: Record<string, ReactNode> = {
    "live-map": (
      <Titled title="Live ISS Position">
        <ISSMap key={theme} earthLayers />
      </Titled>
    ),
    trajectory: (
      <Titled title="Flight Path Trajectory">
        <FlightPath />
      </Titled>
    ),
    metrics: (
      <Titled title="Velocity & Altitude Charts">
        <VelocityAltitudeCharts />
      </Titled>
    ),
    "pass-times": (
      <Titled title="Upcoming Passes">
        <ISSPassTimings />
      </Titled>
    ),
    events: (
      <Titled title="Space Events Calendar">
        <SpaceEventsCalendar onViewMore={() => go("events-full")} />
      </Titled>
    ),
    "events-full": <SpaceEventsFullCalendar onBack={() => go("events")} />,
    gallery: <SpaceGalleryFull onBack={() => go("home")} />,
    weather: (
      <Titled title="Space Weather">
        <SpaceWeather />
      </Titled>
    ),
    environment: (
      <Titled title="Land Surface Temperature">
        <SurfaceTemperature />
      </Titled>
    ),
    timeline: (
      <Titled title="Interactive Space Timeline">
        <SpaceTimeline />
      </Titled>
    ),
  };
  return <div className="max-w-6xl mx-auto">{pages[id]}</div>;
}
