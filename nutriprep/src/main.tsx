import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
// HashRouter (not BrowserRouter) so that deep links and refreshes work on
// GitHub Pages, which has no server to rewrite unknown paths back to index.html.
// Routes live under a "#", e.g. /NutriPrep/#/grocery.
import { HashRouter } from "react-router-dom";
import "./index.css";
import App from "./App.tsx";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <HashRouter>
      <App />
    </HashRouter>
  </StrictMode>
);