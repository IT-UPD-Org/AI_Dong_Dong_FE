import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { ChatPageScaffold } from '../chat/ChatPageScaffold';

/** Shown to a locked account. It stays on the page so there is no redirect loop. */
function LockedAccountNotice({ onLogout }: { onLogout: () => Promise<void> }) {
  return (
    <main className="grid min-h-[100dvh] place-items-center bg-background px-4 py-8">
      <div role="alert" className="w-full max-w-md rounded-2xl border border-border bg-card p-6 text-center shadow-sm">
        <Lock className="mx-auto text-destructive" size={28} aria-hidden="true" />
        <h1 className="mt-3 text-xl font-bold text-foreground">Tài khoản đang bị khóa</h1>
        <p className="mt-2 text-sm text-fg-secondary">
          Tài khoản của bạn hiện không thể sử dụng hệ thống. Vui lòng liên hệ quản trị viên để được mở khóa.
        </p>
        <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => void onLogout()}
            className="inline-flex min-h-11 items-center justify-center rounded-xl bg-foreground px-5 py-2.5 text-sm font-semibold text-background hover:bg-brand hover:text-brand-foreground cursor-pointer"
          >
            Đăng xuất
          </button>
          <Link
            to="/"
            className="inline-flex min-h-11 items-center justify-center rounded-xl border border-border px-5 py-2.5 text-sm font-medium text-foreground hover:bg-hover"
          >
            Về trang chủ
          </Link>
        </div>
      </div>
    </main>
  );
}

export function ProtectedRoute() {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const location = useLocation();

  // Chỉ AuthContext khởi tạo xong mới quyết định.
  // Chỉ hiển thị ChatPageScaffold cho các route chat (/chat, /c/:id)
  // để tránh hiện giao diện chat trên các route khác như /documents, /admin, /history.
  if (isLoading) {
    const isChatPath =
      location.pathname === "/chat" || location.pathname.startsWith("/c/");
    return isChatPath ? <ChatPageScaffold /> : null;
  }

  if (!isAuthenticated) {
    // Lưu lại trang user muốn vào để redirect về sau khi đăng nhập thành công
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  // New accounts are active by default; an explicit block applies to every role, including admins.
  if (user?.state === 'disable') {
    return <LockedAccountNotice onLogout={logout} />;
  }

  return <Outlet />;
}
