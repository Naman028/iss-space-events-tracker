// Requests and result types for the Landsat surface temperature page.
import { API_BASE_URL, getJson } from "../../services/api";

export interface Area {
  id: string;
  name: string;
  bbox: [number, number, number, number];
}

export interface Scene {
  id: string;
  acquired: string;
  platform: string;
  scene_cloud_cover_percent: number | null;
  metadata_url: string;
  used: boolean;
  reason: string | null;
  pixels: { total: number; valid: number; valid_fraction: number; excluded: Record<string, number> } | null;
  stats: { min: number; p5: number; median: number; mean: number; p95: number; max: number; std: number } | null;
  histogram: { bin_edges_c: number[]; pixel_counts: number[] } | null;
  uncertainty_k_median: number | null;
}

export interface Analysis {
  area: Area;
  month: number;
  start_year: number;
  end_year: number;
  unit: string;
  scenes: Scene[];
  unavailable_years: { year: number; reason: string }[];
  summary: {
    scenes_used: number;
    median_of_scene_medians: number;
    lowest_scene_median: number;
    highest_scene_median: number;
  } | null;
  colour_scale_c: { min: number; max: number } | null;
  provenance: Record<string, string> & { limitations: string[] };
}

/** The areas that can be analysed and the year limits. */
export function fetchAreas(): Promise<{ areas: Area[]; first_year: number; max_years: number }> {
  return getJson("/api/environment/areas");
}

/** Statistics for one calendar month across a range of years. */
export function fetchAnalysis(area: string, month: number, start: number, end: number): Promise<Analysis> {
  const query = new URLSearchParams({ area, month: `${month}`, start: `${start}`, end: `${end}` });
  // Reading several years of imagery takes much longer than the other requests.
  return getJson(`/api/environment/surface-temperature?${query}`, 240000);
}

/** The temperature picture of one scene, coloured on the given scale. */
export function mapUrl(area: string, sceneId: string, scale: { min: number; max: number }) {
  return `${API_BASE_URL}/api/environment/map/${area}/${encodeURIComponent(sceneId)}.png?min=${scale.min}&max=${scale.max}`;
}
