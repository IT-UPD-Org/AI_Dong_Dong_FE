import { useEffect, useState } from 'react';
import type { ThemeMode } from './types';

function detectDocumentThemeMode(): ThemeMode {
  if (typeof document === 'undefined') return 'light';
  const root = document.documentElement;
  if (
    root.classList.contains('dark') ||
    root.getAttribute('data-theme') === 'dark'
  ) {
    return 'dark';
  }
  return 'light';
}

/**
 * Synchronizes map chrome and 2D/2.5D architectural renderers live with UAI's
 * global Light (Moonlit Cream) / Dark (Black Jade) theme on `document.documentElement`.
 */
export function useUaiThemeMode(overrideThemeMode?: ThemeMode): ThemeMode {
  const [detectedMode, setDetectedMode] = useState<ThemeMode>(() =>
    detectDocumentThemeMode(),
  );

  useEffect(() => {
    if (overrideThemeMode || typeof document === 'undefined') return;

    const root = document.documentElement;
    const sync = () => {
      setDetectedMode(detectDocumentThemeMode());
    };
    sync();

    if (typeof MutationObserver === 'undefined') return;
    const observer = new MutationObserver(sync);
    observer.observe(root, {
      attributes: true,
      attributeFilter: ['class', 'data-theme'],
    });

    return () => observer.disconnect();
  }, [overrideThemeMode]);

  return overrideThemeMode ?? detectedMode;
}
