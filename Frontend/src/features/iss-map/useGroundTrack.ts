import { usePolling } from "../../hooks/usePolling";
import { loadTle } from "../../services/tle";
import { toGeoJson } from "../../utils/geo";

/** The ground track, footprint and subpoint now, refreshed every 2 seconds. */
export function useGroundTrack() {
  const { data, loading } = usePolling(async () => toGeoJson(await loadTle(), new Date()), 2000);
  return { geo: data, failed: !loading && !data };
}
