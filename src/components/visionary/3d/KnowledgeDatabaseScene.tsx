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

const CAMERA_POS: [number, number, number] = [0, 1.45, 5.5];

const KNOWLEDGE_DB_DETAIL: ModelDetailContent = {
  id: "knowledge-database",
  badge: "MODEL 02 · KNOWLEDGE DATABASE",
  stageVersion: { vi: "V1.0 · RAG chuẩn hóa", en: "V1.0 · Structured RAG" },
  title: {
    vi: "Kho Tri Thức Đại Học & RAG",
    en: "University Knowledge Database & RAG",
  },
  subtitle: {
    vi: "Lập chỉ mục tài liệu chuẩn hóa có trích dẫn nguồn",
    en: "Structured institutional indexing with verifiable citations",
  },
  description: {
    vi: "Hệ thống lưu trữ phân tầng kết nối giáo trình, quy chế đào tạo, biểu mẫu hành chính và kho tài liệu khoa/phòng ban. Mọi phản hồi từ UAI đều có thể truy xuất ngược về nguồn văn bản gốc.",
    en: "Layered institutional storage connecting syllabi, academic regulations, forms, and departmental handbooks so every UAI answer stays grounded with verifiable citations.",
  },
  capabilities: [
    "University RAG",
    "Source Citation",
    "Document Chunking",
    "MarkItDown Ingestion",
    "Governed Access",
  ],
  architectureNotes: {
    vi: "Các trụ lưu trữ trắng nổi bật với viền phát sáng xanh lục mô phỏng các kho tài liệu chuyên biệt, kết nối bằng luồng đồng bộ dữ liệu theo thời gian thực.",
    en: "White architectural storage cylinders accented by emerald glow lines depict governed document silos linked by live synchronization conduits.",
  },
};

interface CylinderSpec {
  id: string;
  name: string;
  nameVi: string;
  x: number;
  z: number;
  radius: number;
  height: number;
  phase: number;
  primary?: boolean;
}

const CYLINDERS: CylinderSpec[] = [
  { id: "silo-core", name: "Core Academic Index", nameVi: "Chỉ mục học vụ trung tâm", x: -0.1, z: -0.45, radius: 0.42, height: 2.25, phase: 0.0, primary: true },
  { id: "silo-curriculum", name: "Curriculum Vault", nameVi: "Kho chương trình đào tạo", x: -1.12, z: -0.22, radius: 0.38, height: 1.68, phase: 0.9 },
  { id: "silo-policy", name: "Regulations Archive", nameVi: "Kho quy chế & quy định", x: 0.9, z: -0.26, radius: 0.38, height: 1.72, phase: 1.8 },
  { id: "silo-forms", name: "Admin Forms Hub", nameVi: "Kho biểu mẫu hành chính", x: 0.16, z: 0.56, radius: 0.4, height: 1.44, phase: 2.6, primary: true },
  { id: "silo-lectures", name: "Lecture Materials", nameVi: "Kho bài giảng & giáo trình", x: -0.84, z: 0.58, radius: 0.34, height: 1.22, phase: 3.4 },
  { id: "silo-research", name: "Research Papers", nameVi: "Kho nghiên cứu khoa học", x: 1.18, z: 0.54, radius: 0.34, height: 1.26, phase: 4.1 },
  { id: "silo-handbook", name: "Student Handbook", nameVi: "Cẩm nang sinh viên", x: -1.68, z: 0.32, radius: 0.31, height: 0.92, phase: 4.9 },
  { id: "silo-events", name: "Campus Directory", nameVi: "Danh mục phòng ban & sự kiện", x: 1.72, z: 0.2, radius: 0.31, height: 1.04, phase: 5.5 },
];

export const KnowledgeDatabaseScene = memo(function KnowledgeDatabaseScene({
  className = "",
  surfaceTone = "auto",
  caption = "MODEL 02 · KNOWLEDGE DATABASE",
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
      lineMat,
      glowDotMat,
      posGeo,
      createSolidGreenEdges,
      registerInteractive,
    } = ctx;

    const root = new THREE.Group();
    root.position.y = -0.18;
    stageRoot.add(root);

    // Sleek dark-grid architectural base plane with green accent lines
    const baseVerts: number[] = [];
    const extent = 2.3;
    const step = 0.575;
    for (let v = -extent; v <= extent + 0.01; v += step) {
      baseVerts.push(-extent, -1.08, v, extent, -1.08, v);
      baseVerts.push(v, -1.08, -extent, v, -1.08, extent);
    }
    root.add(new THREE.LineSegments(posGeo(baseVerts), greenEdgeMat(0.24, false)));

    const radialSegs = isMobile ? 14 : 20;
    const cylinderEntries: Array<{
      group: THREE.Group;
      baseY: number;
      phase: number;
    }> = [];

    CYLINDERS.forEach((spec) => {
      const geo = new THREE.CylinderGeometry(
        spec.radius,
        spec.radius,
        spec.height,
        radialSegs,
        Math.max(2, Math.round(spec.height * 2)),
      );

      const obj = createSolidGreenEdges(geo, {
        opacity: spec.primary ? 0.96 : 0.86,
        edgeColor: spec.primary ? palette.accentGlow : palette.accent,
        edgeOpacity: spec.primary ? 0.98 : 0.78,
        edgeThreshold: 18,
        emissiveBoost: spec.primary ? 0.34 : 0.22,
      });

      // Glowing green top cap ring for crisp futuristic telemetry feel
      const ringSegs = radialSegs;
      const topRingVerts = new Float32Array((ringSegs + 1) * 3);
      for (let i = 0; i <= ringSegs; i++) {
        const a = (i / ringSegs) * Math.PI * 2;
        topRingVerts[i * 3] = Math.cos(a) * (spec.radius * 1.03);
        topRingVerts[i * 3 + 1] = spec.height / 2 + 0.01;
        topRingVerts[i * 3 + 2] = Math.sin(a) * (spec.radius * 1.03);
      }
      obj.group.add(
        new THREE.Line(posGeo(topRingVerts), greenEdgeMat(spec.primary ? 1 : 0.75, true)),
      );

      const baseY = spec.height / 2 - 1.05;
      obj.group.position.set(spec.x, baseY, spec.z);
      root.add(obj.group);
      cylinderEntries.push({ group: obj.group, baseY, phase: spec.phase });

      registerInteractive(obj.group, {
        id: spec.id,
        name: spec.name,
        nameVi: spec.nameVi,
        role: "Indexed institutional document silo feeding grounded RAG retrieval.",
        roleVi: "Cụm tài liệu chuẩn hóa phục vụ truy xuất RAG và trích dẫn nguồn chính xác.",
        metric: `${Math.round(spec.height * 120)} chunks`,
      });
    });

    // Horizontal green bridge connections between primary and surrounding silos
    const bridgeVerts: number[] = [];
    for (let i = 1; i < CYLINDERS.length; i++) {
      const a = CYLINDERS[0];
      const b = CYLINDERS[i];
      bridgeVerts.push(a.x, -0.6, a.z, b.x, -0.6, b.z);
    }
    root.add(new THREE.LineSegments(posGeo(bridgeVerts), lineMat(palette.accentGlow, 0.5)));

    // Orbiting green data stream trail & floating luminous particles
    const orbitPivot = new THREE.Group();
    orbitPivot.position.y = 0.2;
    orbitPivot.rotation.z = 0.12;
    root.add(orbitPivot);
    const updateTrail = createOrbitLightTrail(THREE, orbitPivot, {
      rx: 2.25,
      rz: 1.55,
      speed: 0.52,
      trailPoints: isMobile ? 14 : 22,
      arcLength: 0.9,
      glowTexture,
      isDark: palette.isDark,
    });

    const nodeCount = isMobile ? 22 : 38;
    const nodeMeta = Array.from({ length: nodeCount }, (_, i) => ({
      angle: (i / nodeCount) * Math.PI * 2,
      radius: 1.45 + (i % 4) * 0.28,
      yOffset: ((i % 7) - 3) * 0.28,
      speed: 0.18 + (i % 3) * 0.06,
    }));

    const nodePoints = new THREE.Points(
      posGeo(new Float32Array(nodeCount * 3)),
      glowDotMat(palette.accentGlow, 0.14, 0.92),
    );
    root.add(nodePoints);

    return ({ elapsed, pointerX, pointerY }: SceneUpdateState) => {
      root.rotation.y = -elapsed * 0.15 + pointerX * 0.2;
      root.rotation.x = 0.06 + pointerY * 0.08;

      for (let i = 0; i < cylinderEntries.length; i++) {
        const entry = cylinderEntries[i];
        entry.group.position.y =
          entry.baseY + Math.sin(elapsed * 0.9 + entry.phase) * 0.055;
      }

      updateTrail(elapsed);

      const attr = nodePoints.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < nodeMeta.length; i++) {
        const m = nodeMeta[i];
        const a = m.angle + elapsed * m.speed;
        const y = m.yOffset + Math.sin(elapsed * 1.1 + i) * 0.1;
        attr.setXYZ(i, Math.cos(a) * m.radius, y, Math.sin(a) * m.radius);
      }
      attr.needsUpdate = true;
    };
  }, []);

  return (
    <WireframeModel
      buildScene={buildScene}
      label="Model 02: Knowledge Database 3D wireframe"
      caption={caption}
      surfaceTone={surfaceTone}
      cameraPosition={CAMERA_POS}
      className={className}
      detail={KNOWLEDGE_DB_DETAIL}
      expandable={expandable}
    />
  );
});
