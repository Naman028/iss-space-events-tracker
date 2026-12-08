import { useMemo } from "react";

const STAR_COUNT = 90;

/** The sky behind every page: stars and nebulae at night, clouds and sunlight by day. */
export function SkyBackground() {
  // Placed once, so the stars do not jump each time the page changes.
  const stars = useMemo(
    () =>
      Array.from({ length: STAR_COUNT }, (_, i) => ({
        top: `${Math.random() * 100}%`,
        left: `${Math.random() * 100}%`,
        width: i % 9 ? 2 : 3,
        height: i % 9 ? 2 : 3,
        animationDuration: `${2 + Math.random() * 3}s`,
        animationDelay: `${Math.random() * 3}s`,
      })),
    [],
  );

  return (
    <div className="sky" aria-hidden="true">
      <div className="stars">
        {stars.map((style, i) => (
          <div key={i} style={style} />
        ))}
      </div>
    </div>
  );
}
