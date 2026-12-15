import { apiClient, removeStoredToken, setStoredToken, withStringId } from './client';
import type {
  AuthMethods,
  BEUser,
  CreateAccountInput,
  LoginResponse,
  Session,
  User,
} from './types';

export function toUser(user: BEUser): User {
  return {
    id: String(user.id),
    email: user.email,
    // `name` is only a fallback for backends that haven't switched to display_name yet.
    display_name: user.display_name?.trim() || user.name?.trim() || user.email.split('@')[0],
    role: user.role,
    credits: user.credits,
    max_credits: user.max_credits ?? 1000,
    storage_used: user.storage_used,
    storage_limit: user.storage_limit,
    first_use: user.first_use,
    // Only `disable` locks an account; legacy `inactive` / `pending` count as active.
    state: user.state === 'disable' ? 'disable' : 'active',
  };
}

async function completeLogin(request: Promise<LoginResponse>): Promise<User> {
  const res = await request;
  setStoredToken(res.access_token);
  return toUser(res.user);
}

export const authApi = {
  /** Which login options to show, with the Microsoft settings when Microsoft is on. */
  getMethods(): Promise<AuthMethods> {
    return apiClient<AuthMethods>('/api/auth/methods');
  },

  /** Email and password login for the /admin/login page; available when `/api/auth/methods` reports `password`. */
  passwordLogin(email: string, password: string): Promise<User> {
    return completeLogin(
      apiClient<LoginResponse>('/api/auth/admin/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }),
    );
  },

  /** Ask the backend to print a one-time account key to its console; returns seconds until it expires. */
  async requestSetupKey(): Promise<number> {
    const res = await apiClient<{ expires_in: number }>('/api/auth/setup-key', { method: 'POST' });
    return res.expires_in;
  },

  /** Create a password account with the key from the backend console. Does not sign in. */
  async createAccount(input: CreateAccountInput): Promise<User> {
    return toUser(
      await apiClient<BEUser>('/api/auth/accounts', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    );
  },

  /** Development-only login; the backend returns 404 outside dev mode. */
  devLogin(email: string, name: string): Promise<User> {
    return completeLogin(
      apiClient<LoginResponse>('/api/auth/fake-login', {
        method: 'POST',
        body: JSON.stringify({ email, name }),
      }),
    );
  },

  /** Exchange a Microsoft authorization code (PKCE) for an internal token. */
  microsoftLogin(code: string, codeVerifier: string, nonce: string, redirectUri: string): Promise<User> {
    return completeLogin(
      apiClient<LoginResponse>('/api/auth/microsoft/callback', {
        method: 'POST',
        body: JSON.stringify({ code, code_verifier: codeVerifier, nonce, redirect_uri: redirectUri }),
      }),
    );
  },

  async getCurrentUser(): Promise<User> {
    return toUser(await apiClient<BEUser>('/api/users/@me'));
  },

  /** Blank or null `display_name` clears the custom name. */
  async updateProfile(changes: { display_name?: string | null; email?: string }): Promise<User> {
    return toUser(
      await apiClient<BEUser>('/api/users/@me', {
        method: 'PATCH',
        body: JSON.stringify(changes),
      }),
    );
  },

  async listSessions(): Promise<Session[]> {
    const sessions = await apiClient<Session[]>('/api/users/@me/sessions');
    return sessions.map(withStringId);
  },

  revokeSession(sessionId: string): Promise<void> {
    return apiClient<void>(`/api/users/@me/sessions/${sessionId}`, { method: 'DELETE' });
  },

  async logout(): Promise<void> {
    try {
      await apiClient<void>('/api/auth/logout', { method: 'POST' });
    } catch {
      // The local session is cleared regardless of whether revocation succeeded.
    } finally {
      removeStoredToken();
    }
  },
};
