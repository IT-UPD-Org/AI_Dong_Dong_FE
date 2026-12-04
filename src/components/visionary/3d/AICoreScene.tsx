import { memo, useCallback } from "react";
import type * as THREE from "three";
import {
  WireframeModel,
  type SceneBuildContext,
  type SceneUpdateState,
  type WireframeSceneProps,
} from "./WireframeModel";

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
}: WireframeSceneProps) {
  const buildScene = useCallback((ctx: SceneBuildContext) => {
    const { THREE, scene, palette, isMobile, lineMat, dotMat, posGeo } = ctx;
    const root = new THREE.Group();
    scene.add(root);

    const buildPolyhedronLayer = (
      radius: number,
      color: number,
      opacity: number,
      dotSize: number,
    ) => {
      const group = new THREE.Group();
      const base = new THREE.IcosahedronGeometry(radius, 1);
      group.add(
        new THREE.LineSegments(
          new THREE.WireframeGeometry(base),
          lineMat(color, opacity),
        ),
      );
      group.add(
        new THREE.Points(
          posGeo(extractUniqueVertices(base)),
          dotMat(color, dotSize),
        ),
      );
      base.dispose();
      root.add(group);
      return group;
    };

    const outerGroup = buildPolyhedronLayer(
      1.55,
      palette.primary,
      0.72,
      isMobile ? 0.11 : 0.13,
    );
    const innerGroup = buildPolyhedronLayer(
      0.95,
      palette.secondary,
      0.42,
      isMobile ? 0.08 : 0.095,
    );

    const orbitConfigs = [
      { radius: 2.02, tiltX: Math.PI * 0.36, tiltZ: Math.PI * 0.12, speed: 0.42 },
      { radius: 2.24, tiltX: -Math.PI * 0.28, tiltZ: -Math.PI * 0.22, speed: -0.31 },
    ];

    const ringMat = lineMat(palette.muted, 0.45);
    const orbitDotMat = dotMat(palette.primary, 0.12);
    const orbitNodes: Array<{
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
      pivot.add(new THREE.Line(posGeo(ringPositions), ringMat));

      const node = new THREE.Points(
        posGeo(new Float32Array([cfg.radius, 0, 0])),
        orbitDotMat,
      );
      pivot.add(node);
      root.add(pivot);
      orbitNodes.push({ speed: cfg.speed, radius: cfg.radius, node });
    });

    return ({ elapsed, pointerX, pointerY }: SceneUpdateState) => {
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
