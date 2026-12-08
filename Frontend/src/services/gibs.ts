// NASA GIBS imagery: free, no key. https://nasa-gibs.github.io/gibs-api-docs/

const HOST = "https://gibs.earthdata.nasa.gov";

/** Daily true-colour imagery from VIIRS on NOAA-20. */
export const DAILY_LAYER = "VIIRS_NOAA20_CorrectedReflectance_TrueColor";

/** Today's global mosaic is still filling in, so yesterday (UTC) is the newest offered. */
export const latestImageryDate = () => new Date(Date.now() - 86400000).toISOString().slice(0, 10);

/**
 * One picture in plate carree projection.
 * `bbox` is [south, west, north, east] in degrees.
 */
export function wmsImageUrl(layer: string, bbox: number[], width: number, height: number, date?: string) {
  return (
    `${HOST}/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0` +
    `&LAYERS=${layer}&CRS=EPSG:4326&BBOX=${bbox.join(",")}&WIDTH=${width}&HEIGHT=${height}&FORMAT=image/jpeg` +
    (date ? `&TIME=${date}` : "")
  );
}

/** One Web Mercator tile, for map overlays. */
export const tileUrl = (layer: string, date: string, zoom: number, x: number, y: number) =>
  `${HOST}/wmts/epsg3857/best/${layer}/default/${date}/GoogleMapsCompatible_Level9/${zoom}/${y}/${x}.jpg`;

const wholeEarth = (layer: string) => wmsImageUrl(layer, [-90, -180, 90, 180], 2048, 1024);

/** Whole-Earth textures for the globe and the flat map. */
export const DAY_TEXTURE = wholeEarth("BlueMarble_ShadedRelief_Bathymetry");
export const NIGHT_TEXTURE = wholeEarth("VIIRS_Black_Marble");
