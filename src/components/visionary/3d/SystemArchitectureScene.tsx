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

const CAMERA_POS: [number, number, number] = [3.65, 2.9, 3.85];

const SYSTEM_ARCH_DETAIL: ModelDetailContent = {
  id: "system-architecture",
  badge: "MODEL 04 · SYSTEM ARCHITECTURE",
  stageVersion: { vi: "V1.5 – V2.0 · Kiến trúc mô-đun", en: "V1.5 – V2.0 · Modular Core" },
  title: {
    vi: "Hạ Tầng Kiến Trúc Hệ Thống",
    en: "Modular System Infrastructure",
  },
  subtitle: {
    vi: "Frontend · API Gateway · AI Layer · Database · RBAC",
    en: "Frontend · API Gateway · AI Layer · Database · RBAC",
  },
  description: {
    vi: "Kiến trúc phân tầng hiện đại tối ưu hóa độ trễ thấp, bảo mật phân quyền theo vai trò sinh viên/giảng viên/quản trị và khả năng mở rộng linh hoạt sang các quy trình tự động hóa.",
    en: "Layered institutional infrastructure engineered for low latency, strict role-based security, and seamless extensibility toward workflow automation.",
  },
  capabilities: [
    "API Gateway",
    "Streaming SSE",
    "RBAC Security",
    "Vector & Relational DB",
    "Audit Telemetry",
  ],
  architectureNotes: {
    vi: "Khối trung tâm đại diện cho API Gateway & AI Orchestrator điều phối các xung dữ liệu phát sáng xanh lục tới các dịch vụ vệ tinh.",
    en: "The elevated central white tower represents the API Gateway & AI Orchestrator routing luminous emerald data packets across microservice nodes.",
  },
};

interface BlockSpec {
  id: string;
  name: string;
  nameVi: string;
  role: string;
  roleVi: string;
  x: number;
  z: number;
  h: number;
  isCore?: boolean;
}

const BLOCKS: BlockSpec[] = [
  { id: "arch-gateway", name: "AI Orchestrator & Gateway", nameVi: "Cổng API & Điều phối AI", role: "Routes SSE streams, enforces RBAC and dispatches model requests.", roleVi: "Định tuyến luồng SSE, kiểm soát phân quyền RBAC và điều phối mô hình.", x: 0, z: 0, h: 1.15, isCore: true },
  { id: "arch-frontend", name: "Web & Mobile SPA", nameVi: "Giao diện Web & Di động", role: "High-speed React SPA with real-time streaming and 3D campus map.", roleVi: "Ứng dụng React SPA tốc độ cao tích hợp bản đồ campus và trò chuyện thời gian thực.", x: -1.15, z: 0, h: 0.76 },
  { id: "arch-rag", name: "RAG Ingestion Engine", nameVi: "Động cơ lập chỉ mục RAG", role: "Parses PDF/DOCX/XLSX via MarkItDown into governed vector chunks.", roleVi: "Phân tách tài liệu PDF/DOCX/XLSX thành các mảnh vector có trích dẫn.", x: 1.15, z: 0, h: 0.76 },
  { id: "arch-auth", name: "Identity & Microsoft SSO", nameVi: "Xác thực & Microsoft SSO", role: "PKCE SSO integration for @pduni.edu.vn & @phuongdong.edu.vn.", roleVi: "Tích hợp đăng nhập PKCE SSO cho tài khoản sinh viên và giảng viên nhà trường.", x: 0, z: -1.15, h: 0.82 },
  { id: "arch-db", name: "Institutional Data Layer", nameVi: "Tầng dữ liệu học vụ", role: "Persists conversations, academic analytics and curriculum versions.", roleVi: "Lưu trữ hội thoại, dữ liệu phân tích đào tạo và khung chương trình.", x: 0, z: 1.15, h: 0.82 },
  { id: "arch-cache", name: "Edge Cache & CDN", nameVi: "Bộ nhớ đệm tốc độ cao", role: "Accelerates static assets, embeddings and frequently accessed policies.", roleVi: "Tăng tốc tải tài nguyên tĩnh và dữ liệu quy chế truy cập thường xuyên.", x: -1.15, z: -1.15, h: 0.58 },
  { id: "arch-tools", name: "University Tool Bus", nameVi: "Kết nối công cụ nội bộ", role: "Structured function-calling layer for forms, maps and schedules.", roleVi: "Lớp gọi công cụ có cấu trúc cho biểu mẫu, chỉ đường và tra cứu.", x: 1.15, z: -1.15, h: 0.58 },
  { id: "arch-audit", name: "Governance & Moderation", nameVi: "Kiểm duyệt & Nhật ký", role: "Safety guardrails, telemetry and administrative audit trails.", roleVi: "Rào chắn an toàn nội dung, nhật ký vận hành và báo cáo quản trị.", x: -1.15, z: 1.15, h: 0.58 },
  { id: "arch-analytics", name: "Academic Analytics Node", nameVi: "Khối phân tích đào tạo", role: "Evaluates PLO/PI coverage and student progress metrics.", roleVi: "Đánh giá chuẩn đầu ra PLO/PI và tiến độ học tập của sinh viên.", x: 1.15, z: 1.15, h: 0.58 },
];

const PATHWAYS: Array<[number, number]> = [
  [0, 1], [0, 2], [0, 3], [0, 4],
  [1, 5], [1, 7], [2, 6], [2, 8],
  [3, 5], [3, 6], [4, 7], [4, 8],
];

export const SystemArchitectureScene = memo(function SystemArchitectureScene({
  className = "",
  surfaceTone = "auto",
  caption = "MODEL 04 · SYSTEM ARCHITECTURE",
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
      glowDotMat,
      posGeo,
      createSolidGreenEdges,
      registerInteractive,
    } = ctx;

    const root = new THREE.Group();
    root.position.y = -0.18;
    stageRoot.add(root);

    const blockMeshes: Array<{ group: THREE.Group; baseY: number; phase: number }> = [];

    BLOCKS.forEach((b, idx) => {
      const w = b.isCore ? 0.7 : 0.54;
      const boxGeo = new THREE.BoxGeometry(w, b.h, w);
      const obj = createSolidGreenEdges(boxGeo, {
        opacity: b.isCore ? 0.98 : 0.9,
        edgeColor: b.isCore ? palette.accentGlow : palette.accent,
        edgeOpacity: b.isCore ? 1 : 0.86,
        emissiveBoost: b.isCore ? 0.42 : 0.24,
      });

      // Glowing emerald beacon cap on core tower
      if (b.isCore) {
        const capGeo = new THREE.OctahedronGeometry(0.16, 0);
        const cap = createSolidGreenEdges(capGeo, {
          opacity: 0.95,
          edgeColor: palette.accentGlow,
          edgeOpacity: 1,
          emissiveBoost: 0.45,
        });
        cap.group.position.y = b.h / 2 + 0.26;
        obj.group.add(cap.group);
      }

      const baseY = b.h / 2 - 0.45;
      obj.group.position.set(b.x, baseY, b.z);
      root.add(obj.group);
      blockMeshes.push({ group: obj.group, baseY, phase: idx * 0.7 });

      registerInteractive(obj.group, {
        id: b.id,
        name: b.name,
        nameVi: b.nameVi,
        role: b.role,
        roleVi: b.roleVi,
        metric: b.isCore ? "Core Hub" : `Node 0${idx}`,
      });
    });

    // Emerald circuit bus pathways linking blocks
    const pathVerts: number[] = [];
    const pathY = -0.12;
    PATHWAYS.forEach(([fromIdx, toIdx]) => {
      const a = BLOCKS[fromIdx];
      const b = BLOCKS[toIdx];
      pathVerts.push(a.x, pathY, a.z, b.x, pathY, b.z);
    });
    root.add(new THREE.LineSegments(posGeo(pathVerts), greenEdgeMat(0.75, true)));

    // Clean green engineering grid floor
    const gVerts: number[] = [];
    const extent = 2.15;
    const step = 0.716;
    for (let v = -extent; v <= extent + 0.02; v += step) {
      gVerts.push(-extent, -0.46, v, extent, -0.46, v);
      gVerts.push(v, -0.46, -extent, v, -0.46, extent);
    }
    root.add(new THREE.LineSegments(posGeo(gVerts), greenEdgeMat(0.24, false)));

    // Luminous moving data packets across architecture buses
    const pulseCount = isMobile ? PATHWAYS.length : PATHWAYS.length * 2;
    const pulses = new THREE.Points(
      posGeo(new Float32Array(pulseCount * 3)),
      glowDotMat(palette.accentGlow, 0.2, 1.0),
    );
    root.add(pulses);

    const orbitPivot = new THREE.Group();
    orbitPivot.position.y = 0.35;
    root.add(orbitPivot);
    const updateTrail = createOrbitLightTrail(THREE, orbitPivot, {
      rx: 2.1,
      rz: 2.1,
      speed: -0.38,
      trailPoints: isMobile ? 14 : 20,
      arcLength: 0.78,
      glowTexture,
      isDark: palette.isDark,
    });

    return ({ elapsed, pointerX, pointerY }: SceneUpdateState) => {
      root.rotation.y = elapsed * 0.14 + pointerX * 0.2;
      root.rotation.x = pointerY * 0.08;

      for (let i = 0; i < blockMeshes.length; i++) {
        const bm = blockMeshes[i];
        bm.group.position.y =
          bm.baseY + Math.sin(elapsed * 0.95 + bm.phase) * 0.045;
      }

      const attr = pulses.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < pulseCount; i++) {
        const [fromIdx, toIdx] = PATHWAYS[i % PATHWAYS.length];
        const a = BLOCKS[fromIdx];
        const b = BLOCKS[toIdx];
        const t = (elapsed * 0.52 + i * 0.19) % 1;
        attr.setXYZ(i, a.x + (b.x - a.x) * t, pathY, a.z + (b.z - a.z) * t);
      }
      attr.needsUpdate = true;

      updateTrail(elapsed);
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
      detail={SYSTEM_ARCH_DETAIL}
      expandable={expandable}
    />
  );
});
