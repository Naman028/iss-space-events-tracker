import { fetchISSPosition } from "../services/api";
import { usePolling } from "./usePolling";

/** The station's position, refreshed on the given interval. */
export function useISSPosition(intervalMs = 5000) {
  const { data, loading } = usePolling(fetchISSPosition, intervalMs);
  return { position: data, loading };
}
