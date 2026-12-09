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

const CAMERA_POS: [number, number, number] = [0, 0.25, 5.2];

const AI_CORE_DETAIL: ModelDetailContent = {
  id: "ai-core",
  badge: "MODEL 01 · AI CORE",
  stageVersion: { vi: "V1.0 · Nền tảng đang vận hành", en: "V1.0 · Active Foundation" },
  title: {
    vi: "Lõi Trí Tuệ Nhân Tạo UAI",
    en: "UAI Neural Intelligence Core",
  },
  subtitle: {
    vi: "Nền tảng suy luận & tạo sinh đa phương thức",
    en: "Multimodal reasoning & generative intelligence nucleus",
  },
  description: {
    vi: "Trái tim của hệ sinh thái UAI: kết hợp mô hình ngôn ngữ lớn thế hệ mới với cơ chế suy luận theo ngữ cảnh đại học, điều phối thông minh giữa tri thức hàn lâm và xử lý ngôn ngữ tự nhiên thời gian thực.",
    en: "The nucleus of the UAI ecosystem: combining modern large language models with university-aware reasoning to bridge academic context and real-time natural language generation.",
  },
  capabilities: [
    "Generative Reasoning",
    "Context-Aware LLM",
    "Neural Routing",
    "Real-Time Streaming",
    "Safety Guardrails",
  ],
  architectureNotes: {
    vi: "Cấu trúc đa diện trắng đồng tâm biểu trưng cho tầng lõi suy luận và tầng ngữ nghĩa, được bao quanh bởi các vòng quỹ đạo ánh sáng xanh truyền tải luồng ngữ cảnh liên tục.",
    en: "Concentric white polyhedral shells represent reasoning and semantic synthesis layers, orbited by emerald light-trail rings carrying live contextual signals.",
  },
};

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
  surfaceTone = "auto",
  caption = "MODEL 01 · AI CORE",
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
      dotMat,
      glowDotMat,
      posGeo,
      createSolidGreenEdges,
      registerInteractive,
    } = ctx;

    const root = new THREE.Group();
    stageRoot.add(root);

    // Outer crystalline white geodesic cage with luminous UAI green edges
    const outerGroup = new THREE.Group();
    const outerGeo = new THREE.IcosahedronGeometry(1.48, 1);
    const outerSolid = createSolidGreenEdges(outerGeo, {
      opacity: 0.22,
      edgeColor: palette.accentGlow,
      edgeOpacity: 0.92,
      wireframeMode: true,
      emissiveBoost: 0.28,
    });
    outerGroup.add(outerSolid.group);
    outerGroup.add(
      new THREE.Points(
        posGeo(extractUniqueVertices(outerGeo)),
        dotMat(palette.primary, isMobile ? 0.12 : 0.145, 0.96),
      ),
    );
    root.add(outerGroup);
    registerInteractive(outerGroup, {
      id: "outer-shell",
      name: "Semantic Outer Lattice",
      nameVi: "Mạng lưới ngữ nghĩa ngoài",
      role: "Maps user prompts, academic terminology, and context constraints before reasoning.",
      roleVi: "Ánh xạ truy vấn người dùng, thuật ngữ học thuật và ràng buộc ngữ cảnh trước khi suy luận.",
      metric: "42 Nodes · Geodesic",
    });

    // Crisp solid pure-white core polyhedron with emerald edges (high contrast focal point!)
    const innerGroup = new THREE.Group();
    const innerGeo = new THREE.IcosahedronGeometry(0.86, 0);
    const innerSolid = createSolidGreenEdges(innerGeo, {
      opacity: 0.95,
      edgeColor: palette.accentGlow,
      edgeOpacity: 1.0,
      edgeThreshold: 1,
      emissiveBoost: 0.34,
    });
    innerGroup.add(innerSolid.group);

    // Radiant emerald nucleus glow inside the white core
    const nucleusGlow = new THREE.Points(
      posGeo([0, 0, 0]),
      glowDotMat(palette.accentGlow, 0.95, 0.85),
    );
    innerGroup.add(nucleusGlow);
    root.add(innerGroup);
    registerInteractive(innerGroup, {
      id: "neural-nucleus",
      name: "Generative Reasoning Core",
      nameVi: "Lõi suy luận tạo sinh",
      role: "Core LLM inference & multi-step synthesis engine executing under UAI governance.",
      roleVi: "Động cơ suy luận LLM trung tâm tổng hợp tri thức và phản hồi theo chuẩn học thuật UAI.",
      metric: "V1.0 · Active",
    });

    // Three orbital rings with glowing green comet light trails & floating white satellites
    const orbitConfigs = [
      { rx: 1.98, rz: 1.98, tiltX: Math.PI * 0.36, tiltZ: Math.PI * 0.14, speed: 0.62, phase: 0 },
      { rx: 2.22, rz: 2.12, tiltX: -Math.PI * 0.28, tiltZ: -Math.PI * 0.24, speed: -0.48, phase: 2.1 },
      { rx: 1.82, rz: 2.32, tiltX: Math.PI * 0.15, tiltZ: Math.PI * 0.44, speed: 0.39, phase: 4.0 },
    ];

    const ringMat = greenEdgeMat(0.42, false);
    const whiteRingMat = lineMat(palette.primary, 0.22);
    const satGeo = new THREE.OctahedronGeometry(0.11, 0);
    const trailUpdaters: Array<(elapsed: number) => void> = [];
    const satellites: Array<{
      group: THREE.Group;
      rx: number;
      rz: number;
      speed: number;
      phase: number;
    }> = [];

    orbitConfigs.forEach((cfg, idx) => {
      const pivot = new THREE.Group();
      pivot.rotation.set(cfg.tiltX, 0, cfg.tiltZ);

      const segs = isMobile ? 48 : 76;
      const ringPositions = new Float32Array((segs + 1) * 3);
      for (let i = 0; i <= segs; i++) {
        const theta = (i / segs) * Math.PI * 2;
        ringPositions[i * 3] = Math.cos(theta) * cfg.rx;
        ringPositions[i * 3 + 1] = 0;
        ringPositions[i * 3 + 2] = Math.sin(theta) * cfg.rz;
      }
      pivot.add(new THREE.Line(posGeo(ringPositions), idx === 0 ? ringMat : whiteRingMat));

      const updateTrail = createOrbitLightTrail(THREE, pivot, {
        rx: cfg.rx,
        rz: cfg.rz,
        speed: cfg.speed,
        phase: cfg.phase,
        trailPoints: isMobile ? 14 : 22,
        arcLength: 0.85,
        glowTexture,
        isDark: palette.isDark,
      });
      trailUpdaters.push(updateTrail);

      const satObj = createSolidGreenEdges(satGeo, {
        opacity: 0.95,
        edgeColor: palette.accentGlow,
        edgeOpacity: 1,
      });
      pivot.add(satObj.group);
      registerInteractive(satObj.group, {
        id: `orbit-signal-${idx + 1}`,
        name: idx === 0 ? "Context Bus" : idx === 1 ? "Knowledge Signal" : "Policy Sentinel",
        nameVi: idx === 0 ? "Tuyến truyền ngữ cảnh" : idx === 1 ? "Tín hiệu tri thức" : "Lớp kiểm duyệt an toàn",
        role:
          idx === 0
            ? "Streams multi-turn dialogue state and memory vectors into the core."
            : idx === 1
              ? "Synchronizes verified university citations into real-time generation."
              : "Enforces role-based access control and response grounding.",
        roleVi:
          idx === 0
            ? "Truyền tải trạng thái hội thoại nhiều lượt và bộ nhớ ngữ cảnh vào lõi xử lý."
            : idx === 1
              ? "Đồng bộ trích dẫn tài liệu đại học đã kiểm chứng vào quá trình tạo câu trả lời."
              : "Kiểm soát phân quyền RBAC và tính xác thực của đầu ra.",
        metric: `Orbit 0${idx + 1}`,
      });

      root.add(pivot);
      satellites.push({
        group: satObj.group,
        rx: cfg.rx,
        rz: cfg.rz,
        speed: cfg.speed,
        phase: cfg.phase + Math.PI,
      });
    });

    return ({ elapsed, pointerX, pointerY }: SceneUpdateState) => {
      root.position.y = Math.sin(elapsed * 0.72) * 0.09;

      outerGroup.rotation.y = elapsed * 0.22 + pointerX * 0.2;
      outerGroup.rotation.x = elapsed * 0.08 + pointerY * 0.12;

      innerGroup.rotation.y = -elapsed * 0.38;
      innerGroup.rotation.x = elapsed * 0.19;
      innerGroup.rotation.z = elapsed * 0.14;

      for (let i = 0; i < trailUpdaters.length; i++) {
        trailUpdaters[i](elapsed);
      }

      for (let i = 0; i < satellites.length; i++) {
        const sat = satellites[i];
        const angle = elapsed * sat.speed + sat.phase;
        sat.group.position.set(Math.cos(angle) * sat.rx, 0, Math.sin(angle) * sat.rz);
        sat.group.rotation.y = elapsed * 1.1;
        sat.group.rotation.x = elapsed * 0.7;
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
      detail={AI_CORE_DETAIL}
      expandable={expandable}
    />
  );
});
