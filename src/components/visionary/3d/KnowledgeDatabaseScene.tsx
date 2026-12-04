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

const CAMERA_POS: [number, number, number] = [0, 1.35, 5.4];

interface CylinderSpec {
  x: number;
  z: number;
  radius: number;
  height: number;
  phase: number;
}

const CYLINDERS: CylinderSpec[] = [
  { x: -0.15, z: -0.55, radius: 0.42, height: 2.35, phase: 0.0 },
  { x: -1.15, z: -0.25, radius: 0.4, height: 1.75, phase: 0.9 },
  { x: 0.85, z: -0.3, radius: 0.4, height: 1.75, phase: 1.8 },
  { x: 0.15, z: 0.5, radius: 0.42, height: 1.48, phase: 2.6 },
  { x: -0.82, z: 0.55, radius: 0.36, height: 1.25, phase: 3.4 },
  { x: 1.18, z: 0.55, radius: 0.36, height: 1.25, phase: 4.1 },
  { x: -1.7, z: 0.35, radius: 0.33, height: 0.92, phase: 4.9 },
  { x: 1.75, z: 0.2, radius: 0.33, height: 1.05, phase: 5.5 },
];

/** Builds a clean cylindrical wireframe with horizontal rings and vertical meridians. */
function buildWireframeCylinder(
  radius: number,
  height: number,
  radialSegs: number,
  ringCount: number,
): THREE.BufferGeometry {
  const points: number[] = [];
  const halfH = height / 2;

  // Horizontal rings
  for (let r = 0; r <= ringCount; r++) {
    const y = -halfH + (r / ringCount) * height;
    for (let s = 0; s < radialSegs; s++) {
      const a0 = (s / radialSegs) * Math.PI * 2;
      const a1 = ((s + 1) / radialSegs) * Math.PI * 2;
      points.push(
        Math.cos(a0) * radius,
        y,
        Math.sin(a0) * radius,
        Math.cos(a1) * radius,
        y,
        Math.sin(a1) * radius,
      );
    }
  }

  // Vertical connecting lines + top cap spokes
  for (let s = 0; s < radialSegs; s++) {
    const a = (s / radialSegs) * Math.PI * 2;
    const cx = Math.cos(a) * radius;
    const cz = Math.sin(a) * radius;
    points.push(cx, -halfH, cz, cx, halfH, cz);
    if (s % 2 === 0) {
      points.push(0, halfH, 0, cx, halfH, cz);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(points, 3));
  return geo;
}

export const KnowledgeDatabaseScene = memo(function KnowledgeDatabaseScene({
  className = "",
  surfaceTone = "auto",
  caption = "MODEL 02 · KNOWLEDGE DATABASE",
}: SceneProps) {
  const buildScene = useCallback((ctx: SceneBuildContext) => {
    const { scene, palette, isMobile, dotTexture } = ctx;
    const root = new THREE.Group();
    root.position.y = -0.15;
    scene.add(root);

    const radialSegs = isMobile ? 12 : 16;
    const cylinderEntries: Array<{
      mesh: THREE.LineSegments;
      baseY: number;
      phase: number;
    }> = [];

    CYLINDERS.forEach((spec, index) => {
      const rings = Math.max(4, Math.round(spec.height * (isMobile ? 4 : 6)));
      const geo = buildWireframeCylinder(spec.radius, spec.height, radialSegs, rings);
      const isForeground = index === 0 || index === 3;
      const mat = new THREE.LineBasicMaterial({
        color: isForeground ? palette.primary : palette.secondary,
        transparent: true,
        opacity: isForeground ? 0.8 : 0.52,
      });
      const lines = new THREE.LineSegments(geo, mat);
      const baseY = spec.height / 2 - 1.05;
      lines.position.set(spec.x, baseY, spec.z);
      root.add(lines);
      cylinderEntries.push({ mesh: lines, baseY, phase: spec.phase });
    });

    // Small data nodes distributed and gently circulating around the database rings
    const nodeCount = isMobile ? 22 : 36;
    const nodeMeta = Array.from({ length: nodeCount }, (_, i) => ({
      angle: (i / nodeCount) * Math.PI * 2,
      radius: 1.5 + (i % 4) * 0.28,
      yOffset: ((i % 7) - 3) * 0.28,
      speed: 0.14 + (i % 3) * 0.05,
    }));

    const nodePositions = new Float32Array(nodeCount * 3);
    const nodeGeo = new THREE.BufferGeometry();
    nodeGeo.setAttribute("position", new THREE.BufferAttribute(nodePositions, 3));
    const nodePoints = new THREE.Points(
      nodeGeo,
      new THREE.PointsMaterial({
        color: palette.primary,
        size: 0.085,
        map: dotTexture,
        transparent: true,
        opacity: 0.85,
        alphaTest: 0.2,
        depthWrite: false,
      }),
    );
    root.add(nodePoints);

    return ({ elapsed, pointerX, pointerY }: SceneUpdateState) => {
      root.rotation.y = -elapsed * 0.14 + pointerX * 0.25;
      root.rotation.x = 0.06 + pointerY * 0.1;

      // Subtle continuous breathing motion across database columns
      for (let i = 0; i < cylinderEntries.length; i++) {
        const entry = cylinderEntries[i];
        entry.mesh.position.y =
          entry.baseY + Math.sin(elapsed * 0.75 + entry.phase) * 0.045;
      }

      // Smooth orbital flow for data nodes
      const attr = nodePoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < nodeMeta.length; i++) {
        const m = nodeMeta[i];
        const a = m.angle + elapsed * m.speed;
        const y = m.yOffset + Math.sin(elapsed * 0.9 + i) * 0.08;
        attr.setXYZ(i, Math.cos(a) * m.radius, y, Math.sin(a) * m.radius);
      }
      attr.needsUpdate = true;
    };
  }, []);

  return (
    <WireframeModel
      buildScene={buildScene}
      label="Model 02: Knowledge Database 3D wireframe"
      caption={caption}
      surfaceTone={surfaceTone}
      cameraPosition={CAMERA_POS}
      className={className}
    />
  );
});
