// Downloads and caches the ISS orbit elements (TLE).
import type { SatRec } from "satellite.js";
import { parseTle } from "../utils/geo";

const BACKEND_URL = `${import.meta.env.VITE_API_URL || "http://localhost:5000"}/api/iss/tle`;
const CELESTRAK_URL = "https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=TLE";
const STORAGE_KEY = "iss-tle";
const FRESH_MS = 2 * 3600000; // CelesTrak asks clients not to refetch more often
const USABLE_MS = 3 * 86400000; // older elements no longer predict well
const RETRY_MS = 30000;

let cache: { at: number; satrec: Promise<SatRec> } | null = null;

function readStored(): { at: number; text: string; source?: string } | null {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
  } catch {
    return null;
  }
}

async function request(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`TLE request failed: ${response.status}`);
  return response;
}

// The backend first (one cached request for everyone), CelesTrak directly if it is not running.
async function download(): Promise<{ text: string; source: string }> {
  try {
    const { line1, line2, source } = await (await request(BACKEND_URL)).json();
    return { text: `${line1}\n${line2}`, source };
  } catch {
    return { text: await (await request(CELESTRAK_URL)).text(), source: "CelesTrak" };
  }
}

/** The current orbit elements. Callers may ask every second: the network is used rarely. */
export function loadTle(): Promise<SatRec> {
  if (cache && Date.now() - cache.at < FRESH_MS) return cache.satrec;
  const stored = readStored();
  const fresh = stored && Date.now() - stored.at < FRESH_MS;
  const satrec = fresh
    ? Promise.resolve().then(() => parseTle(stored.text, stored.source))
    : download()
        .then(({ text, source }) => {
          const parsed = parseTle(text, source);
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ at: Date.now(), text, source }));
          } catch {
            // private window: keep the in-memory copy only
          }
          return parsed;
        })
        .catch((error) => {
          if (stored && Date.now() - stored.at < USABLE_MS) return parseTle(stored.text, stored.source);
          throw error;
        });
  // Remember a failure for a while so frequent callers do not hammer the sources.
  satrec.catch(() => setTimeout(() => (cache = null), RETRY_MS));
  cache = { at: fresh ? stored.at : Date.now(), satrec };
  return satrec;
}
