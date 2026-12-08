import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { DAILY_LAYER, wmsImageUrl } from "../../services/gibs";
import { isNight } from "../../utils/geo";

const REFRESH_SECONDS = 10;
const dim = "text-xs text-[var(--space-text-dim)]";

interface Shot {
  url: string;
  lat: number;
  lon: number;
  at: Date;
  date: string;
}

/**
 * The NASA GIBS picture of the ground under the station, replaced every 10 seconds.
 * The next picture is loaded before it is shown, so the panel never blinks empty.
 */
export function BelowStation({ position, date }: { position: [number, number] | null; date: string }) {
  const [shot, setShot] = useState<Shot | null>(null);
  const [seconds, setSeconds] = useState(0);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [request, setRequest] = useState(0);
  const latest = useRef(position);
  latest.current = position;
  const ready = position !== null;

  useEffect(() => {
    const at = latest.current;
    if (!at || !date) return;
    const [lon, lat] = at;
    // shortcut: a box crossing +/-180 degrees shows a blank strip; stitch two requests if that matters.
    const box = [lat - 5, lon - 5, lat + 5, lon + 5].map((v) => +v.toFixed(2));
    const url = wmsImageUrl(DAILY_LAYER, box, 400, 400, date);
    const image = new Image();
    let live = true;
    let timer: ReturnType<typeof setInterval> | undefined;
    const countDown = () => {
      setLoading(false);
      let left = REFRESH_SECONDS;
      setSeconds(left);
      timer = setInterval(() => {
        left -= 1;
        setSeconds(left);
        if (left <= 0) setRequest((n) => n + 1);
      }, 1000);
    };
    setLoading(true);
    image.onload = () => {
      if (!live) return;
      setShot({ url, lat, lon, at: new Date(), date });
      setFailed(false);
      countDown();
    };
    image.onerror = () => {
      if (!live) return;
      setFailed(true);
      countDown();
    };
    image.src = url;
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [request, date, ready]);

  if (!position) return <p className="text-[var(--space-text)]">Unavailable</p>;

  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-start" }}>
      <div style={{ position: "relative", flex: "0 1 320px", aspectRatio: "1", background: "#000", borderRadius: 8, overflow: "hidden" }}>
        <AnimatePresence>
          {shot && (
            <motion.img
              key={shot.url}
              src={shot.url}
              alt={`Satellite image of the area around latitude ${shot.lat.toFixed(1)}, longitude ${shot.lon.toFixed(1)} on ${shot.date}`}
              initial={{ opacity: 0, scale: 1.06 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.8 }}
              style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}
            />
          )}
        </AnimatePresence>
        {shot && (
          // The station is above the middle of the picture.
          <span
            aria-hidden="true"
            style={{ position: "absolute", left: "50%", top: "50%", width: 22, height: 22, margin: "-11px 0 0 -11px", borderRadius: "50%", border: "2px solid #fff", background: "rgba(244,63,94,0.75)", boxShadow: "0 0 0 2px rgba(2,6,23,0.8)" }}
          />
        )}
      </div>
      <div style={{ flex: "1 1 220px", minWidth: 0 }}>
      <p className="text-sm text-[var(--space-accent)]" role="timer" aria-live="off">
        {loading ? "Fetching image..." : `Next image in ${seconds} s`}
      </p>
      <div style={{ height: 4, background: "var(--space-border)", borderRadius: 2 }}>
        <div
          style={{
            height: "100%",
            width: loading ? "0%" : `${(seconds / REFRESH_SECONDS) * 100}%`,
            background: "var(--space-accent)",
            borderRadius: 2,
            transition: "width 1s linear",
          }}
        />
      </div>
      {failed && (
        <p className={dim} role="alert">
          The latest image could not be loaded{shot ? "; the previous one is shown" : ""}.
        </p>
      )}
      {shot && (
        <p className={dim} style={{ marginTop: 6 }}>
          Area at {shot.lat.toFixed(2)}°, {shot.lon.toFixed(2)}° (position at {shot.at.toISOString().slice(11, 19)} UTC), about
          10° across; the dot marks the point under the station. The picture is the daytime pass of {shot.date}, not a live camera.
          {isNight(shot.lat, shot.lon, shot.at) && " It is night under the station now."} Black or white wedges are gaps in
          that day's coverage. NASA GIBS, VIIRS NOAA-20.
        </p>
      )}
      </div>
    </div>
  );
}
