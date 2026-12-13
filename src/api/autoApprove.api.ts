import { apiClient } from './client';
import type { PageResponse } from './pagination';

/** `GET /api/admin/auto-approve` pages by 20. */
export const AUTO_APPROVE_PAGE_SIZE = 20;

/** A pre-approved email that has not signed in yet. */
export interface AutoApproveEmail {
  id: string;
  email: string;
  added_by: string;
  added_at: string;
}

/** What an import did with each email. */
export interface AutoApproveImportResult {
  added: string[];
  approved_now: string[];
  already_listed: string[];
  already_active: string[];
  disabled: string[];
  invalid: string[];
}

export const autoApproveApi = {
  async list(page = 1, query?: string): Promise<PageResponse<AutoApproveEmail>> {
    const params = new URLSearchParams({ p: String(page) });
    if (query?.trim()) params.set('q', query.trim());
    const res = await apiClient<PageResponse<AutoApproveEmail>>(`/api/admin/auto-approve?${params}`);
    return {
      ...res,
      items: res.items.map((item) => ({ ...item, id: String(item.id), added_by: String(item.added_by) })),
    };
  },

  /** CSV with one email per row (UTF-8, comma or semicolon separated). */
  importCsv(file: File): Promise<AutoApproveImportResult> {
    const form = new FormData();
    form.append('file', file);
    return apiClient<AutoApproveImportResult>('/api/admin/auto-approve/import', { method: 'POST', body: form });
  },

  addEmails(emails: string[]): Promise<AutoApproveImportResult> {
    return apiClient<AutoApproveImportResult>('/api/admin/auto-approve', {
      method: 'POST',
      body: JSON.stringify({ emails }),
    });
  },

  remove(id: string): Promise<void> {
    return apiClient<void>(`/api/admin/auto-approve/${id}`, { method: 'DELETE' });
  },
};
