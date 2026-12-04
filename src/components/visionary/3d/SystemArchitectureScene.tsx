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
}: SceneProps) {
  const buildScene = useCallback((ctx: SceneBuildContext) => {
    const { scene, palette, isMobile, dotTexture } = ctx;
    const root = new THREE.Group();
    root.position.y = -0.15;
    scene.add(root);

    const blockMeshes: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];

    // Modular wireframe architectural blocks + inner nested layer frame
    BLOCKS.forEach((b, idx) => {
      const group = new THREE.Group();
      const w = b.isCore ? 0.68 : 0.54;
      const box = new THREE.BoxGeometry(w, b.h, w);
      const edges = new THREE.EdgesGeometry(box);
      const wire = new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({
          color: b.isCore ? palette.primary : palette.secondary,
          transparent: true,
          opacity: b.isCore ? 0.92 : 0.6,
        }),
      );
      group.add(wire);
      box.dispose();

      // Inner structural core frame for layered depth
      const innerBox = new THREE.BoxGeometry(w * 0.62, b.h * 0.62, w * 0.62);
      const innerEdges = new THREE.EdgesGeometry(innerBox);
      group.add(
        new THREE.LineSegments(
          innerEdges,
          new THREE.LineBasicMaterial({
            color: palette.muted,
            transparent: true,
            opacity: 0.35,
          }),
        ),
      );
      innerBox.dispose();

      const baseY = b.h / 2 - 0.45;
      group.position.set(b.x, baseY, b.z);
      root.add(group);
      blockMeshes.push({ group, baseY, phase: idx * 0.7 });
    });

    // Orthogonal architectural pathways connecting blocks
    const pathVerts: number[] = [];
    const pathY = -0.1;
    PATHWAYS.forEach(([fromIdx, toIdx]) => {
      const a = BLOCKS[fromIdx];
      const b = BLOCKS[toIdx];
      pathVerts.push(a.x, pathY, a.z, b.x, pathY, b.z);
    });
    const pathGeo = new THREE.BufferGeometry();
    pathGeo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(pathVerts, 3),
    );
    root.add(
      new THREE.LineSegments(
        pathGeo,
        new THREE.LineBasicMaterial({
          color: palette.primary,
          transparent: true,
          opacity: 0.48,
        }),
      ),
    );

    // Subtle ground reference grid
    const gridHelperGeo = new THREE.BufferGeometry();
    const gVerts: number[] = [];
    const extent = 2.1;
    const step = 0.7;
    for (let v = -extent; v <= extent + 0.01; v += step) {
      gVerts.push(-extent, -0.45, v, extent, -0.45, v);
      gVerts.push(v, -0.45, -extent, v, -0.45, extent);
    }
    gridHelperGeo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(gVerts, 3),
    );
    root.add(
      new THREE.LineSegments(
        gridHelperGeo,
        new THREE.LineBasicMaterial({
          color: palette.muted,
          transparent: true,
          opacity: 0.18,
        }),
      ),
    );

    // Continuously flowing monochrome signal nodes along pathways
    const pulseCount = isMobile ? PATHWAYS.length : PATHWAYS.length * 2;
    const pulsePos = new Float32Array(pulseCount * 3);
    const pulseGeo = new THREE.BufferGeometry();
    pulseGeo.setAttribute("position", new THREE.BufferAttribute(pulsePos, 3));
    const pulses = new THREE.Points(
      pulseGeo,
      new THREE.PointsMaterial({
        color: palette.primary,
        size: 0.11,
        map: dotTexture,
        transparent: true,
        alphaTest: 0.2,
        depthWrite: false,
      }),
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

      // Smooth infinite loop flow along orthogonal links
      const attr = pulses.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pulseCount; i++) {
        const [fromIdx, toIdx] = PATHWAYS[i % PATHWAYS.length];
        const a = BLOCKS[fromIdx];
        const b = BLOCKS[toIdx];
        const t = (elapsed * 0.42 + i * 0.19) % 1;
        const x = a.x + (b.x - a.x) * t;
        const z = a.z + (b.z - a.z) * t;
        attr.setXYZ(i, x, pathY, z);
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
