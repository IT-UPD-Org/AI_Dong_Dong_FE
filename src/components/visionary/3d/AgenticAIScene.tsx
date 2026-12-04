import { memo, useCallback } from "react";
import type * as THREE from "three";
import {
  WireframeModel,
  type SceneBuildContext,
  type SceneUpdateState,
  type WireframeSceneProps,
} from "./WireframeModel";

const CAMERA_POS: [number, number, number] = [0, 0.35, 5.2];

interface OrbitDef {
  rx: number;
  ry: number;
  tiltX: number;
  tiltY: number;
  tiltZ: number;
  speed: number;
  phase: number;
}

const ORBITS: OrbitDef[] = [
  { rx: 2.05, ry: 1.05, tiltX: 0.45, tiltY: 0.2, tiltZ: 0.35, speed: 0.55, phase: 0 },
  { rx: 2.15, ry: 0.98, tiltX: -0.52, tiltY: 0.6, tiltZ: -0.42, speed: -0.44, phase: 1.7 },
  { rx: 1.95, ry: 1.15, tiltX: 0.85, tiltY: -0.4, tiltZ: 0.65, speed: 0.38, phase: 3.1 },
  { rx: 2.25, ry: 0.9, tiltX: -0.25, tiltY: -0.8, tiltZ: 1.1, speed: -0.48, phase: 4.6 },
];

export const AgenticAIScene = memo(function AgenticAIScene({
  className = "",
  surfaceTone = "auto",
  caption = "MODEL 05 · AGENTIC AI",
}: WireframeSceneProps) {
  const buildScene = useCallback((ctx: SceneBuildContext) => {
    const { THREE, scene, palette, isMobile, lineMat, dotMat, posGeo } = ctx;
    const root = new THREE.Group();
    scene.add(root);

    const coreGroup = new THREE.Group();
    const latRings = isMobile ? 6 : 8;
    const coreRadius = 1.05;
    const coreDotPositions: number[] = [];
    const equatorMat = lineMat(palette.secondary, 0.65);
    const latRingMat = lineMat(palette.secondary, 0.34);

    for (let r = 1; r < latRings; r++) {
      const phi = (r / latRings) * Math.PI;
      const y = Math.cos(phi) * coreRadius;
      const ringR = Math.sin(phi) * coreRadius;
      const count = Math.max(8, Math.round(ringR * (isMobile ? 16 : 24)));
      const ringVerts = new Float32Array((count + 1) * 3);

      for (let i = 0; i <= count; i++) {
        const theta = (i / count) * Math.PI * 2;
        const x = Math.cos(theta) * ringR;
        const z = Math.sin(theta) * ringR;
        ringVerts[i * 3] = x;
        ringVerts[i * 3 + 1] = y;
        ringVerts[i * 3 + 2] = z;
        if (i < count) coreDotPositions.push(x, y, z);
      }

      coreGroup.add(
        new THREE.Line(
          posGeo(ringVerts),
          r === Math.floor(latRings / 2) ? equatorMat : latRingMat,
        ),
      );
    }

    coreGroup.add(
      new THREE.Points(posGeo(coreDotPositions), dotMat(palette.primary, 0.06, 0.85)),
    );
    coreGroup.add(
      new THREE.Points(posGeo([0, 0, 0]), dotMat(palette.primary, 0.16)),
    );
    root.add(coreGroup);

    // Shared geometry & materials across orbiting agent nodes
    const orbitDotsMat = dotMat(palette.secondary, 0.055, 0.6);
    const agentNodeMat = lineMat(palette.primary, 0.92);
    const rayLinkMat = lineMat(palette.muted, 0.38);
    const oct = new THREE.OctahedronGeometry(0.16, 0);
    const octWire = new THREE.WireframeGeometry(oct);
    oct.dispose();

    const orbitingNodes: Array<{
      orbit: OrbitDef;
      node: THREE.LineSegments;
      linkLine: THREE.Line;
    }> = [];

    ORBITS.forEach((orbit) => {
      const pivot = new THREE.Group();
      pivot.rotation.set(orbit.tiltX, orbit.tiltY, orbit.tiltZ);

      const segs = isMobile ? 48 : 72;
      const orbitDots = new Float32Array(segs * 3);
      for (let i = 0; i < segs; i++) {
        const theta = (i / segs) * Math.PI * 2;
        orbitDots[i * 3] = Math.cos(theta) * orbit.rx;
        orbitDots[i * 3 + 1] = 0;
        orbitDots[i * 3 + 2] = Math.sin(theta) * orbit.ry;
      }
      pivot.add(new THREE.Points(posGeo(orbitDots), orbitDotsMat));

      const node = new THREE.LineSegments(octWire, agentNodeMat);
      pivot.add(node);

      const linkLine = new THREE.Line(
        posGeo(new Float32Array([0, 0, 0, orbit.rx, 0, 0])),
        rayLinkMat,
      );
      pivot.add(linkLine);

      root.add(pivot);
      orbitingNodes.push({ orbit, node, linkLine });
    });

    return ({ elapsed, pointerX, pointerY }: SceneUpdateState) => {
      root.position.y = Math.sin(elapsed * 0.6) * 0.07;
      root.rotation.x = pointerY * 0.16;
      root.rotation.y = pointerX * 0.22;

      coreGroup.rotation.y = elapsed * 0.2;
      coreGroup.rotation.z = elapsed * 0.08;

      for (let i = 0; i < orbitingNodes.length; i++) {
        const item = orbitingNodes[i];
        const angle = elapsed * item.orbit.speed + item.orbit.phase;
        const x = Math.cos(angle) * item.orbit.rx;
        const z = Math.sin(angle) * item.orbit.ry;
        item.node.position.set(x, 0, z);
        item.node.rotation.y = elapsed * 0.9;
        item.node.rotation.x = elapsed * 0.5;

        const attr = item.linkLine.geometry.attributes
          .position as THREE.BufferAttribute;
        attr.setXYZ(1, x, 0, z);
        attr.needsUpdate = true;
      }
    };
  }, []);

  return (
    <WireframeModel
      buildScene={buildScene}
      label="Model 05: Agentic AI 3D wireframe"
      caption={caption}
      surfaceTone={surfaceTone}
      cameraPosition={CAMERA_POS}
      className={className}
    />
  );
});
