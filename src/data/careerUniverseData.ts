/**
 * Standard reference directory for Phuong Dong University Faculties, Majors,
 * and top-level Career Domain taxonomy.
 *
 * IMPORTANT:
 * - This file contains ONLY static directory metadata (labels & icons).
 * - It contains ZERO hardcoded student completion stats, ZERO hardcoded GPA,
 *   ZERO hardcoded `completed: true` courses, and ZERO hardcoded fit scores.
 * - Official Curriculum (CTĐT) availability and all personal career evaluations
 *   are strictly determined by the Backend Knowledge Base & AI services.
 */

export interface DomainDirectoryEntry {
  id: string;
  name: string;
  vietnameseName: string;
  icon: string;
  description: string;
}

export const DEFAULT_DOMAIN_DIRECTORY: readonly DomainDirectoryEntry[] = [
  {
    id: "domain-se",
    name: "Software Engineering",
    vietnameseName: "Kỹ nghệ Phần mềm",
    icon: "Code2",
    description: "Thiết kế, xây dựng, kiểm thử và bảo trì hệ thống phần mềm.",
  },
  {
    id: "domain-data-ai",
    name: "Data & Artificial Intelligence",
    vietnameseName: "Dữ liệu & Trí tuệ Nhân tạo",
    icon: "BrainCircuit",
    description: "Khai thác dữ liệu, học máy và hệ thống trí tuệ nhân tạo.",
  },
  {
    id: "domain-business-product",
    name: "Business & Product",
    vietnameseName: "Phân tích Nghiệp vụ & Sản phẩm",
    icon: "Briefcase",
    description: "Phân tích yêu cầu nghiệp vụ và quản trị sản phẩm công nghệ.",
  },
  {
    id: "domain-cybersecurity",
    name: "Cybersecurity",
    vietnameseName: "An toàn Thông tin",
    icon: "ShieldCheck",
    description: "Bảo mật hệ thống, mạng và ứng dụng.",
  },
  {
    id: "domain-cloud-infra",
    name: "Infrastructure, Cloud & Network",
    vietnameseName: "Hạ tầng, Đám mây & Mạng",
    icon: "Cloud",
    description: "Vận hành hạ tầng, điện toán đám mây và DevOps.",
  },
  {
    id: "domain-ui-ux",
    name: "UI/UX & Digital Design",
    vietnameseName: "Thiết kế UI/UX & Sản phẩm số",
    icon: "Palette",
    description: "Nghiên cứu trải nghiệm người dùng và thiết kế giao diện.",
  },
  {
    id: "domain-qa-testing",
    name: "Software Testing & QA",
    vietnameseName: "Kiểm thử & Đảm bảo Chất lượng",
    icon: "CheckCircle2",
    description: "Kiểm thử phần mềm thủ công, tự động và đảm bảo chất lượng.",
  },
  {
    id: "domain-it-ops",
    name: "IT Operations & Consulting",
    vietnameseName: "Vận hành CNTT & Tư vấn",
    icon: "Headphones",
    description: "Quản trị hệ thống thông tin và tư vấn giải pháp công nghệ.",
  },
  {
    id: "domain-research-edu",
    name: "Research & Education",
    vietnameseName: "Nghiên cứu & Giảng dạy",
    icon: "GraduationCap",
    description: "Nghiên cứu khoa học máy tính và giảng dạy học thuật.",
  },
] as const;

export interface MajorInfo {
  id: string;
  name: string;
}

export interface FacultyInfo {
  id: string;
  name: string;
  domainGroups: string;
  majors: MajorInfo[];
}

/**
 * Full directory of Phuong Dong University Faculties & Majors.
 * Availability of official Curriculum (CTĐT) is validated dynamically by the
 * Backend Knowledge Base — never hardcoded as locked/unlocked in Frontend.
 */
export const FACULTIES_DATA: FacultyInfo[] = [
  {
    id: "cns-tt",
    name: "Khoa Công nghệ số – Truyền thông",
    domainGroups: "CNTT, AI, truyền thông, thương mại điện tử, kinh doanh số",
    majors: [
      { id: "cntt", name: "Công nghệ thông tin" },
      { id: "ttdpt", name: "Truyền thông đa phương tiện" },
      { id: "mkt-so", name: "Marketing số" },
      { id: "qhcc", name: "Quan hệ công chúng" },
      { id: "cntt-nhat", name: "Công nghệ thông tin tăng cường tiếng Nhật" },
      { id: "ai", name: "Trí tuệ nhân tạo" },
      { id: "logistics", name: "Logistics và Quản lý chuỗi cung ứng" },
      { id: "tmdt", name: "Thương mại điện tử" },
      { id: "kds", name: "Kinh doanh số" },
    ],
  },
  {
    id: "cn-kt",
    name: "Khoa Công nghệ – Kĩ thuật",
    domainGroups: "Điện – điện tử, cơ điện tử, ô tô",
    majors: [
      { id: "cnkt-ddt", name: "Công nghệ kỹ thuật Điện – Điện tử" },
      { id: "htd", name: "Hệ thống điện" },
      { id: "tdh", name: "Tự động hóa" },
      { id: "cnkt-cdt", name: "Công nghệ kỹ thuật Cơ điện tử" },
      { id: "cnkt-oto", name: "Công nghệ kỹ thuật ô tô" },
    ],
  },
  {
    id: "kt-ct",
    name: "Khoa Kiến trúc – Công trình",
    domainGroups: "Kiến trúc, xây dựng, kinh tế xây dựng",
    majors: [
      { id: "kt", name: "Kiến trúc" },
      { id: "kt-ct-major", name: "Kiến trúc công trình" },
      { id: "kt-nt", name: "Kiến trúc nội thất" },
      { id: "kt-pd", name: "Kiến trúc Phương Đông" },
      { id: "kt-xd", name: "Kinh tế xây dựng" },
      { id: "kt-qlxd", name: "Kinh tế và Quản lý xây dựng" },
      { id: "qldaxd", name: "Quản lý dự án xây dựng" },
      { id: "ktxd", name: "Kỹ thuật xây dựng" },
      { id: "qlpt-dt-bds", name: "Quản lý phát triển đô thị và bất động sản" },
    ],
  },
  {
    id: "kt-qtkd",
    name: "Khoa Kinh tế – Quản trị kinh doanh",
    domainGroups: "Kinh doanh, tài chính, kế toán, quản trị, du lịch",
    majors: [
      { id: "ketoan", name: "Kế toán" },
      { id: "qtkd", name: "Quản trị kinh doanh" },
      { id: "tcnh", name: "Tài chính – Ngân hàng" },
      { id: "qtvp", name: "Quản trị văn phòng" },
      { id: "kdtm", name: "Kinh doanh thương mại" },
      { id: "qtnl", name: "Quản trị nhân lực" },
      { id: "qtks", name: "Quản trị khách sạn" },
      { id: "qtdldlh", name: "Quản trị dịch vụ du lịch và lữ hành" },
      { id: "hddl", name: "Hướng dẫn du lịch" },
    ],
  },
  {
    id: "nn",
    name: "Khoa Ngoại ngữ",
    domainGroups: "Anh, Trung, Nhật, văn học, giáo dục",
    majors: [
      { id: "nntq", name: "Ngôn ngữ Trung Quốc" },
      { id: "nntq-db", name: "Chương trình Ngôn ngữ Trung Quốc đặc biệt" },
      { id: "nna", name: "Ngôn ngữ Anh" },
      { id: "nnn", name: "Ngôn ngữ Nhật" },
      { id: "vanhoc", name: "Văn học" },
      { id: "tv-vhvn", name: "Tiếng Việt và Văn hóa Việt Nam" },
      { id: "cngd", name: "Công nghệ giáo dục" },
    ],
  },
  {
    id: "nn-vh-hq",
    name: "Khoa Ngôn ngữ và Văn hóa Hàn Quốc",
    domainGroups: "Ngôn ngữ Hàn Quốc",
    majors: [{ id: "nnhq", name: "Ngôn ngữ Hàn Quốc" }],
  },
];
