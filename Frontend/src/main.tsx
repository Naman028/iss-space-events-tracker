import { createRoot } from "react-dom/client";
import App from "./app/App";
// Order matters: the theme builds on the compiled utility classes.
import "./styles/utilities.css";
import "./styles/theme.css";

createRoot(document.getElementById("root")!).render(<App />);
