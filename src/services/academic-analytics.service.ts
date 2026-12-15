import { ApiError, apiClient } from "../api/client";
import type {
  AnalysisJob,
  AnalysisJobStatus,
  AnalysisMode,
  ConversationAnalysisRequest,
  ConversationAnalysisResponse,
  NarrativeAnalysisRequest,
  NarrativeAnalysisResponse,
  ServiceResult,
} from "../types/academic-analytics";
import type { ServiceRequestOptions } from "./student.service";

export interface AnalysisRequestOptions extends ServiceRequestOptions {
  /** Called when the job is waiting (`queued`) or being processed (`running`). */
  onProgress?: (status: "queued" | "running") => void;
}

export interface IAcademicAnalyticsService {
  /**
   * Mode A — Structured Conversation Analysis (async job):
   * Clusters student conversations by topic, counts distinct students (N),
   * evaluates resolution status (x/N), and returns linked conversation IDs.
   */
  analyzeConversations(
    request: ConversationAnalysisRequest,
    options?: AnalysisRequestOptions,
  ): Promise<ServiceResult<ConversationAnalysisResponse>>;

  /**
   * Mode B — Natural-Language Narrative Analysis (async job):
   * Synthesizes class interactions into an AI-generated text report.
   */
  generateNarrativeReport(
    request: NarrativeAnalysisRequest,
    options?: AnalysisRequestOptions,
  ): Promise<ServiceResult<NarrativeAnalysisResponse>>;
}

export const ANALYSIS_POLL_INTERVAL_MS = 1500;
export const ANALYSIS_TIMEOUT_MS = 10 * 60 * 1000;

const GENERIC_ANALYSIS_ERROR =
  "Không thể hoàn tất phân tích lúc này. Vui lòng thử lại sau.";
const TIMEOUT_ANALYSIS_ERROR =
  "Phân tích mất quá nhiều thời gian (hơn 10 phút). Vui lòng thử lại với khoảng thời gian ngắn hơn hoặc thử lại sau.";
const CANCELLED_ANALYSIS_ERROR = "Yêu cầu phân tích đã bị hủy trên máy chủ.";

function abortError(): DOMException {
  return new DOMException("The operation was aborted.", "AbortError");
}

/** Wait `ms`, rejecting with AbortError as soon as the signal aborts. */
function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(abortError());
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(abortError());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * Keep client errors the server wrote for users (403, 429, 400...), but hide
 * server-side detail (prompts, stack traces) behind a generic message.
 */
function toUserFacingError(err: unknown): unknown {
  if (err instanceof DOMException && err.name === "AbortError") return err;
  if (err instanceof ApiError && err.status >= 400 && err.status < 500) {
    return err;
  }
  return new Error(GENERIC_ANALYSIS_ERROR);
}

function isTerminal(status: AnalysisJobStatus): boolean {
  return (
    status === "completed" || status === "failed" || status === "cancelled"
  );
}

/**
 * Start an analysis job with one POST (only ever called from a button click),
 * then poll the job every ~1.5 s until it ends. Aborting the signal only stops
 * the local wait; the job itself is not cancelled.
 */
async function runAnalysisJob<TResult>(
  classId: string,
  mode: AnalysisMode,
  body: unknown,
  options?: AnalysisRequestOptions,
): Promise<TResult | null> {
  const signal = options?.signal;
  const base = `/api/teacher/classes/${encodeURIComponent(classId)}/analysis`;
  const startedAt = Date.now();

  try {
    let job = await apiClient<AnalysisJob<TResult>>(`${base}/${mode}`, {
      method: "POST",
      body: JSON.stringify(body),
      signal,
    });

    while (!isTerminal(job.status)) {
      if (Date.now() - startedAt >= ANALYSIS_TIMEOUT_MS) {
        throw new Error(TIMEOUT_ANALYSIS_ERROR);
      }
      options?.onProgress?.(job.status === "running" ? "running" : "queued");
      await sleep(ANALYSIS_POLL_INTERVAL_MS, signal);
      job = await apiClient<AnalysisJob<TResult>>(
        `${base}/jobs/${encodeURIComponent(job.job_id)}`,
        { signal },
      );
    }

    if (job.status === "failed") throw new Error(GENERIC_ANALYSIS_ERROR);
    if (job.status === "cancelled") throw new Error(CANCELLED_ANALYSIS_ERROR);
    return job.result ?? null;
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message === TIMEOUT_ANALYSIS_ERROR ||
        err.message === CANCELLED_ANALYSIS_ERROR)
    ) {
      throw err;
    }
    throw toUserFacingError(err);
  }
}

const EMPTY_MESSAGE = "Chưa có dữ liệu hội thoại trong khoảng thời gian này.";

/**
 * Dual-mode AI Academic Analytics service. Strictly separates Mode A (Conversation
 * Issue Analysis) and Mode B (Narrative Report). Contains zero mock data and never
 * fabricates AI output; an empty period returns an empty result without an LLM call.
 */
export class HttpAcademicAnalyticsService implements IAcademicAnalyticsService {
  async analyzeConversations(
    request: ConversationAnalysisRequest,
    options?: AnalysisRequestOptions,
  ): Promise<ServiceResult<ConversationAnalysisResponse>> {
    const data = await runAnalysisJob<ConversationAnalysisResponse>(
      request.class_id,
      "conversations",
      { period: request.period },
      options,
    );

    if (
      !data ||
      data.students_with_conversations === 0 ||
      !data.issues ||
      data.issues.length === 0
    ) {
      return { status: "empty", message: EMPTY_MESSAGE };
    }
    return { status: "ready", data };
  }

  async generateNarrativeReport(
    request: NarrativeAnalysisRequest,
    options?: AnalysisRequestOptions,
  ): Promise<ServiceResult<NarrativeAnalysisResponse>> {
    const data = await runAnalysisJob<NarrativeAnalysisResponse>(
      request.class_id,
      "narrative",
      { period: request.period },
      options,
    );

    if (
      !data ||
      data.metadata?.students_with_conversations === 0 ||
      (!data.narrative_text?.trim() &&
        (!data.sections || data.sections.length === 0))
    ) {
      return { status: "empty", message: EMPTY_MESSAGE };
    }
    return { status: "ready", data };
  }
}

export const academicAnalyticsService: IAcademicAnalyticsService =
  new HttpAcademicAnalyticsService();
