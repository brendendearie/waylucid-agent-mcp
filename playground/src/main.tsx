import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// Fonts ship with the app, so the playground makes no third-party requests and works offline.
import "@fontsource/michroma/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-400.css";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "@fontsource/ibm-plex-mono/latin-600.css";
import App from "./App.tsx";
import { Architecture } from "./Architecture.tsx";
import { Hero } from "./Hero.tsx";
import "./index.css";

const view = new URLSearchParams(window.location.search).get("view");

// `?view=hero` and `?view=architecture` render the README figures from the same code and data as the interface.
const figure = view === "hero" ? <Hero /> : view === "architecture" ? <Architecture /> : null;

createRoot(document.getElementById("root")!).render(<StrictMode>{figure ?? <App />}</StrictMode>);
