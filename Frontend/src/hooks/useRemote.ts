import { useEffect, useState } from "react";
import { savedSince } from "../services/api";

const PREFIX = "saved:";
const MAX_SAVED = 30;
const WEEK = 7 * 86400000;

interface Saved<T> {
  data: T;
  at: number;
}

function readSaved<T>(key: string, maxAgeMs: number): Saved<T> | null {
  try {
    const saved = JSON.parse(localStorage.getItem(PREFIX + key) ?? "null");
    return saved && Date.now() - saved.at < maxAgeMs ? saved : null;
  } catch {
    return null;
  }
}

function writeSaved<T>(key: string, saved: Saved<T>) {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(saved));
    // Gallery searches make new keys, so drop the oldest beyond the limit.
    const keys = Object.keys(localStorage).filter((k) => k.startsWith(PREFIX));
    const age = (k: string) => JSON.parse(localStorage.getItem(k) ?? "{}").at ?? 0;
    keys.sort((a, b) => age(a) - age(b)).slice(0, Math.max(0, keys.length - MAX_SAVED)).forEach((k) => localStorage.removeItem(k));
  } catch {
    // private window or full storage: nothing is kept
  }
}

/**
 * Loads remote data, showing the last copy kept in this browser while it does.
 * `savedAt` is set whenever what is shown is such a copy, so it can be labelled.
 */
export function useRemote<T>(load: () => Promise<T>, key: string, refreshMs?: number, maxAgeMs = WEEK) {
  const [state, setState] = useState<{ data: T | null; error: string | null; loading: boolean; savedAt: number | null }>(() => {
    const saved = readSaved<T>(key, maxAgeMs);
    return { data: saved?.data ?? null, error: null, loading: !saved, savedAt: saved?.at ?? null };
  });

  useEffect(() => {
    let live = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let tries = 0;
    let good = readSaved<T>(key, maxAgeMs);
    if (good) setState({ data: good.data, error: null, loading: false, savedAt: good.at });
    const again = (ms: number) => {
      clearTimeout(retry);
      if (++tries <= 3) retry = setTimeout(run, ms);
    };
    const run = (): Promise<unknown> =>
      load()
        .then((data) => {
          // Set when the backend answered with its own saved copy and is fetching a new one.
          const since = savedSince(data);
          good = { data, at: since ?? Date.now() };
          writeSaved(key, good);
          if (since) again(10000);
          else tries = 0;
          if (live) setState({ data, error: null, loading: false, savedAt: since });
        })
        .catch((e: Error) => {
          if (!live) return;
          setState({ data: good?.data ?? null, error: e.message, loading: false, savedAt: good?.at ?? null });
          again(30000);
        });
    run();
    const timer = refreshMs ? setInterval(run, refreshMs) : undefined;
    return () => {
      live = false;
      clearInterval(timer);
      clearTimeout(retry);
    };
    // `key` stands for everything `load` depends on.
  }, [key, refreshMs]);

  return state;
}
