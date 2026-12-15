export type NodeType = "bachelor" | "domain" | "occupation" | "specialization";

/** Independent lifecycle state of every node on the Career Tree. */
export type NodeStatus = "idle" | "loading" | "completed" | "error" | "locked";

/** Backend job / analysis status contract. */
export type BackendAnalysisStatus =
  | "pending"
  | "processing"
  | "completed"
  | "failed"
  | "knowledge_not_available";

export type CareerErrorCode =
  | "KNOWLEDGE_NOT_AVAILABLE"
  | "TRANSCRIPT_EXTRACTION_FAILED"
  | "DOCUMENT_NOT_FOUND"
  | "PROFILE_NOT_FOUND"
  | "AI_GENERATION_FAILED"
  | "AI_TIMEOUT"
  | "RATE_LIMITED"
  | "BACKEND_UNAVAILABLE"
  | "UNKNOWN_ERROR";

export type CourseStatus = "completed" | "in_progress" | "failed" | "remaining";

export const KNOWLEDGE_NOT_AVAILABLE_MESSAGE_VI =
  "Hiện tại UAI chưa có dữ liệu Chương trình đào tạo (CTĐT) chính thức của ngành học này trong Kho Tri thức. Vì vậy, AI chưa thể phân tích chính xác tiến độ học tập và mức độ phù hợp nghề nghiệp của bạn. Vui lòng quay lại khi Nhà trường cập nhật dữ liệu CTĐT cho ngành này.";

export const KNOWLEDGE_NOT_AVAILABLE_MESSAGE_EN =
  "UAI currently does not have the official Curriculum (CTĐT) data for this major in its Knowledge Base. Therefore, AI cannot accurately analyze your academic progress or career fit yet. Please check back once the University updates the curriculum data for this major.";

export interface NamedEntityRef {
  id: string;
  name: string;
}

export interface CurriculumReference {
  curriculum_id: string;
  curriculum_version: string;
  knowledge_source_title?: string;
}

export interface AcademicCourseRecord {
  code: string;
  name: string;
  credits: number;
  status: CourseStatus;
  grade_4?: number | null;
  grade_10?: number | null;
  letter_grade?: string | null;
  semester?: string | null;
}

export interface CareerProject {
  title: string;
  description: string;
  difficulty: "beginner" | "intermediate" | "advanced";
  tech_stack: string[];
}

export interface LearningPathStep {
  step: number;
  title: string;
  detail: string;
}

export interface LearningRoadmapPhase {
  phase: string;
  focus: string;
}

export interface RecommendedResource {
  title: string;
  type?: string;
  note?: string;
  url?: string;
}

// ---------------------------------------------------------------------------
// Level 1: Academic Profile
// ---------------------------------------------------------------------------
export interface AcademicProfile {
  academic_profile_id: string;
  user_id: string;
  document_id: string;
  document_name?: string;
  status: BackendAnalysisStatus;
  faculty: NamedEntityRef | null;
  major: NamedEntityRef | null;
  curriculum: CurriculumReference | null;
  completed_courses: AcademicCourseRecord[];
  in_progress_courses: AcademicCourseRecord[];
  failed_courses: AcademicCourseRecord[];
  remaining_courses: AcademicCourseRecord[];
  completed_courses_count: number;
  total_courses_count: number;
  completed_credits: number;
  total_credits: number;
  /** Official curriculum completion progress (0-100). Distinct from fit_score. */
  completion_percentage: number;
  /** Extracted GPA (null when not present on transcript — never hardcoded). */
  gpa: number | null;
  /** Transcript extraction confidence (0-100). Distinct from fit_score. */
  extraction_confidence: number | null;
  error_code?: CareerErrorCode | null;
  error_message?: string | null;
  updated_at?: string;
}

export interface AnalyzeAcademicProfileRequest {
  document_id: string;
  faculty_hint?: string | null;
  major_hint?: string | null;
  force_regenerate?: boolean;
}

// ---------------------------------------------------------------------------
// Level 2: Career Domain
// ---------------------------------------------------------------------------
export interface PotentialOccupationRef {
  occupation_id: string;
  name: string;
  vietnamese_name?: string;
  status?: NodeStatus;
}

export interface CareerDomainAnalysis {
  domain_id: string;
  name: string;
  vietnamese_name?: string;
  icon?: string;
  description: string;
  status: NodeStatus;
  /** Career Fit Score (0-100) or null if not yet analyzed. */
  fit_score: number | null;
  /** AI evaluation confidence (0-100) or null if not yet analyzed. */
  confidence: number | null;
  reasoning?: string;
  related_courses: AcademicCourseRecord[];
  existing_skills: string[];
  skill_gaps: string[];
  potential_occupations: PotentialOccupationRef[];
  generated_at?: string;
  version?: number;
  from_cache?: boolean;
}

export interface GenerateDomainsRequest {
  academic_profile_id: string;
  domain_id?: string;
  force_regenerate?: boolean;
}

export interface GenerateDomainsResponse {
  status: BackendAnalysisStatus;
  academic_profile_id: string;
  job_id?: string;
  poll_after_ms?: number;
  from_cache?: boolean;
  version?: number;
  domains: CareerDomainAnalysis[];
  error_code?: CareerErrorCode | null;
  error_message?: string | null;
}

// ---------------------------------------------------------------------------
// Level 3: Occupation
// ---------------------------------------------------------------------------
export interface PotentialSpecializationRef {
  specialization_id: string;
  name: string;
  vietnamese_name?: string;
  status?: NodeStatus;
}

export interface CareerOccupationAnalysis {
  occupation_id: string;
  domain_id: string;
  name: string;
  vietnamese_name?: string;
  description: string;
  status: NodeStatus;
  fit_score: number | null;
  confidence: number | null;
  reasoning?: string;
  required_skills: string[];
  existing_skills: string[];
  skill_gaps: string[];
  related_courses: AcademicCourseRecord[];
  suggested_learning_path: LearningPathStep[];
  potential_specializations: PotentialSpecializationRef[];
  generated_at?: string;
  version?: number;
  from_cache?: boolean;
}

export interface GenerateOccupationsRequest {
  academic_profile_id: string;
  domain_id: string;
  occupation_id?: string;
  force_regenerate?: boolean;
}

export interface GenerateOccupationsResponse {
  status: BackendAnalysisStatus;
  academic_profile_id: string;
  domain_id: string;
  job_id?: string;
  poll_after_ms?: number;
  from_cache?: boolean;
  version?: number;
  occupations: CareerOccupationAnalysis[];
  error_code?: CareerErrorCode | null;
  error_message?: string | null;
}

// ---------------------------------------------------------------------------
// Level 4: Specialization
// ---------------------------------------------------------------------------
export interface CareerSpecializationAnalysis {
  specialization_id: string;
  domain_id: string;
  occupation_id: string;
  name: string;
  vietnamese_name?: string;
  description: string;
  status: NodeStatus;
  fit_score: number | null;
  confidence: number | null;
  reasoning?: string;
  required_technologies: string[];
  required_skills: string[];
  skill_gaps: string[];
  suggested_projects: CareerProject[];
  learning_roadmap: LearningRoadmapPhase[];
  recommended_resources: RecommendedResource[];
  generated_at?: string;
  version?: number;
  from_cache?: boolean;
}

export interface GenerateSpecializationsRequest {
  academic_profile_id: string;
  domain_id: string;
  occupation_id: string;
  specialization_id?: string;
  force_regenerate?: boolean;
}

export interface GenerateSpecializationsResponse {
  status: BackendAnalysisStatus;
  academic_profile_id: string;
  domain_id: string;
  occupation_id: string;
  job_id?: string;
  poll_after_ms?: number;
  from_cache?: boolean;
  version?: number;
  specializations: CareerSpecializationAnalysis[];
  error_code?: CareerErrorCode | null;
  error_message?: string | null;
}

// ---------------------------------------------------------------------------
// Async Job Polling & Latest Profile Snapshot
// ---------------------------------------------------------------------------
export interface CareerJobStatusResponse<T = unknown> {
  job_id: string;
  job_type: "academic_profile" | "domain" | "occupation" | "specialization";
  status: BackendAnalysisStatus;
  progress_percent?: number;
  stage_message?: string;
  result?: T;
  error_code?: CareerErrorCode | null;
  error_message?: string | null;
  updated_at?: string;
}

export interface LatestAcademicProfileResponse {
  profile: AcademicProfile | null;
  cached_domains?: CareerDomainAnalysis[];
}

// ---------------------------------------------------------------------------
// Radial Graph Rendering Models
// ---------------------------------------------------------------------------
export interface CareerNode {
  id: string;
  name: string;
  vietnameseName?: string;
  type: NodeType;
  layer: 1 | 2 | 3 | 4;
  status: NodeStatus;
  domainId?: string;
  occupationId?: string;
  icon?: string;
  description?: string;

  // Coordinates in radial graph
  x: number;
  y: number;

  // Real metrics (null when not yet analyzed — never hardcoded!)
  fitScore: number | null;
  completionPercentage: number | null;
  confidence: number | null;

  // Error details for independent per-node retry
  errorCode?: CareerErrorCode | null;
  errorMessage?: string | null;

  // Typed AI payloads per layer
  academicProfile?: AcademicProfile | null;
  domainAnalysis?: CareerDomainAnalysis | null;
  occupationAnalysis?: CareerOccupationAnalysis | null;
  specializationAnalysis?: CareerSpecializationAnalysis | null;
}

export interface CareerEdge {
  id: string;
  source: string;
  target: string;
  status: NodeStatus;
  /** Progress/fit percentage (0-100) only when target/source has real data. */
  progressPercent: number | null;
  isSelected?: boolean;
}

export interface SelectedCareerState {
  facultyId: string | null;
  majorId: string | null;
  domainId: string | null;
  occupationId: string | null;
  specializationId: string | null;
}
