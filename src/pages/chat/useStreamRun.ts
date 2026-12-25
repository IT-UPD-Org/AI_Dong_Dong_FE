import { useEffect, useRef, useState } from "react";

/** One reply stream: its abort signal and a guard that turns false once it is aborted or superseded. */
export interface StreamRun {
  signal: AbortSignal;
  isCurrent: () => boolean;
}

/**
 * Owns the single active reply stream. Every `begin` or `cancel` starts a new
 * session, so callbacks from an older stream see `isCurrent() === false` and
 * stop writing. The stream is aborted on unmount.
 */
export function useStreamRun() {
  const controllerRef = useRef<AbortController | null>(null);
  const sessionRef = useRef(0);
  // True while this page is reading a reply stream (send or resume); shows the Stop button.
  const [streaming, setStreaming] = useState(false);

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
      sessionRef.current += 1;
    };
  }, []);

  function begin(): StreamRun {
    const controller = new AbortController();
    controllerRef.current = controller;
    setStreaming(true);
    const session = ++sessionRef.current;
    return {
      signal: controller.signal,
      isCurrent: () => session === sessionRef.current && !controller.signal.aborted,
    };
  }

  /** Mark the current stream finished. Call only while its `isCurrent()` holds. */
  function end() {
    controllerRef.current = null;
    setStreaming(false);
  }

  /** Abort the current stream and invalidate its callbacks. */
  function cancel() {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setStreaming(false);
    sessionRef.current += 1;
  }

  return { controllerRef, streaming, begin, end, cancel };
}
