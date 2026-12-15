import {
  GraduationCap,
  Code2,
  Briefcase,
  CheckCircle2,
  BookOpen,
  FolderGit2,
  AlertTriangle,
  Sparkles,
  Target,
  Trophy,
  RefreshCw,
  Loader2,
  Lock,
  Compass,
  Clock,
  XCircle,
  ExternalLink,
  ShieldCheck,
} from "lucide-react";
import type {
  AcademicCourseRecord,
  CareerNode,
} from "../../types/careerUniverse";
import { useLanguage } from "../../contexts/LanguageContext";
import { Dialog, DialogContent } from "../ui/dialog";

interface NodeDetailModalProps {
  node: CareerNode | null;
  isOpen: boolean;
  onClose: () => void;
  onRetry?: (node: CareerNode) => void;
  onRegenerate?: (node: CareerNode) => void;
  onExploreChild?: (level: "occupation" | "specialization", id: string) => void;
}

function CourseStatusBadge({
  status,
  isEn,
}: {
  status: AcademicCourseRecord["status"];
  isEn: boolean;
}) {
  const styles: Record<AcademicCourseRecord["status"], { cls: string; label: string }> = {
    completed: {
      cls: "bg-brand-soft text-brand-text",
      label: isEn ? "Completed" : "Đã đạt",
    },
    in_progress: {
      cls: "bg-blue-500/10 text-blue-700 dark:text-blue-400",
      label: isEn ? "In progress" : "Đang học",
    },
    failed: {
      cls: "bg-destructive/15 text-destructive",
      label: isEn ? "Failed" : "Chưa đạt",
    },
    remaining: {
      cls: "bg-muted text-muted-foreground",
      label: isEn ? "Remaining" : "Chưa học",
    },
  };
  const item = styles[status];
  return (
    <span className={`font-mono text-[10px] font-semibold px-2 py-0.5 rounded shrink-0 ${item.cls}`}>
      {item.label}
    </span>
  );
}

function CourseList({
  courses,
  isEn,
}: {
  courses: AcademicCourseRecord[];
  isEn: boolean;
}) {
  if (!courses || courses.length === 0) return null;
  return (
    <div className="divide-y divide-border rounded-xl border border-border bg-background overflow-hidden">
      {courses.map((c) => (
        <div key={`${c.code}-${c.status}`} className="flex items-center justify-between gap-2 p-2.5">
          <div className="flex items-center gap-2 min-w-0">
            {c.status === "completed" ? (
              <CheckCircle2 className="size-4 text-brand-bright shrink-0" />
            ) : c.status === "in_progress" ? (
              <Clock className="size-4 text-blue-500 shrink-0" />
            ) : c.status === "failed" ? (
              <XCircle className="size-4 text-destructive shrink-0" />
            ) : (
              <div className="size-4 rounded-full border border-dashed border-muted-foreground shrink-0" />
            )}
            <div className="min-w-0">
              <span className="font-semibold text-foreground text-[11px] block truncate">
                {c.code} - {c.name}
              </span>
              <span className="text-[10px] text-muted-foreground block">
                {c.credits} {isEn ? "credits" : "tín chỉ"}
                {c.grade_4 !== null && c.grade_4 !== undefined && ` · GPA ${c.grade_4.toFixed(2)}`}
                {c.letter_grade ? ` (${c.letter_grade})` : ""}
              </span>
            </div>
          </div>
          <CourseStatusBadge status={c.status} isEn={isEn} />
        </div>
      ))}
    </div>
  );
}

function FitAndConfidenceCard({
  fitScore,
  confidence,
  reasoning,
  description,
  isEn,
}: {
  fitScore: number | null;
  confidence: number | null;
  reasoning?: string;
  description?: string;
  isEn: boolean;
}) {
  return (
    <div className="rounded-xl border border-border bg-background p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-bold text-sm text-foreground flex items-center gap-2">
          <Target className="size-4 text-brand-bright shrink-0" />
          {isEn ? "Career Fit Evaluation" : "Đánh Giá Độ Phù Hợp Nghề Nghiệp"}
        </span>
        <div className="flex items-center gap-1.5">
          {fitScore !== null && (
            <span className="font-mono text-xs font-extrabold text-brand-text bg-brand-soft px-2.5 py-0.5 rounded-full">
              {isEn ? "Fit" : "Phù hợp"}: {Math.round(fitScore)}%
            </span>
          )}
          {confidence !== null && (
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
              <ShieldCheck className="size-3" />
              {isEn ? "Confidence" : "Độ tin cậy"}: {Math.round(confidence)}%
            </span>
          )}
        </div>
      </div>

      {fitScore !== null && (
        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full bg-brand-bright rounded-full transition-all duration-500"
            style={{ width: `${Math.max(0, Math.min(100, fitScore))}%` }}
          />
        </div>
      )}

      {description && (
        <p className="text-[11px] text-fg-secondary leading-relaxed">{description}</p>
      )}

      {reasoning && (
        <div className="rounded-lg border border-brand/20 bg-brand-soft/30 p-3 text-[11px] text-foreground leading-relaxed">
          <span className="font-bold text-brand-text block mb-1">
            {isEn ? "AI Evidence & Reasoning:" : "Căn cứ đánh giá của AI:"}
          </span>
          {reasoning}
        </div>
      )}
    </div>
  );
}

export function NodeDetailModal({
  node,
  isOpen,
  onClose,
  onRetry,
  onRegenerate,
  onExploreChild,
}: NodeDetailModalProps) {
  const { language } = useLanguage();
  const isEn = language === "en";

  if (!node) return null;

  const isBachelor = node.type === "bachelor";
  const isDomain = node.type === "domain";
  const isOccupation = node.type === "occupation";
  const isSpecialization = node.type === "specialization";

  const nodeTitle = !isEn && node.vietnameseName ? node.vietnameseName : node.name;

  const layerLabel =
    node.layer === 1
      ? isEn
        ? "Level 1 • Academic Profile"
        : "Tầng 1 • Hồ sơ Học tập"
      : node.layer === 2
        ? isEn
          ? "Level 2 • Career Domain"
          : "Tầng 2 • Nhóm Nghề nghiệp"
        : node.layer === 3
          ? isEn
            ? "Level 3 • Occupation"
            : "Tầng 3 • Nghề nghiệp Cụ thể"
          : isEn
            ? "Level 4 • Specialization"
            : "Tầng 4 • Chuyên môn Sâu";

  const profile = node.academicProfile;
  const domain = node.domainAnalysis;
  const occupation = node.occupationAnalysis;
  const spec = node.specializationAnalysis;

  const canRegenerate = node.status === "completed" && Boolean(onRegenerate);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="w-[calc(100vw-1.5rem)] max-w-2xl max-h-[88dvh] overflow-hidden flex flex-col p-0 rounded-2xl border border-border bg-surface shadow-2xl">
        {/* Header Bar */}
        <div className="flex shrink-0 items-start justify-between border-b border-border p-4 sm:p-5 pr-12 bg-background">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex size-10 sm:size-11 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
              {isBachelor ? (
                <GraduationCap className="size-5 sm:size-6" />
              ) : isDomain ? (
                <Briefcase className="size-5 sm:size-6" />
              ) : isOccupation ? (
                <Code2 className="size-5 sm:size-6" />
              ) : (
                <Sparkles className="size-5 sm:size-6" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span className="font-mono text-[10px] uppercase font-semibold text-brand-text bg-brand-soft px-2 py-0.5 rounded-full">
                  {layerLabel}
                </span>
              </div>
              <h2 className="text-base sm:text-lg font-extrabold text-foreground mt-0.5 break-words">
                {nodeTitle}
              </h2>
            </div>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 space-y-4 sm:space-y-5 text-xs [scrollbar-width:thin]">
          {/* State: Loading */}
          {node.status === "loading" && (
            <div className="flex flex-col items-center justify-center py-10 text-center gap-3">
              <Loader2 className="size-8 animate-spin text-brand-text" />
              <p className="text-sm font-semibold text-foreground">
                {isBachelor
                  ? isEn
                    ? "Analyzing transcript..."
                    : "Đang phân tích bảng điểm..."
                  : isEn
                    ? "AI is analyzing this career node..."
                    : "AI đang phân tích mục nghề nghiệp này..."}
              </p>
            </div>
          )}

          {/* State: Locked */}
          {node.status === "locked" && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 flex items-start gap-3">
              <Lock className="size-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="font-bold text-sm text-foreground">
                  {isEn ? "Exploration Locked" : "Chưa đủ điều kiện khám phá"}
                </h3>
                <p className="text-xs text-fg-secondary leading-relaxed">
                  {node.errorMessage ||
                    (isEn
                      ? "Please upload and analyze a valid academic transcript with official curriculum data first."
                      : "Vui lòng tải lên và phân tích bảng điểm thuộc ngành đã có CTĐT chính thức trong Kho Tri thức trước khi khám phá.")}
                </p>
              </div>
            </div>
          )}

          {/* State: Error */}
          {node.status === "error" && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 space-y-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="size-5 text-destructive shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <h3 className="font-bold text-sm text-destructive">
                    {isEn ? "AI Analysis Failed" : "Phân tích AI thất bại"}
                  </h3>
                  <p className="text-xs text-fg-secondary leading-relaxed">
                    {node.errorMessage ||
                      (isEn
                        ? "Unable to complete analysis for this node."
                        : "Không thể hoàn tất phân tích cho mục này.")}
                  </p>
                </div>
              </div>
              {onRetry && (
                <button
                  type="button"
                  onClick={() => onRetry(node)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-brand px-4 py-2 text-xs font-semibold text-brand-foreground hover:bg-brand-hover cursor-pointer"
                >
                  <RefreshCw className="size-3.5" />
                  {isEn ? "Retry analysis" : "Thử phân tích lại"}
                </button>
              )}
            </div>
          )}

          {/* LEVEL 1: ACADEMIC PROFILE */}
          {node.status === "completed" && isBachelor && profile && (
            <div className="space-y-4">
              <div className="rounded-xl border border-border bg-background p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-sm text-foreground flex items-center gap-2">
                    <Trophy className="size-4 text-brand-bright" />
                    {isEn ? "Official Curriculum Progress" : "Tiến Độ Hoàn Thành CTĐT Chính Thức"}
                  </h3>
                  {profile.curriculum && (
                    <span className="font-mono text-[10px] text-muted-foreground bg-muted px-2 py-0.5 rounded">
                      {profile.curriculum.curriculum_id} (v{profile.curriculum.curriculum_version})
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="rounded-lg bg-brand-soft/40 p-2.5 text-center border border-brand/20">
                    <span className="text-[10px] text-brand-text block">
                      {isEn ? "Courses" : "Số môn"}
                    </span>
                    <span className="text-sm sm:text-base font-extrabold text-brand-text">
                      {profile.completed_courses_count}/{profile.total_courses_count}
                    </span>
                  </div>
                  <div className="rounded-lg bg-surface p-2.5 text-center border border-border">
                    <span className="text-[10px] text-muted-foreground block">
                      {isEn ? "Credits" : "Tín chỉ"}
                    </span>
                    <span className="text-sm sm:text-base font-extrabold text-foreground">
                      {profile.completed_credits}/{profile.total_credits}
                    </span>
                  </div>
                  <div className="rounded-lg bg-surface p-2.5 text-center border border-border">
                    <span className="text-[10px] text-muted-foreground block">GPA</span>
                    <span className="text-sm sm:text-base font-extrabold text-foreground">
                      {profile.gpa !== null && profile.gpa !== undefined
                        ? `${profile.gpa.toFixed(2)} / 4.0`
                        : "—"}
                    </span>
                  </div>
                  <div className="rounded-lg bg-surface p-2.5 text-center border border-border">
                    <span className="text-[10px] text-muted-foreground block">
                      {isEn ? "Extraction Conf." : "Độ tin cậy"}
                    </span>
                    <span className="text-sm sm:text-base font-extrabold text-foreground">
                      {profile.extraction_confidence !== null
                        ? `${Math.round(profile.extraction_confidence)}%`
                        : "—"}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 pt-1">
                  <div className="flex justify-between text-[11px] font-semibold">
                    <span className="text-muted-foreground">
                      {isEn ? "Completion Percentage" : "Phần trăm hoàn thành CTĐT"}
                    </span>
                    <span className="text-brand-text font-mono font-bold">
                      {profile.completion_percentage.toFixed(2)}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full bg-brand rounded-full transition-all duration-700"
                      style={{ width: `${Math.max(0, Math.min(100, profile.completion_percentage))}%` }}
                    />
                  </div>
                </div>
              </div>

              {profile.completed_courses.length > 0 && (
                <div className="space-y-2">
                  <span className="font-bold text-foreground block">
                    {isEn ? "Completed Courses" : "Học phần đã đạt"} ({profile.completed_courses.length})
                  </span>
                  <CourseList courses={profile.completed_courses} isEn={isEn} />
                </div>
              )}

              {profile.in_progress_courses.length > 0 && (
                <div className="space-y-2">
                  <span className="font-bold text-foreground block">
                    {isEn ? "In-Progress Courses" : "Học phần đang học"} ({profile.in_progress_courses.length})
                  </span>
                  <CourseList courses={profile.in_progress_courses} isEn={isEn} />
                </div>
              )}

              {profile.failed_courses.length > 0 && (
                <div className="space-y-2">
                  <span className="font-bold text-destructive block">
                    {isEn ? "Failed Courses" : "Học phần chưa đạt"} ({profile.failed_courses.length})
                  </span>
                  <CourseList courses={profile.failed_courses} isEn={isEn} />
                </div>
              )}

              {profile.remaining_courses.length > 0 && (
                <div className="space-y-2">
                  <span className="font-bold text-muted-foreground block">
                    {isEn ? "Remaining Courses" : "Học phần chưa học"} ({profile.remaining_courses.length})
                  </span>
                  <CourseList courses={profile.remaining_courses.slice(0, 12)} isEn={isEn} />
                </div>
              )}
            </div>
          )}

          {/* LEVEL 2: CAREER DOMAIN */}
          {node.status === "completed" && isDomain && domain && (
            <div className="space-y-4">
              <FitAndConfidenceCard
                fitScore={domain.fit_score}
                confidence={domain.confidence}
                reasoning={domain.reasoning}
                description={domain.description}
                isEn={isEn}
              />

              {domain.existing_skills.length > 0 && (
                <div className="rounded-xl border border-border bg-background p-3 space-y-2">
                  <span className="font-bold text-brand-text text-[11px] block">
                    {isEn ? "Existing Skills" : "Kỹ năng hiện có"}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {domain.existing_skills.map((s) => (
                      <span
                        key={s}
                        className="rounded bg-brand-soft text-brand-text px-2 py-0.5 text-[10px] font-medium"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {domain.related_courses.length > 0 && (
                <div className="space-y-2">
                  <span className="font-bold text-foreground flex items-center gap-1.5">
                    <BookOpen className="size-3.5 text-brand-text" />
                    {isEn ? "Related Courses" : "Các môn học liên quan"}
                  </span>
                  <CourseList courses={domain.related_courses} isEn={isEn} />
                </div>
              )}

              {domain.skill_gaps.length > 0 && (
                <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 space-y-1.5">
                  <span className="font-bold text-amber-700 dark:text-amber-400 text-xs flex items-center gap-1.5">
                    <AlertTriangle className="size-3.5" />
                    {isEn ? "Skill Gaps" : "Lỗ hổng kỹ năng (Skill Gaps)"}
                  </span>
                  <ul className="list-disc list-inside space-y-1 text-[11px] text-fg-secondary">
                    {domain.skill_gaps.map((gap) => (
                      <li key={gap}>{gap}</li>
                    ))}
                  </ul>
                </div>
              )}

              {domain.potential_occupations.length > 0 && (
                <div className="space-y-2">
                  <span className="font-bold text-foreground block">
                    {isEn ? "Potential Occupations in this Domain" : "Các nghề nghiệp tiềm năng thuộc nhóm này"}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {domain.potential_occupations.map((occ) => (
                      <button
                        key={occ.occupation_id}
                        type="button"
                        onClick={() => {
                          onClose();
                          onExploreChild?.("occupation", occ.occupation_id);
                        }}
                        className="rounded-lg border border-border bg-background px-3 py-1.5 text-[11px] font-semibold text-foreground hover:border-brand hover:text-brand-text transition-colors cursor-pointer"
                      >
                        {!isEn && occ.vietnamese_name ? occ.vietnamese_name : occ.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* LEVEL 3: OCCUPATION */}
          {node.status === "completed" && isOccupation && occupation && (
            <div className="space-y-4">
              <FitAndConfidenceCard
                fitScore={occupation.fit_score}
                confidence={occupation.confidence}
                reasoning={occupation.reasoning}
                description={occupation.description}
                isEn={isEn}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {occupation.required_skills.length > 0 && (
                  <div className="rounded-xl border border-border bg-background p-3 space-y-2">
                    <span className="font-bold text-foreground text-[11px] block">
                      {isEn ? "Required Skills" : "Kỹ năng Yêu cầu"}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {occupation.required_skills.map((s) => (
                        <span
                          key={s}
                          className="rounded bg-muted text-foreground px-2 py-0.5 text-[10px] font-medium"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {occupation.existing_skills.length > 0 && (
                  <div className="rounded-xl border border-border bg-background p-3 space-y-2">
                    <span className="font-bold text-brand-text text-[11px] block">
                      {isEn ? "Existing Skills" : "Kỹ năng Hiện có"}
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {occupation.existing_skills.map((s) => (
                        <span
                          key={s}
                          className="rounded bg-brand-soft text-brand-text px-2 py-0.5 text-[10px] font-medium"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {occupation.related_courses.length > 0 && (
                <div className="space-y-2">
                  <span className="font-bold text-foreground flex items-center gap-1.5">
                    <BookOpen className="size-3.5 text-brand-text" />
                    {isEn ? "Related Courses" : "Môn học liên quan"}
                  </span>
                  <CourseList courses={occupation.related_courses} isEn={isEn} />
                </div>
              )}

              {occupation.suggested_learning_path.length > 0 && (
                <div className="space-y-2">
                  <span className="font-bold text-foreground flex items-center gap-1.5">
                    <Compass className="size-3.5 text-brand-text" />
                    {isEn ? "Suggested Learning Path" : "Lộ trình học tập đề xuất"}
                  </span>
                  <div className="space-y-2">
                    {occupation.suggested_learning_path.map((step) => (
                      <div
                        key={step.step}
                        className="rounded-xl border border-border bg-background p-3 flex items-start gap-2.5"
                      >
                        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-soft font-mono text-[10px] font-bold text-brand-text">
                          {step.step}
                        </span>
                        <div className="min-w-0">
                          <h4 className="font-bold text-foreground text-xs">{step.title}</h4>
                          <p className="text-[11px] text-fg-secondary mt-0.5 leading-relaxed">
                            {step.detail}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {occupation.skill_gaps.length > 0 && (
                <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 space-y-1.5">
                  <span className="font-bold text-amber-700 dark:text-amber-400 text-xs flex items-center gap-1.5">
                    <AlertTriangle className="size-3.5" />
                    {isEn ? "Skill Gaps" : "Lỗ hổng kỹ năng cần bổ sung"}
                  </span>
                  <ul className="list-disc list-inside space-y-1 text-[11px] text-fg-secondary">
                    {occupation.skill_gaps.map((gap) => (
                      <li key={gap}>{gap}</li>
                    ))}
                  </ul>
                </div>
              )}

              {occupation.potential_specializations.length > 0 && (
                <div className="space-y-2">
                  <span className="font-bold text-foreground block">
                    {isEn ? "Specializations" : "Các chuyên môn sâu"}
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {occupation.potential_specializations.map((sp) => (
                      <button
                        key={sp.specialization_id}
                        type="button"
                        onClick={() => {
                          onClose();
                          onExploreChild?.("specialization", sp.specialization_id);
                        }}
                        className="rounded-lg border border-border bg-background px-3 py-1.5 text-[11px] font-semibold text-foreground hover:border-brand hover:text-brand-text transition-colors cursor-pointer"
                      >
                        {!isEn && sp.vietnamese_name ? sp.vietnamese_name : sp.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* LEVEL 4: SPECIALIZATION */}
          {node.status === "completed" && isSpecialization && spec && (
            <div className="space-y-4">
              <FitAndConfidenceCard
                fitScore={spec.fit_score}
                confidence={spec.confidence}
                reasoning={spec.reasoning}
                description={spec.description}
                isEn={isEn}
              />

              {spec.required_technologies.length > 0 && (
                <div className="space-y-2">
                  <span className="font-bold text-foreground block">
                    {isEn ? "Required Technologies" : "Công nghệ trọng tâm"}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {spec.required_technologies.map((tech) => (
                      <span
                        key={tech}
                        className="rounded-md border border-border bg-background px-2.5 py-1 text-[11px] font-mono font-medium text-foreground"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {spec.required_skills.length > 0 && (
                <div className="rounded-xl border border-border bg-background p-3 space-y-2">
                  <span className="font-bold text-brand-text text-[11px] block">
                    {isEn ? "Required Core Skills" : "Kỹ năng chuyên sâu"}
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {spec.required_skills.map((s) => (
                      <span
                        key={s}
                        className="rounded bg-brand-soft text-brand-text px-2 py-0.5 text-[10px] font-medium"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {spec.suggested_projects.length > 0 && (
                <div className="space-y-2">
                  <span className="font-bold text-foreground flex items-center gap-1.5">
                    <FolderGit2 className="size-3.5 text-brand-text" />
                    {isEn ? "Suggested Projects" : "Dự án thực hành đề xuất"}
                  </span>
                  <div className="space-y-2">
                    {spec.suggested_projects.map((p) => (
                      <div
                        key={p.title}
                        className="rounded-xl border border-border bg-background p-3 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="font-bold text-xs text-foreground">{p.title}</h4>
                          <span className="font-mono text-[9px] uppercase px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                            {p.difficulty}
                          </span>
                        </div>
                        <p className="text-[11px] text-fg-secondary leading-relaxed">
                          {p.description}
                        </p>
                        <div className="flex flex-wrap gap-1 pt-1">
                          {p.tech_stack.map((tech) => (
                            <span
                              key={tech}
                              className="rounded bg-brand-soft/60 px-1.5 py-0.5 text-[9px] font-mono text-brand-text"
                            >
                              {tech}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {spec.learning_roadmap.length > 0 && (
                <div className="space-y-2">
                  <span className="font-bold text-foreground flex items-center gap-1.5">
                    <Compass className="size-3.5 text-brand-text" />
                    {isEn ? "Learning Roadmap" : "Lộ trình phát triển"}
                  </span>
                  <div className="space-y-2">
                    {spec.learning_roadmap.map((phase) => (
                      <div
                        key={phase.phase}
                        className="rounded-xl border border-border bg-background p-3"
                      >
                        <span className="font-bold text-brand-text text-[11px] block">
                          {phase.phase}
                        </span>
                        <p className="text-[11px] text-fg-secondary mt-0.5 leading-relaxed">
                          {phase.focus}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {spec.recommended_resources.length > 0 && (
                <div className="space-y-2">
                  <span className="font-bold text-foreground flex items-center gap-1.5">
                    <BookOpen className="size-3.5 text-brand-text" />
                    {isEn ? "Recommended Knowledge & Resources" : "Tài liệu & kiến thức đề xuất"}
                  </span>
                  <div className="divide-y divide-border rounded-xl border border-border bg-background overflow-hidden">
                    {spec.recommended_resources.map((res) => (
                      <div key={res.title} className="p-2.5 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-semibold text-foreground text-[11px] block">
                            {res.title}
                          </span>
                          {res.note && (
                            <span className="text-[10px] text-muted-foreground block mt-0.5">
                              {res.note}
                            </span>
                          )}
                        </div>
                        {res.url && (
                          <a
                            href={res.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="shrink-0 text-brand-text hover:underline inline-flex items-center gap-1 text-[10px]"
                          >
                            <ExternalLink className="size-3" />
                          </a>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {spec.skill_gaps.length > 0 && (
                <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 space-y-1.5">
                  <span className="font-bold text-amber-700 dark:text-amber-400 text-xs flex items-center gap-1.5">
                    <AlertTriangle className="size-3.5" />
                    {isEn ? "Skill Gaps" : "Lỗ hổng kỹ năng"}
                  </span>
                  <ul className="list-disc list-inside space-y-1 text-[11px] text-fg-secondary">
                    {spec.skill_gaps.map((gap) => (
                      <li key={gap}>{gap}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border px-4 sm:px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-surface/50">
          <div>
            {canRegenerate && (
              <button
                type="button"
                onClick={() => onRegenerate?.(node)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium text-fg-secondary hover:bg-hover hover:text-foreground transition-colors cursor-pointer"
              >
                <RefreshCw className="size-3.5" />
                {isEn ? "Regenerate AI" : "Phân tích lại"}
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 sm:min-h-9 rounded-xl border border-border bg-background px-5 py-2 text-xs font-semibold text-foreground hover:bg-hover transition-colors cursor-pointer"
          >
            {isEn ? "Close" : "Đóng"}
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
