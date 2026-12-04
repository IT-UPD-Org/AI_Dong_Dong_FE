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
}: SceneProps) {
  const buildScene = useCallback((ctx: SceneBuildContext) => {
    const { scene, palette, isMobile, dotTexture } = ctx;
    const root = new THREE.Group();
    scene.add(root);

    // Central spherical core composed of concentric dotted rings
    const coreGroup = new THREE.Group();
    const latRings = isMobile ? 6 : 8;
    const coreRadius = 1.05;
    const coreDotPositions: number[] = [];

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
        if (i < count) {
          coreDotPositions.push(x, y, z);
        }
      }

      const ringGeo = new THREE.BufferGeometry();
      ringGeo.setAttribute("position", new THREE.BufferAttribute(ringVerts, 3));
      coreGroup.add(
        new THREE.Line(
          ringGeo,
          new THREE.LineBasicMaterial({
            color: palette.secondary,
            transparent: true,
            opacity: r === Math.floor(latRings / 2) ? 0.65 : 0.34,
          }),
        ),
      );
    }

    const coreDotsGeo = new THREE.BufferGeometry();
    coreDotsGeo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(coreDotPositions, 3),
    );
    coreGroup.add(
      new THREE.Points(
        coreDotsGeo,
        new THREE.PointsMaterial({
          color: palette.primary,
          size: 0.06,
          map: dotTexture,
          transparent: true,
          opacity: 0.85,
          alphaTest: 0.2,
          depthWrite: false,
        }),
      ),
    );

    // Central origin nucleus
    const centerGeo = new THREE.BufferGeometry();
    centerGeo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute([0, 0, 0], 3),
    );
    coreGroup.add(
      new THREE.Points(
        centerGeo,
        new THREE.PointsMaterial({
          color: palette.primary,
          size: 0.16,
          map: dotTexture,
          transparent: true,
          alphaTest: 0.2,
          depthWrite: false,
        }),
      ),
    );
    root.add(coreGroup);

    // Independent orbiting agent nodes + dotted elliptical trajectories + core links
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
      const orbitGeo = new THREE.BufferGeometry();
      orbitGeo.setAttribute("position", new THREE.BufferAttribute(orbitDots, 3));
      pivot.add(
        new THREE.Points(
          orbitGeo,
          new THREE.PointsMaterial({
            color: palette.secondary,
            size: 0.055,
            map: dotTexture,
            transparent: true,
            opacity: 0.6,
            alphaTest: 0.2,
            depthWrite: false,
          }),
        ),
      );

      // Independent geometric agent node (wireframe octahedron)
      const oct = new THREE.OctahedronGeometry(0.16, 0);
      const octWire = new THREE.WireframeGeometry(oct);
      const node = new THREE.LineSegments(
        octWire,
        new THREE.LineBasicMaterial({
          color: palette.primary,
          transparent: true,
          opacity: 0.92,
        }),
      );
      oct.dispose();
      pivot.add(node);

      // Directed ray connecting central planning core to the orbiting agent node
      const linkGeo = new THREE.BufferGeometry();
      linkGeo.setAttribute(
        "position",
        new THREE.BufferAttribute(new Float32Array([0, 0, 0, orbit.rx, 0, 0]), 3),
      );
      const linkLine = new THREE.Line(
        linkGeo,
        new THREE.LineBasicMaterial({
          color: palette.muted,
          transparent: true,
          opacity: 0.38,
        }),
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
