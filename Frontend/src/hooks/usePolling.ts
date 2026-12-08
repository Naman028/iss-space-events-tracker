import { useEffect, useRef, useState } from "react";

/**
 * Calls `load` now and then every `intervalMs`.
 * For live values: a failure clears the data, so an old value is never shown as current.
 * Pass a `key` that changes whenever the inputs of `load` change.
 * For data worth keeping between visits use useRemote instead.
 */
export function usePolling<T>(load: () => Promise<T>, intervalMs: number, key = "") {
  const [state, setState] = useState<{ data: T | null; error: string | null; loading: boolean }>({
    data: null,
    error: null,
    loading: true,
  });
  const latest = useRef(load);
  latest.current = load;

  useEffect(() => {
    let live = true;
    const run = () =>
      latest
        .current()
        .then((data) => live && setState({ data, error: null, loading: false }))
        .catch((e: Error) => live && setState({ data: null, error: e.message, loading: false }));
    run();
    const timer = setInterval(run, intervalMs);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [intervalMs, key]);

  return state;
}
