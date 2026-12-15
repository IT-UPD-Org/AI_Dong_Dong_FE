export interface WebGLSupportResult {
  readonly supported: boolean;
  readonly webglVersion?: 1 | 2;
  readonly reason?: string;
}

/**
 * Safely probes browser WebGL2/WebGL1 capability without throwing or leaking a GPU context.
 * Returns `{ supported: false, reason }` cleanly in headless/JSDOM or software-blocked environments.
 */
export function detectWebGLSupport(): WebGLSupportResult {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      supported: false,
      reason: 'Browser DOM environment is unavailable for WebGL rendering.',
    };
  }

  let canvas: HTMLCanvasElement;
  try {
    canvas = document.createElement('canvas');
    if (typeof canvas.getContext !== 'function') {
      return {
        supported: false,
        reason: 'Canvas 2D/WebGL context API is not implemented in this environment.',
      };
    }
  } catch (err: unknown) {
    return {
      supported: false,
      reason:
        err instanceof Error
          ? `Failed to create probe canvas: ${err.message}`
          : 'Failed to create WebGL probe canvas.',
    };
  }

  const contextAttributes: WebGLContextAttributes = {
    antialias: true,
    alpha: false,
    depth: true,
    stencil: false,
    failIfMajorPerformanceCaveat: false,
  };

  try {
    const gl2 = canvas.getContext('webgl2', contextAttributes) as WebGL2RenderingContext | null;
    if (gl2) {
      releaseProbeContext(gl2);
      return { supported: true, webglVersion: 2 };
    }

    const gl1 = (canvas.getContext('webgl', contextAttributes) ??
      canvas.getContext(
        'experimental-webgl',
        contextAttributes,
      )) as WebGLRenderingContext | null;
    if (gl1) {
      releaseProbeContext(gl1);
      return { supported: true, webglVersion: 1 };
    }

    return {
      supported: false,
      reason: 'WebGL context is unavailable on this browser or graphics driver.',
    };
  } catch (err: unknown) {
    return {
      supported: false,
      reason:
        err instanceof Error
          ? `WebGL initialization threw an error: ${err.message}`
          : 'WebGL initialization failed unexpectedly.',
    };
  }
}

function releaseProbeContext(
  gl: WebGLRenderingContext | WebGL2RenderingContext,
): void {
  try {
    if (typeof gl.getExtension === 'function') {
      const loseContextExt = gl.getExtension('WEBGL_lose_context');
      loseContextExt?.loseContext();
    }
  } catch {
    // Ignore extension cleanup errors in partial/mocked WebGL implementations.
  }
}
