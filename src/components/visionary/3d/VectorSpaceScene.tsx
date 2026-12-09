import { memo, useCallback } from "react";
import type * as THREE from "three";
import { createOrbitLightTrail } from "./sceneHelpers";
import type { ModelDetailContent } from "./Interactive3DModal";
import {
  WireframeModel,
  type SceneBuildContext,
  type SceneUpdateState,
  type WireframeSceneProps,
} from "./WireframeModel";

const CAMERA_POS: [number, number, number] = [3.2, 2.45, 4.15];

const VECTOR_SPACE_DETAIL: ModelDetailContent = {
  id: "vector-space",
  badge: "MODEL 03 · VECTOR SPACE",
  stageVersion: { vi: "V1.0 – V1.5 · Truy xuất ngữ nghĩa", en: "V1.0 – V1.5 · Semantic Retrieval" },
  title: {
    vi: "Không Gian Vector Ngữ Nghĩa",
    en: "Semantic Vector Embedding Space",
  },
  subtitle: {
    vi: "Tìm kiếm theo ý nghĩa thực thay vì khớp từ khóa cứng",
    en: "Meaning-first similarity search across multi-dimensional embeddings",
  },
  description: {
    vi: "Mỗi đoạn tài liệu, câu hỏi và khái niệm học thuật được biểu diễn dưới dạng vector trong không gian nhiều chiều. UAI định vị chính xác các cụm tri thức liên quan nhất trong tích tắc.",
    en: "Every syllabus paragraph, question, and academic concept is embedded into high-dimensional vector clusters so UAI surfaces the exact relevant context in milliseconds.",
  },
  capabilities: [
    "Dense Embeddings",
    "Cosine Similarity",
    "Hybrid Ranking",
    "Cross-Lingual VI/EN",
    "Fast Recall",
  ],
  architectureNotes: {
    vi: "Ba cụm đa diện trắng đại diện cho các miền tri thức (Học vụ, Nghiên cứu, Hành chính) liên kết qua các tia truy vấn màu xanh lục phát sáng.",
    en: "Three white geometric clusters represent academic, research, and administrative semantic neighborhoods connected by illuminated emerald query vectors.",
  },
};

function seeded(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export const VectorSpaceScene = memo(function VectorSpaceScene({
  className = "",
  surfaceTone = "auto",
  caption = "MODEL 03 · VECTOR SPACE",
  expandable = true,
}: WireframeSceneProps) {
  const buildScene = useCallback((ctx: SceneBuildContext) => {
    const {
      THREE,
      stageRoot,
      palette,
      isMobile,
      glowTexture,
      lineMat,
      greenEdgeMat,
      glowDotMat,
      posGeo,
      createSolidGreenEdges,
      registerInteractive,
    } = ctx;

    const root = new THREE.Group();
    stageRoot.add(root);

    // Outer translucent white bounding cube frame with emerald coordinate axes
    const size = 2.4;
    const half = size / 2;
    const outerBoxGeo = new THREE.BoxGeometry(size, size, size);
    root.add(
      new THREE.LineSegments(
        new THREE.EdgesGeometry(outerBoxGeo),
        greenEdgeMat(0.65, false),
      ),
    );
    outerBoxGeo.dispose();

    // Subtle internal 3D lattice grid
    const divisions = isMobile ? 3 : 4;
    const step = size / divisions;
    const gridVerts: number[] = [];
    for (let i = 1; i < divisions; i++) {
      const a = -half + i * step;
      gridVerts.push(-half, a, -half, half, a, -half);
      gridVerts.push(-half, -half, a, half, -half, a);
      gridVerts.push(a, -half, -half, a, half, -half);
      gridVerts.push(a, -half, -half, a, -half, half);
    }
    root.add(new THREE.LineSegments(posGeo(gridVerts), lineMat(palette.secondary, 0.16)));

    // Highlighted white + green primary coordinate axes through center
    root.add(
      new THREE.LineSegments(
        posGeo([
          -half * 1.12, 0, 0, half * 1.12, 0, 0,
          0, -half * 1.12, 0, 0, half * 1.12, 0,
          0, 0, -half * 1.12, 0, 0, half * 1.12,
        ]),
        greenEdgeMat(0.95, true),
      ),
    );

    const clusterConfigs: Array<{
      id: string;
      name: string;
      nameVi: string;
      center: [number, number, number];
      metric: string;
    }> = [
      { id: "cluster-academic", name: "Academic Cluster", nameVi: "Cụm tri thức học thuật", center: [-0.56, 0.5, 0.42], metric: "1536-dim" },
      { id: "cluster-admin", name: "Procedures Cluster", nameVi: "Cụm quy trình & hành chính", center: [0.64, -0.36, 0.36], metric: "cos 0.94" },
      { id: "cluster-research", name: "Research Cluster", nameVi: "Cụm nghiên cứu chuyên sâu", center: [0.1, 0.3, -0.64], metric: "top-k RAG" },
    ];

    const perCluster = isMobile ? 6 : 10;
    const nodeGeo = new THREE.OctahedronGeometry(0.085, 0);
    const hubGeo = new THREE.IcosahedronGeometry(0.19, 0);
    const clusterPoints: Array<{ x: number; y: number; z: number; phase: number }> = [];
    const clusterLineVerts: number[] = [];
    const clusterHubs: Array<{ group: THREE.Group; base: [number, number, number]; phase: number }> = [];

    clusterConfigs.forEach((cfg, cIdx) => {
      const [cx, cy, cz] = cfg.center;
      const clusterGroup = new THREE.Group();
      clusterGroup.position.set(cx, cy, cz);

      const hub = createSolidGreenEdges(hubGeo, {
        opacity: 0.96,
        edgeColor: palette.accentGlow,
        edgeOpacity: 1,
        emissiveBoost: 0.38,
      });
      clusterGroup.add(hub.group);
      root.add(clusterGroup);
      clusterHubs.push({ group: clusterGroup, base: cfg.center, phase: cIdx * 1.8 });

      registerInteractive(clusterGroup, {
        id: cfg.id,
        name: cfg.name,
        nameVi: cfg.nameVi,
        role: "Semantic centroid aggregating tightly related university documents & embeddings.",
        roleVi: "Tâm cụm ngữ nghĩa gom nhóm các tài liệu đại học có độ tương đồng vector cao.",
        metric: cfg.metric,
      });

      const startIdx = clusterPoints.length;
      for (let p = 0; p < perCluster; p++) {
        const s = cIdx * 31 + p * 7 + 1;
        const px = cx + (seeded(s) - 0.5) * 0.72;
        const py = cy + (seeded(s + 1) - 0.5) * 0.72;
        const pz = cz + (seeded(s + 2) - 0.5) * 0.72;
        clusterPoints.push({ x: px, y: py, z: pz, phase: s * 0.3 });
        clusterLineVerts.push(cx, cy, cz, px, py, pz);

        if (p < 3) {
          const sat = createSolidGreenEdges(nodeGeo, {
            opacity: 0.92,
            edgeColor: palette.accent,
            edgeOpacity: 0.9,
          });
          sat.group.position.set(px - cx, py - cy, pz - cz);
          clusterGroup.add(sat.group);
        }
      }

      for (let i = startIdx; i < clusterPoints.length; i++) {
        for (let j = i + 1; j < clusterPoints.length; j++) {
          const a = clusterPoints[i];
          const b = clusterPoints[j];
          const distSq = (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2;
          if (distSq < 0.24) {
            clusterLineVerts.push(a.x, a.y, a.z, b.x, b.y, b.z);
          }
        }
      }
    });

    // Cross-cluster semantic bridges
    const crossLinks: Array<[number, number]> = [
      [0, 1],
      [1, 2],
      [2, 0],
    ];
    crossLinks.forEach(([i, j]) => {
      const a = clusterConfigs[i].center;
      const b = clusterConfigs[j].center;
      clusterLineVerts.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    });

    root.add(new THREE.LineSegments(posGeo(clusterLineVerts), greenEdgeMat(0.62, true)));

    const pointPositions = new Float32Array(clusterPoints.length * 3);
    clusterPoints.forEach((pt, idx) => {
      pointPositions[idx * 3] = pt.x;
      pointPositions[idx * 3 + 1] = pt.y;
      pointPositions[idx * 3 + 2] = pt.z;
    });
    const pointsMesh = new THREE.Points(
      posGeo(pointPositions),
      glowDotMat(palette.primary, 0.14, 0.95),
    );
    root.add(pointsMesh);

    // Animated emerald query beams traveling between semantic centroids
    const pulseCount = isMobile ? 6 : 12;
    const queryPulses = new THREE.Points(
      posGeo(new Float32Array(pulseCount * 3)),
      glowDotMat(palette.accentGlow, 0.22, 1.0),
    );
    root.add(queryPulses);

    const orbitPivot = new THREE.Group();
    orbitPivot.rotation.set(0.45, 0.2, 0.35);
    root.add(orbitPivot);
    const updateTrail = createOrbitLightTrail(THREE, orbitPivot, {
      rx: 1.85,
      rz: 1.85,
      speed: 0.45,
      trailPoints: isMobile ? 14 : 20,
      arcLength: 0.8,
      glowTexture,
      isDark: palette.isDark,
    });

    return ({ elapsed, pointerX, pointerY }: SceneUpdateState) => {
      root.rotation.y = elapsed * 0.14 + pointerX * 0.2;
      root.rotation.x = Math.sin(elapsed * 0.28) * 0.12 + pointerY * 0.12;
      root.position.y = Math.cos(elapsed * 0.6) * 0.06;

      for (let i = 0; i < clusterHubs.length; i++) {
        const h = clusterHubs[i];
        h.group.rotation.y = elapsed * 0.55 + h.phase;
        h.group.rotation.x = elapsed * 0.32;
      }

      const attr = pointsMesh.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < clusterPoints.length; i++) {
        const pt = clusterPoints[i];
        const drift = Math.sin(elapsed * 1.0 + pt.phase) * 0.04;
        attr.setXYZ(i, pt.x + drift, pt.y + drift * 0.6, pt.z - drift * 0.5);
      }
      attr.needsUpdate = true;

      const pAttr = queryPulses.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pulseCount; i++) {
        const [aIdx, bIdx] = crossLinks[i % crossLinks.length];
        const a = clusterConfigs[aIdx].center;
        const b = clusterConfigs[bIdx].center;
        const t = (elapsed * 0.45 + i * 0.23) % 1;
        pAttr.setXYZ(
          i,
          a[0] + (b[0] - a[0]) * t,
          a[1] + (b[1] - a[1]) * t,
          a[2] + (b[2] - a[2]) * t,
        );
      }
      pAttr.needsUpdate = true;

      updateTrail(elapsed);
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
      detail={VECTOR_SPACE_DETAIL}
      expandable={expandable}
    />
  );
});
