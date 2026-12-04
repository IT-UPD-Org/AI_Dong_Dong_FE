import { apiClient, withStringId } from './client';
import type { PageResponse } from './pagination';
import { toUser } from './auth.api';
import { toConversation } from './chat.api';
import type { AccountRequest, RequestStatus, StorageRequest, TokenRequest } from './approval.api';
import type {
  AdminConversation,
  AdminConversationSummary,
  AdminFile,
  AdminUserUpdate,
  BEUser,
  ModelInfo,
  ModelInput,
  ProviderInfo,
  ProviderInput,
  ProviderTypeResponse,
  User,
} from './types';

/** Admin endpoints page by 10 (`?p=`); files use `page`/`limit`. */
export const ADMIN_PAGE_SIZE = 10;

export type RequestKind = 'account' | 'storage' | 'token';

/** Who sent a request, shown in the admin queue. */
interface RequestOwner {
  user_id: string;
  user_name: string;
  user_email: string;
}
export type AdminAccountRequest = AccountRequest & RequestOwner;
export type AdminStorageRequest = StorageRequest & RequestOwner;
export type AdminTokenRequest = TokenRequest & RequestOwner;

export interface AdminRequestMap {
  account: AdminAccountRequest;
  storage: AdminStorageRequest;
  token: AdminTokenRequest;
}

export type AdminRequest = AdminRequestMap[RequestKind];

/** Snowflake IDs can arrive as numbers; keep them as strings. */
function withRequestIds<T extends { id: string; user_id: string }>(item: T): T {
  return { ...item, id: String(item.id), user_id: String(item.user_id) };
}

function adminPageQuery(page: number, userId?: string | null): URLSearchParams {
  const query = new URLSearchParams({ p: String(page) });
  if (userId) query.set('user_id', userId);
  return query;
}

export const adminApi = {
  // ---- Users ----------------------------------------------------------------
  /** One page of users; `userId` narrows the list to that exact user (0 or 1 result). */
  async getUsers(page = 1, userId?: string | null): Promise<PageResponse<User>> {
    const users = await apiClient<PageResponse<BEUser>>(
      `/api/admin/users?${adminPageQuery(page, userId)}`,
    );
    return { ...users, items: users.items.map(toUser) };
  },

  /** Edit any user (an admin cannot change their own role or state). Only the given fields change; a blank `display_name` clears it. */
  async updateUser(userId: string, changes: AdminUserUpdate): Promise<User> {
    return toUser(
      await apiClient<BEUser>(`/api/admin/users/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify(changes),
      }),
    );
  },

  // ---- Requests -------------------------------------------------------------
  /** Access/storage/token requests, newest first, 20 per page; `status` null lists all. */
  async getRequests<K extends RequestKind>(
    kind: K,
    status: RequestStatus | null,
    page = 1,
  ): Promise<PageResponse<AdminRequestMap[K]>> {
    const query = new URLSearchParams({ p: String(page) });
    if (status) query.set('status', status);
    const data = await apiClient<PageResponse<AdminRequestMap[K]>>(
      `/api/admin/requests/${kind}?${query}`,
    );
    return { ...data, items: data.items.map(withRequestIds) };
  },

  /** Approve or reject a request of the given kind. */
  async reviewRequest<K extends RequestKind>(
    kind: K,
    requestId: string,
    approve: boolean,
    note?: string,
  ): Promise<AdminRequestMap[K]> {
    const data = await apiClient<AdminRequestMap[K]>(
      `/api/admin/requests/${kind}/${requestId}/review`,
      { method: 'POST', body: JSON.stringify({ approve, note: note?.trim() || null }) },
    );
    return withRequestIds(data);
  },

  // ---- Files ----------------------------------------------------------------
  async getFiles(page = 1, limit = 50): Promise<PageResponse<AdminFile>> {
    const files = await apiClient<PageResponse<AdminFile>>(`/api/admin/files?page=${page}&limit=${limit}`);
    return { ...files, items: files.items.map((f) => ({ ...withStringId(f), user_id: String(f.user_id) })) };
  },

  // ---- Models ---------------------------------------------------------------
  async getModels(page = 1): Promise<PageResponse<ModelInfo>> {
    const models = await apiClient<PageResponse<ModelInfo>>(`/api/admin/models?p=${page}`);
    return { ...models, items: models.items.map((m) => ({ ...withStringId(m), provider_id: String(m.provider_id) })) };
  },

  createModel(input: ModelInput): Promise<ModelInfo> {
    return apiClient<ModelInfo>('/api/admin/models', { method: 'POST', body: JSON.stringify(input) });
  },

  updateModel(id: string, changes: Partial<ModelInput>): Promise<ModelInfo> {
    return apiClient<ModelInfo>(`/api/admin/models/${id}`, { method: 'PATCH', body: JSON.stringify(changes) });
  },

  deleteModel(id: string): Promise<void> {
    return apiClient<void>(`/api/admin/models/${id}`, { method: 'DELETE' });
  },

  // ---- Providers ------------------------------------------------------------
  async getProviders(page = 1): Promise<PageResponse<ProviderInfo>> {
    const providers = await apiClient<PageResponse<ProviderInfo>>(`/api/admin/providers?p=${page}`);
    return { ...providers, items: providers.items.map(withStringId) };
  },

  getProviderTypes(): Promise<ProviderTypeResponse[]> {
    return apiClient<ProviderTypeResponse[]>('/api/admin/provider_types');
  },

  createProvider(input: ProviderInput): Promise<ProviderInfo> {
    return apiClient<ProviderInfo>('/api/admin/providers', { method: 'POST', body: JSON.stringify(input) });
  },

  /** The provider type is fixed after creation; only name and config can change. */
  updateProvider(
    id: string,
    changes: { provider_name?: string; config?: Record<string, unknown> },
  ): Promise<ProviderInfo> {
    return apiClient<ProviderInfo>(`/api/admin/providers/${id}`, { method: 'PATCH', body: JSON.stringify(changes) });
  },

  deleteProvider(id: string): Promise<void> {
    return apiClient<void>(`/api/admin/providers/${id}`, { method: 'DELETE' });
  },

  // ---- Chats ----------------------------------------------------------------
  /** Every user's conversations, newest first, 10 per page, with their owner. */
  async getAllChats(page = 1, userId?: string | null): Promise<PageResponse<AdminConversation>> {
    const chats = await apiClient<PageResponse<AdminConversationSummary>>(
      `/api/admin/chats?${adminPageQuery(page, userId)}`,
    );
    return {
      ...chats,
      items: chats.items.map((c) => ({
        ...toConversation(c),
        userId: String(c.user_id),
        userName: c.user_name ?? null,
      })),
    };
  },
};
