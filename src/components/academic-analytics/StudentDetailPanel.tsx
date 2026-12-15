import { useEffect, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../ui/dialog";
import { formatPeriodRangeVi } from "../../lib/periodUtils";
import { conversationService } from "../../services/conversation.service";
import { studentService } from "../../services/student.service";
import type { AnalysisPeriod, DataLoadStatus } from "../../types/academic-analytics";
import type {
  ConversationSummaryItem,
  Student,
  StudentDetailResponse,
} from "../../types/student";
import { StudentChatHistory } from "./StudentChatHistory";

interface StudentDetailPanelProps {
  student: Student | null;
  period: AnalysisPeriod;
  initialChatId?: string | null;
  onClose: () => void;
}

export function StudentDetailPanel({
  student,
  period,
  initialChatId = null,
  onClose,
}: StudentDetailPanelProps) {
  const [conversations, setConversations] = useState<ConversationSummaryItem[]>(
    [],
  );
  const [listStatus, setListStatus] = useState<DataLoadStatus>("idle");
  const [listMessage, setListMessage] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  // Detail fetched with the same start/end dates as the list, so count and IDs match it.
  const [detail, setDetail] = useState<StudentDetailResponse | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);

  useEffect(() => {
    setDetail(null);
    setDetailError(null);
    if (!student) return;
    const controller = new AbortController();
    studentService
      .getStudentDetail(student.class_id, student.id, period, {
        signal: controller.signal,
      })
      .then((res) => {
        if (controller.signal.aborted) return;
        if (res.status === "ready") setDetail(res.data);
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setDetailError(
          err instanceof Error ? err.message : "Không thể tải thông tin sinh viên.",
        );
      });
    return () => controller.abort();
  }, [student, period, reloadNonce]);

  useEffect(() => {
    if (!student) return;
    const controller = new AbortController();
    setListStatus("loading");
    setListMessage(null);

    conversationService
      .listStudentConversations(student.class_id, student.id, period, {
        signal: controller.signal,
      })
      .then((res) => {
        if (controller.signal.aborted) return;
        if (res.status === "ready") {
          setConversations(res.data.items);
          setListStatus(res.data.items.length > 0 ? "ready" : "empty");
        } else if (res.status === "empty") {
          setConversations([]);
          setListStatus("empty");
          setListMessage(res.message ?? null);
        } else {
          setConversations([]);
          setListStatus("not_connected");
          setListMessage(res.message);
        }
      })
      .catch((err) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setConversations([]);
        setListStatus("error");
        setListMessage(
          err instanceof Error
            ? err.message
            : "Không thể tải lịch sử hội thoại sinh viên.",
        );
      });

    return () => controller.abort();
  }, [student, period, reloadNonce]);

  return (
    <Dialog
      open={student !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="flex max-h-[88dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        {student && (
          <>
            <DialogHeader className="shrink-0 border-b border-border-subtle px-6 py-4 pr-12">
              <DialogTitle className="text-lg font-semibold text-foreground">
                {student.full_name}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                Mã SV: <span className="font-mono text-foreground">{student.student_code}</span> ·
                Lớp: <span className="font-mono text-foreground">{student.class_id}</span> · Kỳ{" "}
                <span className="font-mono">{formatPeriodRangeVi(period)}</span>
              </DialogDescription>
            </DialogHeader>

            <div className="min-h-0 flex-1 overflow-y-auto p-6 space-y-6">
              {/* Essential Student Metadata (including internal Student ID here in Detail View) */}
              {detailError && (
                <p role="alert" className="text-xs text-destructive">
                  {detailError}
                </p>
              )}
              <dl className="grid grid-cols-2 gap-4 rounded-xl bg-surface/45 p-4 text-xs sm:grid-cols-5">
                <div>
                  <dt className="text-[11px] text-muted-foreground">Student ID</dt>
                  <dd className="mt-1 font-mono font-medium text-foreground truncate" title={student.id}>
                    {student.id}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-muted-foreground">Mã sinh viên</dt>
                  <dd className="mt-1 font-mono font-medium text-foreground">
                    {student.student_code}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-muted-foreground">Email</dt>
                  <dd className="mt-1 font-mono text-foreground truncate" title={student.email}>
                    {student.email || "Chưa cập nhật"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-muted-foreground">Trạng thái</dt>
                  <dd className="mt-1 font-medium text-foreground">
                    {(detail?.student.status ?? student.status) === "active"
                      ? "Active"
                      : "Inactive"}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-muted-foreground">Hội thoại trong kỳ</dt>
                  <dd className="mt-1 font-mono font-medium text-foreground tabular-nums">
                    {detail
                      ? detail.conversation_ids.length
                      : listStatus === "ready" || listStatus === "empty"
                        ? conversations.length
                        : "—"}
                  </dd>
                </div>
              </dl>

              <StudentChatHistory
                conversations={conversations}
                period={period}
                listStatus={listStatus}
                listMessage={listMessage}
                initialSelectedChatId={initialChatId}
                onRetryList={() => setReloadNonce((n) => n + 1)}
              />
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
