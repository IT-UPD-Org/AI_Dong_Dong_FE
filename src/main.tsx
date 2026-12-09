import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { Toaster } from "sonner";
import App from "./App";
import { Analytics } from "./lib/analytics";
import { installChunkErrorRecovery } from "./lib/appInit";
import { initSentryLazy } from "./lib/sentry";
import "./index.css";

installChunkErrorRecovery();
initSentryLazy();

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
