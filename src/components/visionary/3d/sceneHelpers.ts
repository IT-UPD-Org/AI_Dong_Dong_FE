import type * as THREE from "three";
import type { ThreeModule } from "./sharedWebGLManager";

export interface FuturisticPalette {
  /** Studio visualization backdrop reference color */
  background: number;
  /** Primary accent/vertex color calibrated for contrast against backdrop */
  primary: number;
  /** Secondary structural line color */
  secondary: number;
  /** Muted grid line color */
  muted: number;
  /** Primary UAI green edge highlights */
  accent: number;
  /** Vivid UAI emerald active glow & animated trails */
  accentGlow: number;
  isDark: boolean;
}

export const LIGHT_FUTURISTIC_PALETTE: FuturisticPalette = {
  background: 0xeef3ea,
  primary: 0x008f5a,
  secondary: 0x4b5b50,
  muted: 0x87968a,
  accent: 0x008f5a,
  accentGlow: 0x00a86b,
  isDark: false,
};

export const DARK_FUTURISTIC_PALETTE: FuturisticPalette = {
  background: 0x070c09,
  primary: 0xf4faf6,
  secondary: 0x8ca292,
  muted: 0x3b4d42,
  accent: 0x00a86b,
  accentGlow: 0x34d399,
  isDark: true,
};

export const FUTURISTIC_PALETTE: FuturisticPalette = LIGHT_FUTURISTIC_PALETTE;

export function getFuturisticPalette(isDark: boolean): FuturisticPalette {
  return isDark ? DARK_FUTURISTIC_PALETTE : LIGHT_FUTURISTIC_PALETTE;
}

export interface InteractiveSubObjectMeta {
  id: string;
  name: string;
  nameVi: string;
  role: string;
  roleVi: string;
  metric?: string;
}

export interface InteractiveEntry {
  object: THREE.Object3D;
  meta: InteractiveSubObjectMeta;
  baseScale: THREE.Vector3;
  basePosition: THREE.Vector3;
  edgeMaterials: THREE.LineBasicMaterial[];
  solidMaterials: THREE.MeshStandardMaterial[];
  draggable?: boolean;
}

/**
 * Adaptive studio lighting calibrated for both Light & Dark settings:
 * - Light mode: bright white overhead key + neutral sage-gray lower hemisphere
 *   creates crisp sculptural shadows so white 3D silhouettes stand out sharply.
 * - Dark mode: crisp studio white key + vivid emerald rim & orbiting glow light
 *   gives bright white 3D geometry unmistakable contrast against dark space.
 */
export function attachFuturisticLighting(
  THREE: ThreeModule,
  scene: THREE.Scene,
  isDark = false,
): { accentLight: THREE.PointLight } {
  if (isDark) {
    const ambient = new THREE.AmbientLight(0xdff5ea, 0.52);
    scene.add(ambient);

    const hemi = new THREE.HemisphereLight(0xffffff, 0x10281d, 1.05);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.05);
    keyLight.position.set(4.5, 6.2, 5.5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xa7f3d0, 0.58);
    fillLight.position.set(-5, 2.2, 3.2);
    scene.add(fillLight);

    const greenRim = new THREE.DirectionalLight(0x00a86b, 1.95);
    greenRim.position.set(-4.5, -3, -3.5);
    scene.add(greenRim);

    const accentLight = new THREE.PointLight(0x34d399, 2.35, 14, 1.4);
    accentLight.position.set(2.4, 1.6, 2.8);
    scene.add(accentLight);

    return { accentLight };
  }

  const ambient = new THREE.AmbientLight(0xf7faf5, 0.68);
  scene.add(ambient);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x84968a, 1.15);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.72);
  keyLight.position.set(4.5, 6.5, 5.5);
  scene.add(keyLight);

  const shadowFill = new THREE.DirectionalLight(0xcbd6cc, 0.52);
  shadowFill.position.set(-5, 2, 3);
  scene.add(shadowFill);

  const greenRim = new THREE.DirectionalLight(0x008f5a, 1.5);
  greenRim.position.set(-4.5, -3, -3.5);
  scene.add(greenRim);

  const accentLight = new THREE.PointLight(0x00a86b, 1.85, 13, 1.5);
  accentLight.position.set(2.4, 1.6, 2.8);
  scene.add(accentLight);

  return { accentLight };
}

/**
 * Creates a crisp porcelain-WHITE 3D mesh with sculptural shading and UAI GREEN
 * edge outlines tuned automatically for either Light or Dark backdrops.
 */
export function createWhiteGreenObject(
  THREE: ThreeModule,
  geometry: THREE.BufferGeometry,
  options: {
    opacity?: number;
    edgeColor?: number;
    edgeOpacity?: number;
    edgeThreshold?: number;
    wireframeMode?: boolean;
    emissiveBoost?: number;
    isDark?: boolean;
  } = {},
): {
  group: THREE.Group;
  mesh: THREE.Mesh;
  edges: THREE.LineSegments;
  solidMat: THREE.MeshStandardMaterial;
  edgeMat: THREE.LineBasicMaterial;
} {
  const {
    opacity = 0.96,
    isDark = false,
    edgeColor = isDark ? DARK_FUTURISTIC_PALETTE.accentGlow : LIGHT_FUTURISTIC_PALETTE.accent,
    edgeOpacity = 0.92,
    edgeThreshold = 12,
    wireframeMode = false,
    emissiveBoost = 0.25,
  } = options;

  const group = new THREE.Group();

  const solidMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: isDark ? 0x0d3b27 : 0x008f5a,
    emissiveIntensity: isDark ? Math.min(0.32, emissiveBoost * 0.65) : 0.04,
    roughness: isDark ? 0.26 : 0.34,
    metalness: isDark ? 0.1 : 0.07,
    flatShading: true,
    transparent: opacity < 1,
    opacity,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  const mesh = new THREE.Mesh(geometry, solidMat);
  group.add(mesh);

  const edgeGeo = wireframeMode
    ? new THREE.WireframeGeometry(geometry)
    : new THREE.EdgesGeometry(geometry, edgeThreshold);

  const edgeMat = new THREE.LineBasicMaterial({
    color: edgeColor,
    transparent: true,
    opacity: edgeOpacity,
    blending: THREE.NormalBlending,
  });

  const edges = new THREE.LineSegments(edgeGeo, edgeMat);
  edges.scale.setScalar(1.006);
  group.add(edges);

  return { group, mesh, edges, solidMat, edgeMat };
}

/**
 * Subtle living ambient depth elements tuned for Light or Dark studio backdrops.
 */
export function createAmbientEnvironment(
  THREE: ThreeModule,
  scene: THREE.Scene,
  glowTexture: THREE.CanvasTexture,
  isMobile: boolean,
  isDark = false,
): (elapsed: number, pointerX: number, pointerY: number) => void {
  const envGroup = new THREE.Group();
  scene.add(envGroup);
  const palette = getFuturisticPalette(isDark);

  const count = isMobile ? 28 : 54;
  const positions = new Float32Array(count * 3);
  const meta: Array<{
    x: number;
    y: number;
    z: number;
    speed: number;
    amp: number;
    phase: number;
  }> = [];

  for (let i = 0; i < count; i++) {
    const theta = (i * 2.39996) % (Math.PI * 2);
    const radius = 2.55 + ((i * 37) % 100) / 42;
    const x = Math.cos(theta) * radius;
    const y = (((i * 53) % 100) / 100 - 0.5) * 3.6;
    const z = -1.2 - ((i * 29) % 100) / 38;
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    meta.push({
      x,
      y,
      z,
      speed: 0.3 + (i % 5) * 0.12,
      amp: 0.08 + (i % 3) * 0.04,
      phase: i * 0.65,
    });
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const pMat = new THREE.PointsMaterial({
    color: isDark ? palette.accentGlow : palette.accent,
    size: isMobile ? 0.095 : 0.115,
    map: glowTexture,
    transparent: true,
    opacity: isDark ? 0.78 : 0.65,
    depthWrite: false,
  });
  const particles = new THREE.Points(pGeo, pMat);
  envGroup.add(particles);

  const shardCount = isMobile ? 4 : 7;
  const shardGeo = new THREE.OctahedronGeometry(0.085, 0);
  const shardEdgeGeo = new THREE.EdgesGeometry(shardGeo);
  const shardMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: isDark ? 0x0f4c31 : 0x008f5a,
    emissiveIntensity: isDark ? 0.18 : 0.06,
    roughness: 0.32,
    metalness: 0.08,
    flatShading: true,
  });
  const shardEdgeMat = new THREE.LineBasicMaterial({
    color: isDark ? palette.accentGlow : palette.accent,
    transparent: true,
    opacity: isDark ? 0.88 : 0.78,
  });

  const shards: Array<{
    group: THREE.Group;
    baseX: number;
    baseY: number;
    baseZ: number;
    phase: number;
    speed: number;
  }> = [];

  for (let i = 0; i < shardCount; i++) {
    const angle = (i / shardCount) * Math.PI * 2 + 0.4;
    const dist = 2.45 + (i % 2) * 0.55;
    const baseX = Math.cos(angle) * dist;
    const baseY = ((i % 3) - 1) * 0.82;
    const baseZ = Math.sin(angle) * dist * 0.55 - 0.8;

    const g = new THREE.Group();
    g.add(new THREE.Mesh(shardGeo, shardMat));
    g.add(new THREE.LineSegments(shardEdgeGeo, shardEdgeMat));
    g.position.set(baseX, baseY, baseZ);
    envGroup.add(g);
    shards.push({
      group: g,
      baseX,
      baseY,
      baseZ,
      phase: i * 1.15,
      speed: 0.45 + (i % 3) * 0.18,
    });
  }

  return (elapsed: number, pointerX: number, pointerY: number) => {
    envGroup.rotation.y = elapsed * 0.035 + pointerX * 0.08;
    envGroup.rotation.x = pointerY * 0.05;

    const attr = particles.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < meta.length; i++) {
      const m = meta[i];
      attr.setXYZ(
        i,
        m.x + Math.cos(elapsed * m.speed + m.phase) * m.amp * 0.5,
        m.y + Math.sin(elapsed * m.speed + m.phase) * m.amp,
        m.z,
      );
    }
    attr.needsUpdate = true;

    for (let i = 0; i < shards.length; i++) {
      const s = shards[i];
      s.group.position.y = s.baseY + Math.sin(elapsed * s.speed + s.phase) * 0.14;
      s.group.rotation.x = elapsed * 0.5 + s.phase;
      s.group.rotation.y = elapsed * 0.7 + s.phase;
    }
  };
}

/**
 * Animated emerald light trail orbiting smoothly with crisp contrast on both Light & Dark backdrops.
 */
export function createOrbitLightTrail(
  THREE: ThreeModule,
  parent: THREE.Object3D,
  options: {
    rx: number;
    rz: number;
    trailPoints?: number;
    arcLength?: number;
    color?: number;
    speed: number;
    phase?: number;
    glowTexture: THREE.CanvasTexture;
    isDark?: boolean;
  },
): (elapsed: number) => void {
  const {
    rx,
    rz,
    trailPoints = 18,
    arcLength = 0.65,
    isDark = false,
    color = isDark ? DARK_FUTURISTIC_PALETTE.accentGlow : LIGHT_FUTURISTIC_PALETTE.accent,
    speed,
    phase = 0,
    glowTexture,
  } = options;

  const positions = new Float32Array(trailPoints * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));

  const trailMat = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity: isDark ? 0.92 : 0.85,
  });
  const trailLine = new THREE.Line(geo, trailMat);
  parent.add(trailLine);

  const headGeo = new THREE.BufferGeometry();
  headGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array([rx, 0, 0]), 3));
  const headMat = new THREE.PointsMaterial({
    color,
    size: 0.25,
    map: glowTexture,
    transparent: true,
    opacity: 0.98,
    depthWrite: false,
  });
  const headPoint = new THREE.Points(headGeo, headMat);
  parent.add(headPoint);

  return (elapsed: number) => {
    const headAngle = elapsed * speed + phase;
    const dir = speed >= 0 ? 1 : -1;
    const attr = trailLine.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < trailPoints; i++) {
      const frac = i / (trailPoints - 1);
      const a = headAngle - dir * frac * arcLength;
      attr.setXYZ(i, Math.cos(a) * rx, 0, Math.sin(a) * rz);
    }
    attr.needsUpdate = true;

    const headAttr = headPoint.geometry.attributes.position as THREE.BufferAttribute;
    headAttr.setXYZ(0, Math.cos(headAngle) * rx, 0, Math.sin(headAngle) * rz);
    headAttr.needsUpdate = true;
  };
}
