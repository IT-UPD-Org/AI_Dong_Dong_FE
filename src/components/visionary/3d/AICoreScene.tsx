import { memo, useCallback } from "react";
import * as THREE from "three";
import {
  WireframeModel,
  type SceneBuildContext,
  type SceneUpdateState,
} from "./WireframeModel";

interface SceneProps {
  className?: string;
  surfaceTone?: "dark" | "auto";
  caption?: string;
}

const CAMERA_POS: [number, number, number] = [0, 0.25, 5.1];

/** Deduplicates vertex positions so vertex points render cleanly without double-draw. */
function extractUniqueVertices(geometry: THREE.BufferGeometry): Float32Array {
  const pos = geometry.attributes.position;
  const seen = new Set<string>();
  const coords: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`;
    if (!seen.has(key)) {
      seen.add(key);
      coords.push(x, y, z);
    }
  }
  return new Float32Array(coords);
}

export const AICoreScene = memo(function AICoreScene({
  className = "",
  surfaceTone = "dark",
  caption = "MODEL 01 · AI CORE",
}: SceneProps) {
  const buildScene = useCallback((ctx: SceneBuildContext) => {
    const { scene, palette, isMobile, dotTexture } = ctx;
    const root = new THREE.Group();
    scene.add(root);

    // Outer geodesic polyhedron wireframe + crisp vertex nodes
    const outerGroup = new THREE.Group();
    const outerBase = new THREE.IcosahedronGeometry(1.55, 1);
    const outerWire = new THREE.WireframeGeometry(outerBase);
    const outerLines = new THREE.LineSegments(
      outerWire,
      new THREE.LineBasicMaterial({
        color: palette.primary,
        transparent: true,
        opacity: 0.72,
      }),
    );
    outerGroup.add(outerLines);

    const outerVerts = extractUniqueVertices(outerBase);
    const outerPointsGeo = new THREE.BufferGeometry();
    outerPointsGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(outerVerts, 3),
    );
    const outerPoints = new THREE.Points(
      outerPointsGeo,
      new THREE.PointsMaterial({
        color: palette.primary,
        size: isMobile ? 0.11 : 0.13,
        map: dotTexture,
        transparent: true,
        alphaTest: 0.2,
        depthWrite: false,
      }),
    );
    outerGroup.add(outerPoints);
    outerBase.dispose();
    root.add(outerGroup);

    // Inner nested polyhedron (counter-rotating, muted monochrome depth)
    const innerGroup = new THREE.Group();
    const innerBase = new THREE.IcosahedronGeometry(0.95, 1);
    const innerWire = new THREE.WireframeGeometry(innerBase);
    const innerLines = new THREE.LineSegments(
      innerWire,
      new THREE.LineBasicMaterial({
        color: palette.secondary,
        transparent: true,
        opacity: 0.42,
      }),
    );
    innerGroup.add(innerLines);

    const innerVerts = extractUniqueVertices(innerBase);
    const innerPointsGeo = new THREE.BufferGeometry();
    innerPointsGeo.setAttribute(
      "position",
      new THREE.BufferAttribute(innerVerts, 3),
    );
    const innerPoints = new THREE.Points(
      innerPointsGeo,
      new THREE.PointsMaterial({
        color: palette.secondary,
        size: isMobile ? 0.08 : 0.095,
        map: dotTexture,
        transparent: true,
        alphaTest: 0.2,
        depthWrite: false,
      }),
    );
    innerGroup.add(innerPoints);
    innerBase.dispose();
    root.add(innerGroup);

    // Surrounding thin orbital structures with orbiting micro-nodes
    const orbitConfigs = [
      { radius: 2.02, tiltX: Math.PI * 0.36, tiltZ: Math.PI * 0.12, speed: 0.42 },
      { radius: 2.24, tiltX: -Math.PI * 0.28, tiltZ: -Math.PI * 0.22, speed: -0.31 },
    ];

    const orbitNodes: Array<{
      pivot: THREE.Group;
      speed: number;
      radius: number;
      node: THREE.Points;
    }> = [];

    orbitConfigs.forEach((cfg) => {
      const pivot = new THREE.Group();
      pivot.rotation.set(cfg.tiltX, 0, cfg.tiltZ);

      const segs = isMobile ? 48 : 72;
      const ringPositions = new Float32Array((segs + 1) * 3);
      for (let i = 0; i <= segs; i++) {
        const theta = (i / segs) * Math.PI * 2;
        ringPositions[i * 3] = Math.cos(theta) * cfg.radius;
        ringPositions[i * 3 + 1] = 0;
        ringPositions[i * 3 + 2] = Math.sin(theta) * cfg.radius;
      }
      const ringGeo = new THREE.BufferGeometry();
      ringGeo.setAttribute("position", new THREE.BufferAttribute(ringPositions, 3));
      const ringLine = new THREE.Line(
        ringGeo,
        new THREE.LineBasicMaterial({
          color: palette.muted,
          transparent: true,
          opacity: 0.45,
        }),
      );
      pivot.add(ringLine);

      const nodeGeo = new THREE.BufferGeometry();
      nodeGeo.setAttribute(
        "position",
        new THREE.BufferAttribute(new Float32Array([cfg.radius, 0, 0]), 3),
      );
      const node = new THREE.Points(
        nodeGeo,
        new THREE.PointsMaterial({
          color: palette.primary,
          size: 0.12,
          map: dotTexture,
          transparent: true,
          alphaTest: 0.2,
          depthWrite: false,
        }),
      );
      pivot.add(node);
      root.add(pivot);
      orbitNodes.push({ pivot, speed: cfg.speed, radius: cfg.radius, node });
    });

    return ({ elapsed, pointerX, pointerY }: SceneUpdateState) => {
      // Smooth continuous rotation & gentle vertical float
      root.position.y = Math.sin(elapsed * 0.65) * 0.08;
      root.rotation.x = pointerY * 0.16;
      root.rotation.z = -pointerX * 0.1;

      outerGroup.rotation.y = elapsed * 0.18 + pointerX * 0.25;
      outerGroup.rotation.x = elapsed * 0.07;

      innerGroup.rotation.y = -elapsed * 0.26;
      innerGroup.rotation.z = elapsed * 0.11;

      for (let i = 0; i < orbitNodes.length; i++) {
        const item = orbitNodes[i];
        const angle = elapsed * item.speed;
        const attr = item.node.geometry.attributes.position as THREE.BufferAttribute;
        attr.setXYZ(0, Math.cos(angle) * item.radius, 0, Math.sin(angle) * item.radius);
        attr.needsUpdate = true;
      }
    };
  }, []);

  return (
    <WireframeModel
      buildScene={buildScene}
      label="Model 01: AI Core 3D wireframe"
      caption={caption}
      surfaceTone={surfaceTone}
      cameraPosition={CAMERA_POS}
      className={className}
    />
  );
});
