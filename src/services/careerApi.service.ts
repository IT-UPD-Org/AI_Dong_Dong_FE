import { ApiError, apiClient } from "../api/client";
import type {
  AcademicProfile,
  AnalyzeAcademicProfileRequest,
  CareerDomainAnalysis,
  CareerErrorCode,
  CareerJobStatusResponse,
  CareerOccupationAnalysis,
  CareerSpecializationAnalysis,
  GenerateDomainsRequest,
  GenerateDomainsResponse,
  GenerateOccupationsRequest,
  GenerateOccupationsResponse,
  GenerateSpecializationsRequest,
  GenerateSpecializationsResponse,
  LatestAcademicProfileResponse,
} from "../types/careerUniverse";
import {
  KNOWLEDGE_NOT_AVAILABLE_MESSAGE_EN,
  KNOWLEDGE_NOT_AVAILABLE_MESSAGE_VI,
} from "../types/careerUniverse";

export interface CareerRequestOptions {
  signal?: AbortSignal;
  timeoutMs?: number;
  onJobProgress?: (stageMessage: string, progressPercent?: number) => void;
}

export class CareerApiError extends Error {
  readonly errorCode: CareerErrorCode;
  readonly statusCode: number;

  constructor(message: string, errorCode: CareerErrorCode, statusCode = 0) {
    super(message);
    this.name = "CareerApiError";
    this.errorCode = errorCode;
    this.statusCode = statusCode;
  }
}

export interface ICareerApiClient {
  getLatestProfile(options?: CareerRequestOptions): Promise<LatestAcademicProfileResponse>;
  analyzeAcademicProfile(
    request: AnalyzeAcademicProfileRequest,
    options?: CareerRequestOptions,
  ): Promise<AcademicProfile>;
  generateDomainAnalysis(
    request: GenerateDomainsRequest,
    options?: CareerRequestOptions,
  ): Promise<GenerateDomainsResponse>;
  generateOccupationAnalysis(
    request: GenerateOccupationsRequest,
    options?: CareerRequestOptions,
  ): Promise<GenerateOccupationsResponse>;
  generateSpecializationAnalysis(
    request: GenerateSpecializationsRequest,
    options?: CareerRequestOptions,
  ): Promise<GenerateSpecializationsResponse>;
  getJobStatus<T = unknown>(
    jobId: string,
    options?: CareerRequestOptions,
  ): Promise<CareerJobStatusResponse<T>>;
}

const DEFAULT_AI_TIMEOUT_MS = 45_000;
const DEFAULT_POLL_INTERVAL_MS = 1_500;
const MAX_POLL_ATTEMPTS = 40;

function extractErrorCode(err: unknown): CareerErrorCode {
  if (err instanceof CareerApiError) return err.errorCode;
  if (err instanceof ApiError) {
    if (err.status === 404 || err.status === 501) {
      const detail = (err.data as { detail?: { code?: string } } | undefined)?.detail;
      if (detail?.code === "DOCUMENT_NOT_FOUND") return "DOCUMENT_NOT_FOUND";
      if (detail?.code === "PROFILE_NOT_FOUND") return "PROFILE_NOT_FOUND";
      return "BACKEND_UNAVAILABLE";
    }
    if (err.status === 429) return "RATE_LIMITED";
    if (err.status === 504) return "AI_TIMEOUT";
    const data = err.data as { error_code?: string; detail?: { code?: string } } | undefined;
    const rawCode = data?.error_code || data?.detail?.code;
    if (
      rawCode === "KNOWLEDGE_NOT_AVAILABLE" ||
      rawCode === "TRANSCRIPT_EXTRACTION_FAILED" ||
      rawCode === "DOCUMENT_NOT_FOUND" ||
      rawCode === "PROFILE_NOT_FOUND" ||
      rawCode === "AI_GENERATION_FAILED" ||
      rawCode === "AI_TIMEOUT" ||
      rawCode === "RATE_LIMITED"
    ) {
      return rawCode;
    }
  }
  if (err instanceof DOMException && err.name === "AbortError") {
    return "AI_TIMEOUT";
  }
  return "UNKNOWN_ERROR";
}

export function formatCareerErrorMessage(
  err: unknown,
  language: "vi" | "en" = "vi",
): { code: CareerErrorCode; message: string } {
  const code = extractErrorCode(err);
  if (code === "KNOWLEDGE_NOT_AVAILABLE") {
    return {
      code,
      message:
        language === "en"
          ? KNOWLEDGE_NOT_AVAILABLE_MESSAGE_EN
          : KNOWLEDGE_NOT_AVAILABLE_MESSAGE_VI,
    };
  }
  if (code === "TRANSCRIPT_EXTRACTION_FAILED") {
    return {
      code,
      message:
        language === "en"
          ? "Could not extract academic data from this transcript. Please check the file quality and try again."
          : "Không thể trích xuất dữ liệu từ bảng điểm này. Vui lòng kiểm tra chất lượng file và thử lại.",
    };
  }
  if (code === "BACKEND_UNAVAILABLE") {
    return {
      code,
      message:
        language === "en"
          ? "Career Tree AI API is not yet deployed on the backend. Please complete backend integration to run live AI analysis."
          : "API phân tích Career Tree AI chưa được triển khai trên máy chủ Backend. Vui lòng hoàn tất tích hợp Backend để chạy phân tích thực tế.",
    };
  }
  if (code === "AI_TIMEOUT") {
    return {
      code,
      message:
        language === "en"
          ? "AI analysis timed out. Please retry."
          : "Quá thời gian chờ phân tích AI. Vui lòng thử lại.",
    };
  }
  if (code === "RATE_LIMITED") {
    return {
      code,
      message:
        language === "en"
          ? "Too many AI requests. Please wait a moment and retry."
          : "Hệ thống đang xử lý quá nhiều yêu cầu AI. Vui lòng đợi giây lát rồi thử lại.",
    };
  }
  if (err instanceof Error && err.message) {
    return { code, message: err.message };
  }
  return {
    code,
    message:
      language === "en"
        ? "AI analysis failed. Please try again."
        : "Phân tích AI thất bại. Vui lòng thử lại.",
  };
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new DOMException("Aborted", "AbortError"));
      },
      { once: true },
    );
  });
}

function createTimeoutController(
  externalSignal?: AbortSignal,
  timeoutMs = DEFAULT_AI_TIMEOUT_MS,
): { signal: AbortSignal; cleanup: () => void; didTimeout: () => boolean } {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    didTimeout: () => timedOut,
    cleanup: () => {
      clearTimeout(timer);
      externalSignal?.removeEventListener("abort", onExternalAbort);
    },
  };
}

/**
 * Production HTTP client for UAI Career Tree AI endpoints.
 * Includes in-flight deduplication, request timeouts, AbortSignal propagation,
 * and async job polling. Never fabricates fake AI analysis data.
 */
export class HttpCareerApiClient implements ICareerApiClient {
  private readonly inFlight = new Map<string, Promise<unknown>>();

  private deduplicate<T>(key: string, factory: () => Promise<T>): Promise<T> {
    const existing = this.inFlight.get(key) as Promise<T> | undefined;
    if (existing) return existing;

    const promise = factory().finally(() => {
      if (this.inFlight.get(key) === promise) {
        this.inFlight.delete(key);
      }
    });
    this.inFlight.set(key, promise);
    return promise;
  }

  private async requestWithTimeout<T>(
    endpoint: string,
    init: RequestInit,
    options?: CareerRequestOptions,
  ): Promise<T> {
    const { signal, cleanup, didTimeout } = createTimeoutController(
      options?.signal,
      options?.timeoutMs ?? DEFAULT_AI_TIMEOUT_MS,
    );
    try {
      return await apiClient<T>(endpoint, { ...init, signal });
    } catch (err) {
      if (didTimeout()) {
        throw new CareerApiError("Quá thời gian chờ phân tích AI.", "AI_TIMEOUT", 504);
      }
      if (err instanceof DOMException && err.name === "AbortError") {
        throw err;
      }
      const code = extractErrorCode(err);
      const status = err instanceof ApiError ? err.status : 0;
      const msg = err instanceof Error ? err.message : "Yêu cầu phân tích AI thất bại.";
      throw new CareerApiError(msg, code, status);
    } finally {
      cleanup();
    }
  }

  private async pollJobUntilTerminal<T>(
    jobId: string,
    initialIntervalMs = DEFAULT_POLL_INTERVAL_MS,
    options?: CareerRequestOptions,
  ): Promise<T> {
    for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt++) {
      await sleep(initialIntervalMs, options?.signal);
      const job = await this.getJobStatus<T>(jobId, options);
      if (job.stage_message) {
        options?.onJobProgress?.(job.stage_message, job.progress_percent);
      }
      if (job.status === "completed" && job.result !== undefined) {
        return job.result;
      }
      if (job.status === "knowledge_not_available") {
        throw new CareerApiError(
          job.error_message || KNOWLEDGE_NOT_AVAILABLE_MESSAGE_VI,
          "KNOWLEDGE_NOT_AVAILABLE",
          422,
        );
      }
      if (job.status === "failed") {
        throw new CareerApiError(
          job.error_message || "Phân tích AI thất bại.",
          job.error_code || "AI_GENERATION_FAILED",
          500,
        );
      }
    }
    throw new CareerApiError("Quá thời gian chờ phân tích AI.", "AI_TIMEOUT", 504);
  }

  async getLatestProfile(options?: CareerRequestOptions): Promise<LatestAcademicProfileResponse> {
    return this.deduplicate("career:latest-profile", async () => {
      try {
        return await this.requestWithTimeout<LatestAcademicProfileResponse>(
          "/api/career/academic-profile/latest",
          { method: "GET" },
          { ...options, timeoutMs: options?.timeoutMs ?? 12_000 },
        );
      } catch (err) {
        // When backend endpoint is not yet deployed, return empty profile gracefully
        if (err instanceof CareerApiError && err.errorCode === "BACKEND_UNAVAILABLE") {
          return { profile: null, cached_domains: [] };
        }
        throw err;
      }
    });
  }

  async analyzeAcademicProfile(
    request: AnalyzeAcademicProfileRequest,
    options?: CareerRequestOptions,
  ): Promise<AcademicProfile> {
    const key = `career:profile:${request.document_id}:${request.faculty_hint ?? ""}:${request.major_hint ?? ""}:${Boolean(request.force_regenerate)}`;
    return this.deduplicate(key, async () => {
      const raw = await this.requestWithTimeout<
        AcademicProfile & { job_id?: string; poll_after_ms?: number }
      >(
        "/api/career/academic-profile/analyze",
        { method: "POST", body: JSON.stringify(request) },
        options,
      );

      if ((raw.status === "pending" || raw.status === "processing") && raw.job_id) {
        return this.pollJobUntilTerminal<AcademicProfile>(
          raw.job_id,
          raw.poll_after_ms ?? DEFAULT_POLL_INTERVAL_MS,
          options,
        );
      }
      return raw;
    });
  }

  async generateDomainAnalysis(
    request: GenerateDomainsRequest,
    options?: CareerRequestOptions,
  ): Promise<GenerateDomainsResponse> {
    const key = `career:domain:${request.academic_profile_id}:${request.domain_id ?? "all"}:${Boolean(request.force_regenerate)}`;
    return this.deduplicate(key, async () => {
      const raw = await this.requestWithTimeout<GenerateDomainsResponse>(
        "/api/career/tree/domains/generate",
        { method: "POST", body: JSON.stringify(request) },
        options,
      );
      if ((raw.status === "pending" || raw.status === "processing") && raw.job_id) {
        return this.pollJobUntilTerminal<GenerateDomainsResponse>(
          raw.job_id,
          raw.poll_after_ms ?? DEFAULT_POLL_INTERVAL_MS,
          options,
        );
      }
      return raw;
    });
  }

  async generateOccupationAnalysis(
    request: GenerateOccupationsRequest,
    options?: CareerRequestOptions,
  ): Promise<GenerateOccupationsResponse> {
    const key = `career:occ:${request.academic_profile_id}:${request.domain_id}:${request.occupation_id ?? "all"}:${Boolean(request.force_regenerate)}`;
    return this.deduplicate(key, async () => {
      const raw = await this.requestWithTimeout<GenerateOccupationsResponse>(
        "/api/career/tree/occupations/generate",
        { method: "POST", body: JSON.stringify(request) },
        options,
      );
      if ((raw.status === "pending" || raw.status === "processing") && raw.job_id) {
        return this.pollJobUntilTerminal<GenerateOccupationsResponse>(
          raw.job_id,
          raw.poll_after_ms ?? DEFAULT_POLL_INTERVAL_MS,
          options,
        );
      }
      return raw;
    });
  }

  async generateSpecializationAnalysis(
    request: GenerateSpecializationsRequest,
    options?: CareerRequestOptions,
  ): Promise<GenerateSpecializationsResponse> {
    const key = `career:spec:${request.academic_profile_id}:${request.domain_id}:${request.occupation_id}:${request.specialization_id ?? "all"}:${Boolean(request.force_regenerate)}`;
    return this.deduplicate(key, async () => {
      const raw = await this.requestWithTimeout<GenerateSpecializationsResponse>(
        "/api/career/tree/specializations/generate",
        { method: "POST", body: JSON.stringify(request) },
        options,
      );
      if ((raw.status === "pending" || raw.status === "processing") && raw.job_id) {
        return this.pollJobUntilTerminal<GenerateSpecializationsResponse>(
          raw.job_id,
          raw.poll_after_ms ?? DEFAULT_POLL_INTERVAL_MS,
          options,
        );
      }
      return raw;
    });
  }

  async getJobStatus<T = unknown>(
    jobId: string,
    options?: CareerRequestOptions,
  ): Promise<CareerJobStatusResponse<T>> {
    return this.requestWithTimeout<CareerJobStatusResponse<T>>(
      `/api/career/jobs/${encodeURIComponent(jobId)}`,
      { method: "GET" },
      { ...options, timeoutMs: options?.timeoutMs ?? 15_000 },
    );
  }
}

// ---------------------------------------------------------------------------
// Pluggable Singleton + User-Scoped Client Cache (strictly per user_id)
// ---------------------------------------------------------------------------
const defaultHttpClient = new HttpCareerApiClient();
let activeClient: ICareerApiClient = defaultHttpClient;

export const careerApiService: ICareerApiClient = {
  getLatestProfile: (opts) => activeClient.getLatestProfile(opts),
  analyzeAcademicProfile: (req, opts) => activeClient.analyzeAcademicProfile(req, opts),
  generateDomainAnalysis: (req, opts) => activeClient.generateDomainAnalysis(req, opts),
  generateOccupationAnalysis: (req, opts) => activeClient.generateOccupationAnalysis(req, opts),
  generateSpecializationAnalysis: (req, opts) => activeClient.generateSpecializationAnalysis(req, opts),
  getJobStatus: (jobId, opts) => activeClient.getJobStatus(jobId, opts),
};

export function setCareerApiClient(client: ICareerApiClient): void {
  activeClient = client;
}

export function resetCareerApiClient(): void {
  activeClient = defaultHttpClient;
}

/**
 * User-scoped local cache for *already-fetched real BE analysis results*.
 * Strictly isolated by `userId` so two users on the same browser never see each other's profiles.
 */
export interface PersistedCareerUserState {
  userId: string;
  profile: AcademicProfile | null;
  domains: Record<string, CareerDomainAnalysis>;
  occupations: Record<string, CareerOccupationAnalysis>;
  specializations: Record<string, CareerSpecializationAnalysis>;
}

const USER_CACHE_PREFIX = "uai_career_ai_state_v2:";

export function readUserCareerState(userId?: string | null): PersistedCareerUserState | null {
  if (!userId) return null;
  try {
    const raw = localStorage.getItem(`${USER_CACHE_PREFIX}${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedCareerUserState;
    if (parsed.userId !== userId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveUserCareerState(state: PersistedCareerUserState): void {
  if (!state.userId) return;
  try {
    localStorage.setItem(`${USER_CACHE_PREFIX}${state.userId}`, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function clearUserCareerState(userId?: string | null): void {
  if (!userId) return;
  try {
    localStorage.removeItem(`${USER_CACHE_PREFIX}${userId}`);
  } catch {
    // ignore
  }
}
