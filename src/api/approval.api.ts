import { apiClient, withStringId } from "./client";

export type RequestStatus = "pending" | "approved" | "rejected";
export type StudentStatus = "student" | "teacher";

/** Sizes a user may ask for, in MB (236 MB is everyone's default). */
export const STORAGE_REQUEST_SIZES_MB = [512, 1080] as const;
export type StorageRequestSize = (typeof STORAGE_REQUEST_SIZES_MB)[number];

interface RequestBase {
  id: string;
  status: RequestStatus;
  created_at: string;
  reviewed_at: string | null;
  admin_note: string | null;
}

export interface AccountRequestInput {
  full_name: string;
  date_of_birth: string;
  student_status: StudentStatus;
  student_id?: string;
  class_code?: string;
  major?: string;
  faculty?: string;
  phone_number?: string;
  reason: string;
}

export interface AccountRequest extends RequestBase, Required<Omit<AccountRequestInput, "student_id" | "class_code" | "major" | "faculty" | "phone_number">> {
  student_id: string | null;
  class_code: string | null;
  major: string | null;
  faculty: string | null;
  phone_number: string | null;
}

export interface StorageRequest extends RequestBase {
  storage_mb: number;
  reason: string;
}

export interface TokenRequest extends RequestBase {
  max_credits: number;
  reason: string;
}

export const requestApi = {
  /** The signed-in user's access requests, newest first. */
  async listAccount(): Promise<AccountRequest[]> {
    return (await apiClient<AccountRequest[]>("/api/request/account")).map(withStringId);
  },

  /** Ask for access (INACTIVE accounts only); the account becomes PENDING. */
  async createAccount(input: AccountRequestInput): Promise<AccountRequest> {
    return withStringId(
      await apiClient<AccountRequest>("/api/request/account", { method: "POST", body: JSON.stringify(input) }),
    );
  },

  /** The user's storage requests, newest first (active users only). */
  async listStorage(): Promise<StorageRequest[]> {
    return (await apiClient<StorageRequest[]>("/api/request/storage")).map(withStringId);
  },

  async createStorage(storage_mb: StorageRequestSize, reason: string): Promise<StorageRequest> {
    return withStringId(
      await apiClient<StorageRequest>("/api/request/storage", {
        method: "POST",
        body: JSON.stringify({ storage_mb, reason }),
      }),
    );
  },

  /** The user's recurring token-limit requests, newest first. */
  async listToken(): Promise<TokenRequest[]> {
    return (await apiClient<TokenRequest[]>("/api/request/token")).map(withStringId);
  },

  async createToken(max_credits: number, reason: string): Promise<TokenRequest> {
    return withStringId(await apiClient<TokenRequest>("/api/request/token", {
      method: "POST",
      body: JSON.stringify({ max_credits, reason }),
    }));
  },
};
