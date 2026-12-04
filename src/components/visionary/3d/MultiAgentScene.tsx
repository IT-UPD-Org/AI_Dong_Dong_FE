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

const CAMERA_POS: [number, number, number] = [3.6, 2.6, 4.4];

interface AgentClusterSpec {
  pos: [number, number, number];
  size: number;
  isHub?: boolean;
}

const CLUSTERS: AgentClusterSpec[] = [
  { pos: [0, 0, 0], size: 0.95, isHub: true },
  { pos: [1.15, 0.72, 0.45], size: 0.68 },
  { pos: [-1.18, 0.62, -0.35], size: 0.68 },
  { pos: [0.85, -0.88, -0.68], size: 0.64 },
  { pos: [-0.95, -0.78, 0.72], size: 0.64 },
  { pos: [0.15, 1.25, -0.75], size: 0.56 },
  { pos: [-0.2, -1.18, -0.42], size: 0.56 },
  { pos: [1.35, -0.12, 0.92], size: 0.52 },
  { pos: [-1.35, 0.05, 0.88], size: 0.52 },
];

const AGENT_LINKS: Array<[number, number]> = [
  [0, 1],
  [0, 2],
  [0, 3],
  [0, 4],
  [0, 5],
  [0, 6],
  [0, 7],
  [0, 8],
  [1, 5],
  [1, 7],
  [2, 5],
  [2, 8],
  [3, 6],
  [3, 7],
  [4, 6],
  [4, 8],
  [1, 3],
  [2, 4],
];

export const MultiAgentScene = memo(function MultiAgentScene({
  className = "",
  surfaceTone = "dark",
  caption = "MODEL 06 · MULTI-AGENT ECOSYSTEM",
}: SceneProps) {
  const buildScene = useCallback((ctx: SceneBuildContext) => {
    const { scene, palette, isMobile, dotTexture } = ctx;
    const root = new THREE.Group();
    scene.add(root);

    const vertexPositions: number[] = [];
    const hubGroup = new THREE.Group();
    const satelliteMeshes: Array<{
      group: THREE.Group;
      basePos: [number, number, number];
      phase: number;
    }> = [];

    CLUSTERS.forEach((cluster, idx) => {
      const group = new THREE.Group();
      const box = new THREE.BoxGeometry(cluster.size, cluster.size, cluster.size);
      const edges = new THREE.EdgesGeometry(box);

      const line = new THREE.LineSegments(
        edges,
        new THREE.LineBasicMaterial({
          color: cluster.isHub ? palette.primary : palette.secondary,
          transparent: true,
          opacity: cluster.isHub ? 0.88 : 0.48,
        }),
      );
      group.add(line);

      // Collect corner vertices for bright monochrome corner nodes
      const half = cluster.size / 2;
      const [cx, cy, cz] = cluster.pos;
      if (!isMobile || cluster.isHub || idx < 6) {
        for (const sx of [-1, 1]) {
          for (const sy of [-1, 1]) {
            for (const sz of [-1, 1]) {
              vertexPositions.push(cx + sx * half, cy + sy * half, cz + sz * half);
            }
          }
        }
      }

      if (cluster.isHub) {
        // Central orchestration octahedron inside hub cube
        const innerOct = new THREE.OctahedronGeometry(cluster.size * 0.42, 0);
        const innerWire = new THREE.WireframeGeometry(innerOct);
        hubGroup.add(
          new THREE.LineSegments(
            innerWire,
            new THREE.LineBasicMaterial({
              color: palette.primary,
              transparent: true,
              opacity: 0.78,
            }),
          ),
        );
        innerOct.dispose();
        group.add(hubGroup);
        root.add(group);
      } else {
        group.position.set(cx, cy, cz);
        root.add(group);
        satelliteMeshes.push({ group, basePos: cluster.pos, phase: idx * 0.85 });
      }

      box.dispose();
    });

    // Bright corner vertex nodes across the distributed lattice
    const cornerGeo = new THREE.BufferGeometry();
    cornerGeo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(vertexPositions, 3),
    );
    root.add(
      new THREE.Points(
        cornerGeo,
        new THREE.PointsMaterial({
          color: palette.primary,
          size: isMobile ? 0.075 : 0.09,
          map: dotTexture,
          transparent: true,
          opacity: 0.88,
          alphaTest: 0.2,
          depthWrite: false,
        }),
      ),
    );

    // Inter-agent network topology edges
    const linkVerts: number[] = [];
    AGENT_LINKS.forEach(([aIdx, bIdx]) => {
      const a = CLUSTERS[aIdx].pos;
      const b = CLUSTERS[bIdx].pos;
      linkVerts.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    });
    const linkGeo = new THREE.BufferGeometry();
    linkGeo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(linkVerts, 3),
    );
    root.add(
      new THREE.LineSegments(
        linkGeo,
        new THREE.LineBasicMaterial({
          color: palette.primary,
          transparent: true,
          opacity: 0.35,
        }),
      ),
    );

    // Traveling inter-agent coordination pulses
    const pulseCount = isMobile ? 10 : 18;
    const pulsePos = new Float32Array(pulseCount * 3);
    const pulseGeo = new THREE.BufferGeometry();
    pulseGeo.setAttribute("position", new THREE.BufferAttribute(pulsePos, 3));
    const pulses = new THREE.Points(
      pulseGeo,
      new THREE.PointsMaterial({
        color: palette.primary,
        size: 0.12,
        map: dotTexture,
        transparent: true,
        alphaTest: 0.2,
        depthWrite: false,
      }),
    );
    root.add(pulses);

    return ({ elapsed, pointerX, pointerY }: SceneUpdateState) => {
      root.rotation.y = -elapsed * 0.11 + pointerX * 0.24;
      root.rotation.x = Math.sin(elapsed * 0.22) * 0.1 + pointerY * 0.14;
      root.position.y = Math.sin(elapsed * 0.5) * 0.06;

      // Central orchestration core counter-rotates continuously
      hubGroup.rotation.y = elapsed * 0.45;
      hubGroup.rotation.x = elapsed * 0.28;

      for (let i = 0; i < satelliteMeshes.length; i++) {
        const sat = satelliteMeshes[i];
        sat.group.position.y =
          sat.basePos[1] + Math.sin(elapsed * 0.7 + sat.phase) * 0.04;
      }

      // Continuous inter-agent signal flow
      const attr = pulses.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pulseCount; i++) {
        const [aIdx, bIdx] = AGENT_LINKS[i % AGENT_LINKS.length];
        const a = CLUSTERS[aIdx].pos;
        const b = CLUSTERS[bIdx].pos;
        const t = (elapsed * 0.36 + i * 0.17) % 1;
        attr.setXYZ(
          i,
          a[0] + (b[0] - a[0]) * t,
          a[1] + (b[1] - a[1]) * t,
          a[2] + (b[2] - a[2]) * t,
        );
      }
      attr.needsUpdate = true;
    };
  }, []);

  return (
    <WireframeModel
      buildScene={buildScene}
      label="Model 06: Multi-Agent Ecosystem 3D wireframe"
      caption={caption}
      surfaceTone={surfaceTone}
      cameraPosition={CAMERA_POS}
      className={className}
    />
  );
});
