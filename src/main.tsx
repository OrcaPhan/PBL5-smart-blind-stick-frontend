import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import { app_router } from "./app/routes/router";
import { ThemeProvider } from "./lib/theme";
import "./styles/global.css";

// Apply saved theme before first paint to avoid flash
const saved_theme = (() => { try { return localStorage.getItem("ss_theme") ?? "dark"; } catch { return "dark"; } })();
document.documentElement.setAttribute("data-theme", saved_theme);

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <ThemeProvider>
      <RouterProvider router={app_router} />
    </ThemeProvider>
  </React.StrictMode>
);
