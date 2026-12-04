import { memo, useCallback } from "react";
import type * as THREE from "three";
import {
  WireframeModel,
  type SceneBuildContext,
  type SceneUpdateState,
  type WireframeSceneProps,
} from "./WireframeModel";

const CAMERA_POS: [number, number, number] = [3.6, 2.9, 3.8];

interface BlockSpec {
  x: number;
  z: number;
  h: number;
  isCore?: boolean;
}

const BLOCKS: BlockSpec[] = [
  { x: 0, z: 0, h: 1.05, isCore: true },
  { x: -1.15, z: 0, h: 0.72 },
  { x: 1.15, z: 0, h: 0.72 },
  { x: 0, z: -1.15, h: 0.78 },
  { x: 0, z: 1.15, h: 0.78 },
  { x: -1.15, z: -1.15, h: 0.58 },
  { x: 1.15, z: -1.15, h: 0.58 },
  { x: -1.15, z: 1.15, h: 0.58 },
  { x: 1.15, z: 1.15, h: 0.58 },
];

const PATHWAYS: Array<[number, number]> = [
  [0, 1],
  [0, 2],
  [0, 3],
  [0, 4],
  [1, 5],
  [1, 7],
  [2, 6],
  [2, 8],
  [3, 5],
  [3, 6],
  [4, 7],
  [4, 8],
];

export const SystemArchitectureScene = memo(function SystemArchitectureScene({
  className = "",
  surfaceTone = "auto",
  caption = "MODEL 04 · SYSTEM ARCHITECTURE",
}: WireframeSceneProps) {
  const buildScene = useCallback((ctx: SceneBuildContext) => {
    const { THREE, scene, palette, isMobile, lineMat, dotMat, posGeo } = ctx;
    const root = new THREE.Group();
    root.position.y = -0.15;
    scene.add(root);

    const coreMat = lineMat(palette.primary, 0.92);
    const blockMat = lineMat(palette.secondary, 0.6);
    const innerMat = lineMat(palette.muted, 0.35);
    const blockMeshes: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];

    BLOCKS.forEach((b, idx) => {
      const group = new THREE.Group();
      const w = b.isCore ? 0.68 : 0.54;
      const box = new THREE.BoxGeometry(w, b.h, w);
      group.add(
        new THREE.LineSegments(
          new THREE.EdgesGeometry(box),
          b.isCore ? coreMat : blockMat,
        ),
      );
      box.dispose();

      const innerBox = new THREE.BoxGeometry(w * 0.62, b.h * 0.62, w * 0.62);
      group.add(new THREE.LineSegments(new THREE.EdgesGeometry(innerBox), innerMat));
      innerBox.dispose();

      const baseY = b.h / 2 - 0.45;
      group.position.set(b.x, baseY, b.z);
      root.add(group);
      blockMeshes.push({ group, baseY, phase: idx * 0.7 });
    });

    const pathVerts: number[] = [];
    const pathY = -0.1;
    PATHWAYS.forEach(([fromIdx, toIdx]) => {
      const a = BLOCKS[fromIdx];
      const b = BLOCKS[toIdx];
      pathVerts.push(a.x, pathY, a.z, b.x, pathY, b.z);
    });
    root.add(new THREE.LineSegments(posGeo(pathVerts), lineMat(palette.primary, 0.48)));

    const gVerts: number[] = [];
    const extent = 2.1;
    const step = 0.7;
    for (let v = -extent; v <= extent + 0.01; v += step) {
      gVerts.push(-extent, -0.45, v, extent, -0.45, v);
      gVerts.push(v, -0.45, -extent, v, -0.45, extent);
    }
    root.add(new THREE.LineSegments(posGeo(gVerts), lineMat(palette.muted, 0.18)));

    const pulseCount = isMobile ? PATHWAYS.length : PATHWAYS.length * 2;
    const pulses = new THREE.Points(
      posGeo(new Float32Array(pulseCount * 3)),
      dotMat(palette.primary, 0.11),
    );
    root.add(pulses);

    return ({ elapsed, pointerX, pointerY }: SceneUpdateState) => {
      root.rotation.y = elapsed * 0.13 + pointerX * 0.24;
      root.rotation.x = pointerY * 0.1;

      for (let i = 0; i < blockMeshes.length; i++) {
        const bm = blockMeshes[i];
        bm.group.position.y =
          bm.baseY + Math.sin(elapsed * 0.8 + bm.phase) * 0.035;
      }

      const attr = pulses.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pulseCount; i++) {
        const [fromIdx, toIdx] = PATHWAYS[i % PATHWAYS.length];
        const a = BLOCKS[fromIdx];
        const b = BLOCKS[toIdx];
        const t = (elapsed * 0.42 + i * 0.19) % 1;
        attr.setXYZ(i, a.x + (b.x - a.x) * t, pathY, a.z + (b.z - a.z) * t);
      }
      attr.needsUpdate = true;
    };
  }, []);

  return (
    <WireframeModel
      buildScene={buildScene}
      label="Model 04: System Architecture 3D wireframe"
      caption={caption}
      surfaceTone={surfaceTone}
      cameraPosition={CAMERA_POS}
      className={className}
    />
  );
});
