import { memo, useCallback } from "react";
import type * as THREE from "three";
import {
  WireframeModel,
  type SceneBuildContext,
  type SceneUpdateState,
  type WireframeSceneProps,
} from "./WireframeModel";

const CAMERA_POS: [number, number, number] = [3.2, 2.5, 4.1];

/** Deterministic pseudo-random helper so vector clusters are reproducible. */
function seeded(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export const VectorSpaceScene = memo(function VectorSpaceScene({
  className = "",
  surfaceTone = "auto",
  caption = "MODEL 03 · VECTOR SPACE",
}: WireframeSceneProps) {
  const buildScene = useCallback((ctx: SceneBuildContext) => {
    const { THREE, scene, palette, isMobile, lineMat, dotMat, posGeo } = ctx;
    const root = new THREE.Group();
    scene.add(root);

    // 3D orthogonal coordinate lattice cube
    const divisions = isMobile ? 4 : 6;
    const size = 2.4;
    const half = size / 2;
    const step = size / divisions;
    const gridVerts: number[] = [];

    for (let i = 0; i <= divisions; i++) {
      const a = -half + i * step;
      for (let j = 0; j <= divisions; j++) {
        const b = -half + j * step;
        gridVerts.push(-half, a, b, half, a, b);
        gridVerts.push(a, -half, b, a, half, b);
        gridVerts.push(a, b, -half, a, b, half);
      }
    }

    root.add(
      new THREE.LineSegments(
        posGeo(gridVerts),
        lineMat(palette.muted, palette.isDark ? 0.22 : 0.2),
      ),
    );

    // Highlighted primary coordinate axes through the center
    root.add(
      new THREE.LineSegments(
        posGeo([
          -half, 0, 0, half, 0, 0,
          0, -half, 0, 0, half, 0,
          0, 0, -half, 0, 0, half,
        ]),
        lineMat(palette.primary, 0.65),
      ),
    );

    const clusterCenters: Array<[number, number, number]> = [
      [-0.55, 0.48, 0.42],
      [0.62, -0.38, 0.35],
      [0.12, 0.32, -0.62],
    ];

    const perCluster = isMobile ? 7 : 11;
    const clusterPoints: Array<{ x: number; y: number; z: number; phase: number }> = [];
    const clusterLineVerts: number[] = [];

    clusterCenters.forEach(([cx, cy, cz], cIdx) => {
      const startIdx = clusterPoints.length;
      for (let p = 0; p < perCluster; p++) {
        const s = cIdx * 31 + p * 7 + 1;
        clusterPoints.push({
          x: cx + (seeded(s) - 0.5) * 0.72,
          y: cy + (seeded(s + 1) - 0.5) * 0.72,
          z: cz + (seeded(s + 2) - 0.5) * 0.72,
          phase: s * 0.3,
        });
      }
      for (let i = startIdx; i < clusterPoints.length; i++) {
        for (let j = i + 1; j < clusterPoints.length; j++) {
          const a = clusterPoints[i];
          const b = clusterPoints[j];
          const distSq =
            (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
          if (distSq < 0.24) {
            clusterLineVerts.push(a.x, a.y, a.z, b.x, b.y, b.z);
          }
        }
      }
    });

    root.add(
      new THREE.LineSegments(
        posGeo(clusterLineVerts),
        lineMat(palette.primary, 0.55),
      ),
    );

    const pointPositions = new Float32Array(clusterPoints.length * 3);
    clusterPoints.forEach((pt, idx) => {
      pointPositions[idx * 3] = pt.x;
      pointPositions[idx * 3 + 1] = pt.y;
      pointPositions[idx * 3 + 2] = pt.z;
    });
    const pointsMesh = new THREE.Points(
      posGeo(pointPositions),
      dotMat(palette.primary, 0.1, 0.92),
    );
    root.add(pointsMesh);

    return ({ elapsed, pointerX, pointerY }: SceneUpdateState) => {
      root.rotation.y = elapsed * 0.12 + pointerX * 0.22;
      root.rotation.x = Math.sin(elapsed * 0.25) * 0.12 + pointerY * 0.14;
      root.position.y = Math.cos(elapsed * 0.55) * 0.06;

      const attr = pointsMesh.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < clusterPoints.length; i++) {
        const pt = clusterPoints[i];
        const drift = Math.sin(elapsed * 0.9 + pt.phase) * 0.035;
        attr.setXYZ(i, pt.x + drift, pt.y + drift * 0.6, pt.z - drift * 0.5);
      }
      attr.needsUpdate = true;
    };
  }, []);

  return (
    <WireframeModel
      buildScene={buildScene}
      label="Model 03: Vector Space 3D wireframe"
      caption={caption}
      surfaceTone={surfaceTone}
      cameraPosition={CAMERA_POS}
      className={className}
    />
  );
});
