// Google Maps colours for the dark theme. The light theme uses Google's defaults.
export const DARK_MAP_STYLE = [
  { elementType: "geometry", stylers: [{ color: "#0b1120" }] },
  { elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#8b9dc3" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#020617", weight: 2 }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#1e3a5f" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#4a90e2" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#1a1f3a" }] },
  { featureType: "administrative", elementType: "geometry.stroke", stylers: [{ color: "#2d3748" }] },
  { featureType: "landscape", elementType: "geometry", stylers: [{ color: "#0f1729" }] },
];
