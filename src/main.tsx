import * as Sentry from "@sentry/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Toaster } from "sonner";
import App from "./App";
import { Analytics } from "./lib/analytics";
import "./index.css";

if (import.meta.env.VITE_SENTRY_DSN) {
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    integrations: [Sentry.replayIntegration()],
    tracesSampleRate: 1.0,
    replaysOnErrorSampleRate: 1.0,
  });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {/* Render navigations as urgent updates. In transition mode the landing
        page's per-frame 3D illustration updates kept interrupting the route
        render, so /chat could sit unrendered for seconds with no requests. */}
    <BrowserRouter useTransitions={false}>
      <App />
    </BrowserRouter>
    <Toaster position="top-right" />
    <Analytics />
  </StrictMode>,
);
