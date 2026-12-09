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

const CAMERA_POS: [number, number, number] = [3.6, 2.55, 4.45];

const MULTI_AGENT_DETAIL: ModelDetailContent = {
  id: "multi-agent-ecosystem",
  badge: "MODEL 06 · MULTI-AGENT ECOSYSTEM",
  stageVersion: { vi: "V3.0 · Tầm nhìn dài hạn", en: "V3.0 · Long-Term Vision" },
  title: {
    vi: "Hệ Sinh Thái Đa Tác Tử Toàn Trường",
    en: "University Multi-Agent Ecosystem",
  },
  subtitle: {
    vi: "Điều phối cộng tác · Tác tử chuyên biệt · Quản trị thống nhất",
    en: "Collaborative orchestration · Specialized agents · Unified governance",
  },
  description: {
    vi: "Tầm nhìn dài hạn kết nối các tác tử AI chuyên biệt cho Sinh viên, Giảng viên, Nghiên cứu, Học vụ, Hành chính và Thư viện số trên một hạ tầng trí tuệ chung có kiểm toán và giám sát toàn diện.",
    en: "Long-term architectural vision connecting specialized Student, Lecturer, Research, Academic, Administrative, and Knowledge agents over a single audited university intelligence fabric.",
  },
  capabilities: [
    "Multi-Agent Orchestration",
    "Shared Knowledge Mesh",
    "Cross-System Integration",
    "Governance & Audit",
    "Campus Digital Twin",
  ],
  architectureNotes: {
    vi: "Mạng lưới các khối lập phương trắng viền xanh lục mô tả từng tác tử chuyên biệt trao đổi tín hiệu cộng tác qua bộ điều phối trung tâm.",
    en: "A constellation of white cubic agent nodes outlined in emerald green exchanges real-time collaboration signals through the central orchestration mesh.",
  },
};

interface AgentClusterSpec {
  id: string;
  name: string;
  nameVi: string;
  role: string;
  roleVi: string;
  pos: [number, number, number];
  size: number;
  isHub?: boolean;
}

const CLUSTERS: AgentClusterSpec[] = [
  { id: "ma-hub", name: "Central Orchestrator", nameVi: "Bộ điều phối trung tâm", role: "Delegates tasks across specialized campus agents under unified governance.", roleVi: "Phân phối tác vụ giữa các tác tử chuyên biệt theo quy tắc quản trị thống nhất.", pos: [0, 0, 0], size: 0.92, isHub: true },
  { id: "ma-academic", name: "Academic Agent", nameVi: "Tác tử Học vụ", role: "Tracks curriculum milestones, credits and PLO progress.", roleVi: "Theo dõi tiến độ tín chỉ, chương trình đào tạo và chuẩn đầu ra PLO.", pos: [1.18, 0.72, 0.45], size: 0.62 },
  { id: "ma-student", name: "Student Service Agent", nameVi: "Tác tử Sinh viên", role: "Guides campus procedures, scholarships and study paths.", roleVi: "Hỗ trợ thủ tục sinh viên, học bổng và lộ trình học tập cá nhân hóa.", pos: [-1.18, 0.62, -0.35], size: 0.62 },
  { id: "ma-teacher", name: "Lecturer Assistant", nameVi: "Tác tử Giảng viên", role: "Assists with syllabus prep, rubrics and teaching materials.", roleVi: "Hỗ trợ soạn đề cương, tài liệu giảng dạy và đánh giá học phần.", pos: [0.85, -0.88, -0.68], size: 0.58 },
  { id: "ma-research", name: "Research Agent", nameVi: "Tác tử Nghiên cứu", role: "Synthesizes literature, datasets and publication workflows.", roleVi: "Tổng hợp tài liệu khoa học, phân tích dữ liệu và hỗ trợ công bố.", pos: [-0.95, -0.78, 0.72], size: 0.58 },
  { id: "ma-admin", name: "Administrative Agent", nameVi: "Tác tử Hành chính", role: "Streamlines institutional forms and inter-department requests.", roleVi: "Tối ưu hóa quy trình biểu mẫu và phối hợp liên phòng ban.", pos: [0.15, 1.25, -0.75], size: 0.52 },
  { id: "ma-knowledge", name: "Knowledge Curator", nameVi: "Tác tử Tri thức số", role: "Keeps institutional RAG repositories verified and up to date.", roleVi: "Duy trì kho tri thức RAG luôn được cập nhật và kiểm chứng nguồn.", pos: [-0.2, -1.18, -0.42], size: 0.52 },
  { id: "ma-campus", name: "Campus Spatial Agent", nameVi: "Tác tử Không gian trường", role: "Connects rooms, buildings and live wayfinding navigation.", roleVi: "Kết nối sơ đồ phòng học, tòa nhà và chỉ đường thông minh.", pos: [1.36, -0.12, 0.92], size: 0.48 },
  { id: "ma-governance", name: "Audit & Safety Agent", nameVi: "Tác tử Giám sát & Bảo mật", role: "Continuously audits compliance, RBAC and privacy rules.", roleVi: "Kiểm toán liên tục phân quyền, bảo mật và tuân thủ quy định.", pos: [-1.36, 0.05, 0.88], size: 0.48 },
];

const AGENT_LINKS: Array<[number, number]> = [
  [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8],
  [1, 5], [1, 7], [2, 5], [2, 8], [3, 6], [3, 7], [4, 6], [4, 8],
  [1, 3], [2, 4],
];

export const MultiAgentScene = memo(function MultiAgentScene({
  className = "",
  surfaceTone = "auto",
  caption = "MODEL 06 · MULTI-AGENT ECOSYSTEM",
  expandable = true,
}: WireframeSceneProps) {
  const buildScene = useCallback((ctx: SceneBuildContext) => {
    const {
      THREE,
      stageRoot,
      palette,
      isMobile,
      glowTexture,
      greenEdgeMat,
      dotMat,
      glowDotMat,
      posGeo,
      createSolidGreenEdges,
      registerInteractive,
    } = ctx;

    const root = new THREE.Group();
    stageRoot.add(root);

    const vertexPositions: number[] = [];
    const hubInnerGroup = new THREE.Group();
    const satelliteMeshes: Array<{
      group: THREE.Group;
      basePos: [number, number, number];
      phase: number;
    }> = [];

    CLUSTERS.forEach((cluster, idx) => {
      const boxGeo = new THREE.BoxGeometry(cluster.size, cluster.size, cluster.size);
      const obj = createSolidGreenEdges(boxGeo, {
        opacity: cluster.isHub ? 0.32 : 0.92,
        edgeColor: cluster.isHub ? palette.accentGlow : palette.accent,
        edgeOpacity: cluster.isHub ? 1.0 : 0.9,
        emissiveBoost: cluster.isHub ? 0.36 : 0.26,
      });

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
        const innerOct = new THREE.OctahedronGeometry(cluster.size * 0.44, 0);
        const innerObj = createSolidGreenEdges(innerOct, {
          opacity: 0.98,
          edgeColor: palette.accentGlow,
          edgeOpacity: 1.0,
          emissiveBoost: 0.45,
        });
        hubInnerGroup.add(innerObj.group);
        obj.group.add(hubInnerGroup);
        root.add(obj.group);
      } else {
        obj.group.position.set(cx, cy, cz);
        root.add(obj.group);
        satelliteMeshes.push({ group: obj.group, basePos: cluster.pos, phase: idx * 0.85 });
      }

      registerInteractive(obj.group, {
        id: cluster.id,
        name: cluster.name,
        nameVi: cluster.nameVi,
        role: cluster.role,
        roleVi: cluster.roleVi,
        metric: cluster.isHub ? "V3.0 · Hub" : `Agent 0${idx}`,
      });
    });

    root.add(
      new THREE.Points(
        posGeo(vertexPositions),
        dotMat(palette.primary, isMobile ? 0.085 : 0.1, 0.9),
      ),
    );

    // Emerald inter-agent mesh network connections
    const linkVerts: number[] = [];
    AGENT_LINKS.forEach(([aIdx, bIdx]) => {
      const a = CLUSTERS[aIdx].pos;
      const b = CLUSTERS[bIdx].pos;
      linkVerts.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    });
    root.add(new THREE.LineSegments(posGeo(linkVerts), greenEdgeMat(0.62, true)));

    // Animated glowing data pulses flowing across agent-to-agent pathways
    const pulseCount = isMobile ? 12 : 22;
    const pulses = new THREE.Points(
      posGeo(new Float32Array(pulseCount * 3)),
      glowDotMat(palette.accentGlow, 0.22, 1.0),
    );
    root.add(pulses);

    // Sweeping outer orbital emerald light trail
    const orbitPivot = new THREE.Group();
    orbitPivot.rotation.set(0.32, 0.1, -0.25);
    root.add(orbitPivot);
    const updateTrail = createOrbitLightTrail(THREE, orbitPivot, {
      rx: 2.35,
      rz: 2.15,
      speed: 0.4,
      trailPoints: isMobile ? 14 : 22,
      arcLength: 0.9,
      glowTexture,
      isDark: palette.isDark,
    });

    return ({ elapsed, pointerX, pointerY }: SceneUpdateState) => {
      root.rotation.y = -elapsed * 0.12 + pointerX * 0.22;
      root.rotation.x = Math.sin(elapsed * 0.24) * 0.1 + pointerY * 0.12;
      root.position.y = Math.sin(elapsed * 0.55) * 0.06;

      hubInnerGroup.rotation.y = elapsed * 0.55;
      hubInnerGroup.rotation.x = elapsed * 0.34;

      for (let i = 0; i < satelliteMeshes.length; i++) {
        const sat = satelliteMeshes[i];
        sat.group.position.y =
          sat.basePos[1] + Math.sin(elapsed * 0.85 + sat.phase) * 0.05;
        sat.group.rotation.y = Math.sin(elapsed * 0.4 + sat.phase) * 0.12;
      }

      const attr = pulses.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pulseCount; i++) {
        const [aIdx, bIdx] = AGENT_LINKS[i % AGENT_LINKS.length];
        const a = CLUSTERS[aIdx].pos;
        const b = CLUSTERS[bIdx].pos;
        const t = (elapsed * 0.44 + i * 0.17) % 1;
        attr.setXYZ(
          i,
          a[0] + (b[0] - a[0]) * t,
          a[1] + (b[1] - a[1]) * t,
          a[2] + (b[2] - a[2]) * t,
        );
      }
      attr.needsUpdate = true;

      updateTrail(elapsed);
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
      detail={MULTI_AGENT_DETAIL}
      expandable={expandable}
    />
  );
});
