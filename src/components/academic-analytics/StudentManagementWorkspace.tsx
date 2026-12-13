import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "../../contexts/AuthContext";
import { getDefaultWeekPeriod } from "../../lib/periodUtils";
import {
  academicAnalyticsService,
  type IAcademicAnalyticsService,
} from "../../services/academic-analytics.service";
import {
  studentService,
  type IStudentService,
} from "../../services/student.service";
import {
  teacherService,
  type ITeacherService,
} from "../../services/teacher.service";
import type {
  AnalysisMode,
  AnalysisPeriod,
  AnalyzedIssue,
  ConversationAnalysisResponse,
  DataLoadStatus,
  NarrativeAnalysisResponse,
} from "../../types/academic-analytics";
import type { Student, StudentStatus } from "../../types/student";
import type { ResolvedTeacherProfile } from "../../types/teacher";
import { AIAnalysisPanel } from "./AIAnalysisPanel";
import { IssueDetailPanel } from "./IssueDetailPanel";
import { StudentDetailPanel } from "./StudentDetailPanel";
import { StudentListPanel } from "./StudentListPanel";
import { TeacherHeader } from "./TeacherHeader";

export interface StudentManagementServices {
  teacher?: ITeacherService;
  student?: IStudentService;
  analytics?: IAcademicAnalyticsService;
}

export function StudentManagementWorkspace({
  services,
}: {
  services?: StudentManagementServices;
}) {
  const { user } = useAuth();
  const resolvedTeacherService = services?.teacher ?? teacherService;
  const resolvedStudentService = services?.student ?? studentService;
  const resolvedAnalyticsService =
    services?.analytics ?? academicAnalyticsService;

  // Teacher identity & assigned classes
  const [teacher, setTeacher] = useState<ResolvedTeacherProfile | null>(null);
  const [loadingTeacher, setLoadingTeacher] = useState(true);
  const [selectedClassId, setSelectedClassId] = useState<string>("");

  // Shared analysis time period (defaults to current week)
  const [period, setPeriod] = useState<AnalysisPeriod>(() =>
    getDefaultWeekPeriod(),
  );

  // Left Panel (2/6): Student list state
  const [students, setStudents] = useState<Student[]>([]);
  const [totalStudents, setTotalStudents] = useState<number | null>(null);
  const [studentStatus, setStudentStatus] = useState<DataLoadStatus>("idle");
  const [studentMessage, setStudentMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | StudentStatus>("all");
  const [studentReloadNonce, setStudentReloadNonce] = useState(0);

  // Right Panel (4/6): Exclusive dual-mode AI analytics
  const [activeMode, setActiveMode] = useState<AnalysisMode>("conversations");

  // Mode A: Conversation Analysis state (strictly on-demand)
  const [convStatus, setConvStatus] = useState<DataLoadStatus>("idle");
  const [convMessage, setConvMessage] = useState<string | null>(null);
  const [convResult, setConvResult] =
    useState<ConversationAnalysisResponse | null>(null);
  const convAbortRef = useRef<AbortController | null>(null);

  // Mode B: Narrative Analysis state (strictly on-demand)
  const [narrativeStatus, setNarrativeStatus] =
    useState<DataLoadStatus>("idle");
  const [narrativeMessage, setNarrativeMessage] = useState<string | null>(null);
  const [narrativeResult, setNarrativeResult] =
    useState<NarrativeAnalysisResponse | null>(null);
  const narrativeAbortRef = useRef<AbortController | null>(null);

  // Detail dialogs
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [initialStudentChatId, setInitialStudentChatId] = useState<
    string | null
  >(null);
  const [selectedIssue, setSelectedIssue] = useState<AnalyzedIssue | null>(
    null,
  );

  // 1. Resolve current logged-in teacher & assigned classes
  useEffect(() => {
    let active = true;
    setLoadingTeacher(true);
    resolvedTeacherService
      .resolveCurrentTeacher(user)
      .then((profile) => {
        if (!active) return;
        setTeacher(profile);
        setSelectedClassId((prev) => {
          if (prev && profile.classes.some((c) => c.class_id === prev)) {
            return prev;
          }
          return profile.classes[0]?.class_id ?? "";
        });
      })
      .finally(() => {
        if (active) setLoadingTeacher(false);
      });
    return () => {
      active = false;
    };
  }, [user, resolvedTeacherService]);

  // 2. Load student list for selected class & period; reset stale AI analyses (never auto-run AI)
  useEffect(() => {
    convAbortRef.current?.abort();
    narrativeAbortRef.current?.abort();
    setConvStatus("idle");
    setConvMessage(null);
    setConvResult(null);
    setNarrativeStatus("idle");
    setNarrativeMessage(null);
    setNarrativeResult(null);
    setSelectedIssue(null);

    if (!selectedClassId) {
      setStudents([]);
      setTotalStudents(null);
      setStudentStatus("empty");
      setStudentMessage(null);
      return;
    }

    const controller = new AbortController();
    setStudentStatus("loading");
    setStudentMessage(null);

    resolvedStudentService
      .listStudentsByClass(
        {
          class_id: selectedClassId,
          start_date: period.start_date,
          end_date: period.end_date,
        },
        { signal: controller.signal },
      )
      .then((res) => {
        if (controller.signal.aborted) return;
        if (res.status === "ready") {
          setStudents(res.data.items);
          setTotalStudents(res.data.total);
          setStudentStatus(res.data.items.length > 0 ? "ready" : "empty");
        } else if (res.status === "not_connected") {
          setStudents([]);
          setTotalStudents(null);
          setStudentStatus("not_connected");
          setStudentMessage(res.message);
        } else {
          setStudents([]);
          setTotalStudents(0);
          setStudentStatus("empty");
          setStudentMessage(res.message ?? null);
        }
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setStudents([]);
        setTotalStudents(null);
        setStudentStatus("error");
        setStudentMessage(
          err instanceof Error
            ? err.message
            : "Đã xảy ra lỗi khi tải danh sách sinh viên.",
        );
      });

    return () => controller.abort();
  }, [selectedClassId, period, studentReloadNonce, resolvedStudentService]);

  // Cleanup any in-flight AI requests on unmount
  useEffect(() => {
    return () => {
      convAbortRef.current?.abort();
      narrativeAbortRef.current?.abort();
    };
  }, []);

  const selectedClassName = useMemo(() => {
    const found = teacher?.classes.find((c) => c.class_id === selectedClassId);
    return found?.class_name ?? selectedClassId;
  }, [teacher, selectedClassId]);

  // 3. Mode A — Explicit manual trigger: Conversation Issue Analysis
  const handleRunConversationAnalysis = useCallback(async () => {
    if (!selectedClassId || convStatus === "loading") return;
    convAbortRef.current?.abort();
    const controller = new AbortController();
    convAbortRef.current = controller;

    setConvStatus("loading");
    setConvMessage(null);

    try {
      const res = await resolvedAnalyticsService.analyzeConversations(
        { class_id: selectedClassId, period },
        { signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      if (res.status === "ready") {
        setConvResult(res.data);
        setConvStatus("ready");
      } else if (res.status === "not_connected") {
        setConvResult(null);
        setConvStatus("not_connected");
        setConvMessage(res.message);
      } else {
        setConvResult(null);
        setConvStatus("empty");
        setConvMessage(res.message ?? null);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setConvResult(null);
      setConvStatus("error");
      setConvMessage(
        err instanceof Error
          ? err.message
          : "Không thể hoàn tất phân tích hội thoại lúc này.",
      );
    }
  }, [selectedClassId, period, convStatus, resolvedAnalyticsService]);

  // 4. Mode B — Explicit manual trigger: Natural-Language Narrative Analysis
  const handleRunNarrativeAnalysis = useCallback(async () => {
    if (!selectedClassId || narrativeStatus === "loading") return;
    narrativeAbortRef.current?.abort();
    const controller = new AbortController();
    narrativeAbortRef.current = controller;

    setNarrativeStatus("loading");
    setNarrativeMessage(null);

    try {
      const res = await resolvedAnalyticsService.generateNarrativeReport(
        { class_id: selectedClassId, period },
        { signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      if (res.status === "ready") {
        setNarrativeResult(res.data);
        setNarrativeStatus("ready");
      } else if (res.status === "not_connected") {
        setNarrativeResult(null);
        setNarrativeStatus("not_connected");
        setNarrativeMessage(res.message);
      } else {
        setNarrativeResult(null);
        setNarrativeStatus("empty");
        setNarrativeMessage(res.message ?? null);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setNarrativeResult(null);
      setNarrativeStatus("error");
      setNarrativeMessage(
        err instanceof Error
          ? err.message
          : "Không thể tạo bản phân tích bằng lời lúc này.",
      );
    }
  }, [selectedClassId, period, narrativeStatus, resolvedAnalyticsService]);

  const handleOpenStudentFromIssue = useCallback(
    (studentId: string, conversationId?: string) => {
      const existing = students.find((s) => s.id === studentId);
      const fromIssue = selectedIssue?.students.find(
        (s) => s.student_id === studentId,
      );
      const target: Student | null = existing
        ? existing
        : fromIssue
          ? {
              id: fromIssue.student_id,
              student_code: fromIssue.student_code,
              full_name: fromIssue.full_name,
              email: fromIssue.email,
              class_id: selectedClassId,
              status: "active",
            }
          : null;
      if (!target) return;
      setSelectedIssue(null);
      setInitialStudentChatId(conversationId ?? null);
      setSelectedStudent(target);
    },
    [students, selectedIssue, selectedClassId],
  );

  return (
    <div className="space-y-6">
      {/* Clean Teacher Header + Class Selector */}
      <TeacherHeader
        teacher={teacher}
        loadingTeacher={loadingTeacher}
        selectedClassId={selectedClassId}
        onSelectClass={setSelectedClassId}
      />

      {/* Main 2/6 (33.33%) Left & 4/6 (66.67%) Right Grid Layout */}
      <div
        data-testid="student-management-grid"
        className="grid grid-cols-1 items-start gap-6 lg:grid-cols-6"
      >
        <div className="min-w-0 lg:col-span-2">
          <StudentListPanel
            classId={selectedClassId}
            students={students}
            totalStudents={totalStudents}
            status={loadingTeacher ? "loading" : studentStatus}
            statusMessage={studentMessage}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            selectedStudentId={selectedStudent?.id ?? null}
            onSelectStudent={(stu) => {
              setInitialStudentChatId(null);
              setSelectedStudent(stu);
            }}
            onRetry={() => setStudentReloadNonce((n) => n + 1)}
          />
        </div>

        <div className="min-w-0 lg:col-span-4">
          <AIAnalysisPanel
            classId={selectedClassId}
            classNameLabel={selectedClassName}
            period={period}
            onPeriodChange={setPeriod}
            activeMode={activeMode}
            onModeChange={setActiveMode}
            convStatus={convStatus}
            convMessage={convMessage}
            convResult={convResult}
            onRunConversationAnalysis={() => void handleRunConversationAnalysis()}
            onInspectIssue={setSelectedIssue}
            narrativeStatus={narrativeStatus}
            narrativeMessage={narrativeMessage}
            narrativeResult={narrativeResult}
            onRunNarrativeAnalysis={() => void handleRunNarrativeAnalysis()}
          />
        </div>
      </div>

      {/* Student Detail & Conversation History Dialog */}
      <StudentDetailPanel
        student={selectedStudent}
        period={period}
        initialChatId={initialStudentChatId}
        onClose={() => {
          setSelectedStudent(null);
          setInitialStudentChatId(null);
        }}
      />

      {/* Issue Detail Dialog */}
      <IssueDetailPanel
        issue={selectedIssue}
        period={period}
        onClose={() => setSelectedIssue(null)}
        onOpenStudent={handleOpenStudentFromIssue}
      />
    </div>
  );
}
