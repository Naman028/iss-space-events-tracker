// The pages of the app.
import { Activity, BookOpen, Calendar, Clock, Cloud, History, Home, Image, Map, Orbit, Thermometer } from "lucide-react";

/** Sidebar entries, in order. */
export const MENU = [
  { id: "home", label: "Home", icon: Home },
  { id: "live-map", label: "Live ISS Map", icon: Map },
  { id: "trajectory", label: "Flight Path", icon: Orbit },
  { id: "metrics", label: "Velocity & Altitude", icon: Activity },
  { id: "pass-times", label: "Passes", icon: Clock },
  { id: "events", label: "Space Events", icon: Calendar },
  { id: "gallery", label: "Image Gallery", icon: Image },
  { id: "weather", label: "Space Weather", icon: Cloud },
  { id: "environment", label: "Surface Temperature", icon: Thermometer },
  { id: "timeline", label: "Timeline", icon: History },
  { id: "articles", label: "News", icon: BookOpen },
];
