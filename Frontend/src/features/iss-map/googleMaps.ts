// Loading the Google Maps script.
declare global {
  interface Window {
    google: any;
    initISSMap?: () => void;
    gm_authFailure?: () => void;
  }
}

let loading: Promise<void> | null = null;

/** Loads the Maps JavaScript API once. The key comes from Frontend/.env.local. */
export function loadGoogleMaps(): Promise<void> {
  const key = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  if (!key) return Promise.reject(new Error("Map unavailable: VITE_GOOGLE_MAPS_API_KEY is not set (see README)"));
  if (window.google?.maps?.Map) return Promise.resolve();
  loading ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    window.initISSMap = () => resolve();
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&callback=initISSMap&loading=async`;
    script.async = true;
    script.onerror = () => {
      script.remove();
      loading = null;
      reject(new Error("Map unavailable: Google Maps could not be loaded"));
    };
    document.head.appendChild(script);
  });
  return loading;
}
