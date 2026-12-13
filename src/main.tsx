import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import "katex/dist/katex.min.css";
import "./styles/theme.css";
import App from "./App";
import { startSync } from "./lib/sync";
import "./lib/install"; // listen for the browser's install offer from the start
import { applyPrefs } from "./lib/prefs";

applyPrefs(); // dark pages, before anything is drawn
startSync();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>,
);
