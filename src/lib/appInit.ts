/**
 * One-time Landing Page & SPA initialization with sessionStorage guards.
 *
 * - Runs initialization work at most once per browser session (no repeated reloads).
 * - Installs a single-use chunk-load recovery guard (for stale builds after deploy)
 *   so an infinite reload loop can never occur.
 */

const SESSION_INIT_KEY = "uai_landing_initialized_v1";
const CHUNK_RELOAD_GUARD_KEY = "uai_chunk_reload_once";

let memoryInitialized = false;
let preloadErrorBound = false;

export function installChunkErrorRecovery(): void {
  if (preloadErrorBound || typeof window === "undefined") return;
  preloadErrorBound = true;

  window.addEventListener("vite:preloadError", (event) => {
    try {
      const alreadyReloaded = sessionStorage.getItem(CHUNK_RELOAD_GUARD_KEY) === "1";
      if (!alreadyReloaded) {
        event.preventDefault();
        sessionStorage.setItem(CHUNK_RELOAD_GUARD_KEY, "1");
        window.location.reload();
      }
    } catch {
      // If sessionStorage is unavailable, do not reload to avoid any reload loop.
    }
  });
}

export function isLandingInitialized(): boolean {
  if (memoryInitialized) return true;
  try {
    return sessionStorage.getItem(SESSION_INIT_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Perform idempotent, one-time Landing Page initialization on first entry in a session.
 * Subsequent SPA navigations back to `/` skip re-initialization completely.
 */
export function runOneTimeLandingInit(): void {
  if (memoryInitialized) return;
  memoryInitialized = true;

  installChunkErrorRecovery();

  try {
    if (sessionStorage.getItem(SESSION_INIT_KEY) === "1") {
      return;
    }
    sessionStorage.setItem(SESSION_INIT_KEY, "1");
    // Clear any prior single-shot chunk recovery flag once the app boots cleanly.
    sessionStorage.removeItem(CHUNK_RELOAD_GUARD_KEY);
  } catch {
    // Ignore restricted storage modes (private browsing).
  }
}

/** Reset internal memory flag (for unit tests only). */
export function _resetLandingInitForTests(): void {
  memoryInitialized = false;
}
