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

const CAMERA_POS: [number, number, number] = [0, 0.35, 5.25];

const AGENTIC_AI_DETAIL: ModelDetailContent = {
  id: "agentic-ai",
  badge: "MODEL 05 · AGENTIC AI",
  stageVersion: { vi: "V2.5 · Tầm nhìn tương lai", en: "V2.5 · Future Vision" },
  title: {
    vi: "Tác Tử AI Tự Chủ Có Kiểm Soát",
    en: "Supervised Agentic AI",
  },
  subtitle: {
    vi: "Lập kế hoạch · Gọi công cụ · Thực thi · Con người phê duyệt",
    en: "Planning · Tool Calling · Execution · Human Approval",
  },
  description: {
    vi: "Bước tiến từ hỏi đáp sang thực thi quy trình nhiều bước: tác tử AI phân rã yêu cầu phức tạp, gọi đúng công cụ được cấp quyền và luôn dừng lại chờ xác nhận của con người ở các bước quan trọng.",
    en: "Moving from Q&A to multi-step workflow execution: autonomous agents decompose complex goals, invoke permitted tools, and request human approval at every critical checkpoint.",
  },
  capabilities: [
    "Task Planning",
    "Tool Calling",
    "Working Memory",
    "Human-in-the-Loop",
    "Permission Boundaries",
  ],
  architectureNotes: {
    vi: "Quả cầu lõi trắng biểu trưng cho bộ lập kế hoạch trung tâm, kết nối bằng tia laser xanh lục tới bốn khối tác vụ vệ tinh quay quanh quỹ đạo.",
    en: "The central white planner sphere links via live emerald telemetry vectors to four orbiting white execution modules.",
  },
};

interface OrbitDef {
  id: string;
  name: string;
  nameVi: string;
  role: string;
  roleVi: string;
  rx: number;
  ry: number;
  tiltX: number;
  tiltY: number;
  tiltZ: number;
  speed: number;
  phase: number;
}

const ORBITS: OrbitDef[] = [
  { id: "agent-planner", name: "Task Planner", nameVi: "Bộ lập kế hoạch", role: "Decomposes complex goals into ordered, verifiable action steps.", roleVi: "Phân rã mục tiêu phức tạp thành các bước hành động có thứ tự và kiểm chứng được.", rx: 2.02, ry: 1.08, tiltX: 0.45, tiltY: 0.2, tiltZ: 0.35, speed: 0.62, phase: 0 },
  { id: "agent-tools", name: "Tool Executor", nameVi: "Khối gọi công cụ", role: "Invokes validated university APIs, forms and search tools safely.", roleVi: "Gọi các API nội bộ, công cụ biểu mẫu và tra cứu học vụ theo phân quyền.", rx: 2.15, ry: 0.98, tiltX: -0.52, tiltY: 0.6, tiltZ: -0.42, speed: -0.52, phase: 1.7 },
  { id: "agent-memory", name: "Context & Memory", nameVi: "Bộ nhớ ngữ cảnh", role: "Maintains working state across multi-step academic workflows.", roleVi: "Duy trì trạng thái ngữ cảnh xuyên suốt quy trình nhiều bước.", rx: 1.94, ry: 1.15, tiltX: 0.85, tiltY: -0.4, tiltZ: 0.65, speed: 0.44, phase: 3.1 },
  { id: "agent-approval", name: "Human Approval Gate", nameVi: "Cổng phê duyệt con người", role: "Requires explicit student/lecturer confirmation before final actions.", roleVi: "Yêu cầu xác nhận trực tiếp từ người dùng trước mọi hành động quan trọng.", rx: 2.24, ry: 0.92, tiltX: -0.25, tiltY: -0.8, tiltZ: 1.1, speed: -0.56, phase: 4.6 },
];

export const AgenticAIScene = memo(function AgenticAIScene({
  className = "",
  surfaceTone = "auto",
  caption = "MODEL 05 · AGENTIC AI",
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

    // Solid crisp white faceted central planner sphere with luminous emerald wireframe
    const coreGroup = new THREE.Group();
    const coreGeo = new THREE.IcosahedronGeometry(0.95, 1);
    const coreObj = createSolidGreenEdges(coreGeo, {
      opacity: 0.94,
      edgeColor: palette.accentGlow,
      edgeOpacity: 0.96,
      wireframeMode: true,
      emissiveBoost: 0.34,
    });
    coreGroup.add(coreObj.group);

    // Outer emerald latitude ring
    const ringSegs = isMobile ? 36 : 56;
    const eqVerts = new Float32Array((ringSegs + 1) * 3);
    for (let i = 0; i <= ringSegs; i++) {
      const theta = (i / ringSegs) * Math.PI * 2;
      eqVerts[i * 3] = Math.cos(theta) * 1.24;
      eqVerts[i * 3 + 1] = 0;
      eqVerts[i * 3 + 2] = Math.sin(theta) * 1.24;
    }
    coreGroup.add(new THREE.Line(posGeo(eqVerts), greenEdgeMat(0.9, true)));
    coreGroup.add(
      new THREE.Points(posGeo([0, 0, 0]), glowDotMat(palette.accentGlow, 0.72, 0.85)),
    );
    root.add(coreGroup);

    registerInteractive(coreGroup, {
      id: "agent-core",
      name: "Agentic Reasoning Hub",
      nameVi: "Trung tâm lập luận tác tử",
      role: "Coordinates planning, tool execution, memory retrieval and human confirmation.",
      roleVi: "Điều phối đồng bộ giữa lập kế hoạch, gọi công cụ, bộ nhớ và phê duyệt người dùng.",
      metric: "V2.5 · Loop",
    });

    const orbitRingMat = lineMat(palette.primary, 0.24);
    const rayLinkMat = greenEdgeMat(0.82, true);
    const octGeo = new THREE.OctahedronGeometry(0.21, 0);

    const orbitingNodes: Array<{
      orbit: OrbitDef;
      node: THREE.Group;
      linkLine: THREE.Line;
    }> = [];
    const trailUpdaters: Array<(elapsed: number) => void> = [];

    ORBITS.forEach((orbit, idx) => {
      const pivot = new THREE.Group();
      pivot.rotation.set(orbit.tiltX, orbit.tiltY, orbit.tiltZ);

      const segs = isMobile ? 44 : 72;
      const orbitVerts = new Float32Array((segs + 1) * 3);
      for (let i = 0; i <= segs; i++) {
        const theta = (i / segs) * Math.PI * 2;
        orbitVerts[i * 3] = Math.cos(theta) * orbit.rx;
        orbitVerts[i * 3 + 1] = 0;
        orbitVerts[i * 3 + 2] = Math.sin(theta) * orbit.ry;
      }
      pivot.add(new THREE.Line(posGeo(orbitVerts), orbitRingMat));

      const satObj = createSolidGreenEdges(octGeo, {
        opacity: 0.96,
        edgeColor: palette.accentGlow,
        edgeOpacity: 1.0,
        emissiveBoost: 0.36,
      });
      pivot.add(satObj.group);

      registerInteractive(satObj.group, {
        id: orbit.id,
        name: orbit.name,
        nameVi: orbit.nameVi,
        role: orbit.role,
        roleVi: orbit.roleVi,
        metric: `Agent 0${idx + 1}`,
      });

      const linkLine = new THREE.Line(
        posGeo(new Float32Array([0, 0, 0, orbit.rx, 0, 0])),
        rayLinkMat,
      );
      pivot.add(linkLine);

      if (idx < 2) {
        trailUpdaters.push(
          createOrbitLightTrail(THREE, pivot, {
            rx: orbit.rx,
            rz: orbit.ry,
            speed: orbit.speed,
            phase: orbit.phase + Math.PI,
            trailPoints: isMobile ? 12 : 18,
            arcLength: 0.72,
            glowTexture,
            isDark: palette.isDark,
          }),
        );
      }

      root.add(pivot);
      orbitingNodes.push({ orbit, node: satObj.group, linkLine });
    });

    return ({ elapsed, pointerX, pointerY }: SceneUpdateState) => {
      root.position.y = Math.sin(elapsed * 0.65) * 0.08;
      root.rotation.x = pointerY * 0.12;
      root.rotation.y = pointerX * 0.18;

      coreGroup.rotation.y = elapsed * 0.24;
      coreGroup.rotation.z = elapsed * 0.1;

      for (let i = 0; i < orbitingNodes.length; i++) {
        const item = orbitingNodes[i];
        const angle = elapsed * item.orbit.speed + item.orbit.phase;
        const x = Math.cos(angle) * item.orbit.rx;
        const z = Math.sin(angle) * item.orbit.ry;
        item.node.position.set(x, 0, z);
        item.node.rotation.y = elapsed * 1.1;
        item.node.rotation.x = elapsed * 0.65;

        const attr = item.linkLine.geometry.attributes
          .position as THREE.BufferAttribute;
        attr.setXYZ(1, x, 0, z);
        attr.needsUpdate = true;
      }

      for (let i = 0; i < trailUpdaters.length; i++) {
        trailUpdaters[i](elapsed);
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
      detail={AGENTIC_AI_DETAIL}
      expandable={expandable}
    />
  );
});
