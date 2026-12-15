import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useSearchParams } from "react-router-dom";
import { PublicLayout } from "../components/layout/PublicLayout";
import { ProtectedRoute } from "../components/auth/ProtectedRoute";
import { AdminRoute } from "../components/auth/AdminRoute";
import { TeacherRoute } from "../components/auth/TeacherRoute";
import { PublicRoute } from "../components/auth/PublicRoute";
import { useAuth } from "../contexts/AuthContext";

const AppShell = lazy(() =>
  import("../components/layout/AppShell").then((m) => ({
    default: m.AppShell,
  })),
);

const AdminAcademicPage = lazy(() =>
  import("../pages/admin/AdminAcademicPage").then((m) => ({
    default: m.AdminAcademicPage,
  })),
);
const AcademicDashboardPage = lazy(() =>
  import("../pages/AcademicDashboardPage").then((m) => ({
    default: m.AcademicDashboardPage,
  })),
);

const TeacherStudentsPage = lazy(() =>
  import("../pages/TeacherStudentsPage").then((m) => ({
    default: m.TeacherStudentsPage,
  })),
);

const AdminPage = lazy(() =>
  import("../pages/admin/AdminPage").then((m) => ({ default: m.AdminPage })),
);
const ApprovePage = lazy(() =>
  import("../pages/ApprovePage").then((m) => ({ default: m.ApprovePage })),
);
const AuthVerifyPage = lazy(() =>
  import("../pages/AuthVerifyPage").then((m) => ({
    default: m.AuthVerifyPage,
  })),
);
const CareerUniversePage = lazy(() =>
  import("../pages/CareerUniversePage").then((m) => ({
    default: m.CareerUniversePage,
  })),
);
const ChatPage = lazy(() =>
  import("../pages/ChatPage").then((m) => ({ default: m.ChatPage })),
);
const ContributorsPage = lazy(() =>
  import("../features/contributors/ContributorsPage").then((m) => ({
    default: m.ContributorsPage,
  })),
);
const CreateAccountPage = lazy(() =>
  import("../pages/CreateAccountPage").then((m) => ({
    default: m.CreateAccountPage,
  })),
);
const DocumentsPage = lazy(() =>
  import("../pages/DocumentsPage").then((m) => ({ default: m.DocumentsPage })),
);
const HistoryPage = lazy(() =>
  import("../pages/HistoryPage").then((m) => ({ default: m.HistoryPage })),
);
const InfoPage = lazy(() =>
  import("../pages/InfoPage").then((m) => ({ default: m.InfoPage })),
);
const KnowledgePage = lazy(() =>
  import("../pages/KnowledgePage").then((m) => ({ default: m.KnowledgePage })),
);
const LandingPage = lazy(() =>
  import("../pages/LandingPage").then((m) => ({ default: m.LandingPage })),
);
const LoginPage = lazy(() =>
  import("../pages/LoginPage").then((m) => ({ default: m.LoginPage })),
);
const AdminLoginPage = lazy(() =>
  import("../pages/AdminLoginPage").then((m) => ({
    default: m.AdminLoginPage,
  })),
);
const MapPage = lazy(() =>
  import("../pages/MapPage").then((m) => ({ default: m.MapPage })),
);
const ProfilePage = lazy(() =>
  import("../pages/ProfilePage").then((m) => ({ default: m.ProfilePage })),
);
const ProjectTeamPage = lazy(() =>
  import("../pages/ProjectTeamPage").then((m) => ({
    default: m.ProjectTeamPage,
  })),
);
const RegisterPage = lazy(() =>
  import("../pages/RegisterPage").then((m) => ({ default: m.RegisterPage })),
);
const SettingsPage = lazy(() =>
  import("../pages/SettingsPage").then((m) => ({ default: m.SettingsPage })),
);
const VisionaryPage = lazy(() =>
  import("../pages/VisionaryPage").then((m) => ({ default: m.VisionaryPage })),
);

const TimetableLayout = lazy(() =>
  import("../features/timetable/components/layout/TimetableLayout").then((m) => ({
    default: m.TimetableLayout,
  })),
);
const TimetableOverviewPage = lazy(() =>
  import("../features/timetable/pages/TimetableOverviewPage").then((m) => ({
    default: m.TimetableOverviewPage,
  })),
);
const TimetableClassesPage = lazy(() =>
  import("../features/timetable/pages/TimetableClassesPage").then((m) => ({
    default: m.TimetableClassesPage,
  })),
);
const TimetableLecturersPage = lazy(() =>
  import("../features/timetable/pages/TimetableLecturersPage").then((m) => ({
    default: m.TimetableLecturersPage,
  })),
);
const TimetableRoomsPage = lazy(() =>
  import("../features/timetable/pages/TimetableRoomsPage").then((m) => ({
    default: m.TimetableRoomsPage,
  })),
);
const TimetableExamsPage = lazy(() =>
  import("../features/timetable/pages/TimetableExamsPage").then((m) => ({
    default: m.TimetableExamsPage,
  })),
);
const TimetableChangesPage = lazy(() =>
  import("../features/timetable/pages/TimetableChangesPage").then((m) => ({
    default: m.TimetableChangesPage,
  })),
);
const TimetableSourcesPage = lazy(() =>
  import("../features/timetable/pages/TimetableSourcesPage").then((m) => ({
    default: m.TimetableSourcesPage,
  })),
);
const TimetableSyncPage = lazy(() =>
  import("../features/timetable/pages/TimetableSyncPage").then((m) => ({
    default: m.TimetableSyncPage,
  })),
);

/** Old `/approve` links go to the increase-request page and keep their `?type=`. */
function ApproveRedirect() {
  const [params] = useSearchParams();
  const query = params.toString();
  return <Navigate to={query ? `/request?${query}` : "/request"} replace />;
}

function MapShellSwitch() {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <AppShell /> : <PublicLayout />;
}

function MapRoutePage() {
  const { isAuthenticated } = useAuth();
  return <MapPage embedded={isAuthenticated} />;
}

/**
 * Shared element for `/chat` (new chat) and `/c/:id` (existing chat).
 * Old `/chat?id=X` links redirect to `/c/X`.
 *
 * The fixed key keeps ChatPage mounted when a new chat's URL changes from
 * /chat to /c/:id, so the reply that is still streaming is not cancelled.
 */
function ChatEntry() {
  const [params] = useSearchParams();
  const legacyId = params.get("id");
  if (legacyId)
    return <Navigate to={`/c/${encodeURIComponent(legacyId)}`} replace />;
  return <ChatPage key="chat" />;
}

/**
 * Backward-compatible `/academic` entry:
 * - Admins are redirected to the unified Academic Analytics hub (`/admin/academic`).
 * - Students retain full access to their personal Academic Evaluation dashboard
 *   without exposing administrative data.
 */
function AcademicRouteEntry() {
  const { isAdmin } = useAuth();
  if (isAdmin) {
    return <Navigate to="/admin/academic" replace />;
  }
  return <AcademicDashboardPage />;
}

export function AppRouter() {
  return (
    <Suspense fallback={null}>
      <Routes>
      {/* PUBLIC ROUTES */}
      <Route element={<PublicLayout />}>
        <Route
          path="/about"
          element={
            <InfoPage
              title="About IT UPD GenAI"
              eyebrow="A shared intelligence"
              body="A university assistant shaped by the people, language, and questions of Phương Đông."
            />
          }
        />
        <Route path="/donate" element={<ProjectTeamPage />} />
        {/* Token and storage increase requests only; account access requests were retired. */}
        <Route path="/request" element={<ApprovePage />} />
        {/* Old path, kept so existing /approve links and bookmarks keep working. */}
        <Route path="/approve" element={<ApproveRedirect />} />
        <Route path="/contributors" element={<ContributorsPage />} />

        {/* MICROSOFT OAUTH REDIRECT: {origin}/callback is the default redirect URI.
            /auth/callback stays for sign-ins already registered under the old URI. */}
        <Route path="/callback" element={<AuthVerifyPage />} />
        <Route path="/auth/callback" element={<AuthVerifyPage />} />

        {/* Public on purpose: it creates the first account. The one-time key
            printed to the backend console is what protects it. */}
        <Route path="/admin/create" element={<CreateAccountPage />} />

        {/* Landing Page accessible to both guests and signed-in users via SPA navigation */}
        <Route path="/" element={<LandingPage />} />

        {/* CÁC ROUTE CHỈ CHO NGƯỜI CHƯA ĐĂNG NHẬP */}
        <Route element={<PublicRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
      </Route>

      {/* BẢN ĐỒ CAMPUS & ĐỊNH HƯỚNG PHÁT TRIỂN: mở được cả khi chưa đăng nhập và khi đã vào AppShell */}
      <Route element={<MapShellSwitch />}>
        <Route path="/map" element={<MapRoutePage />} />
        <Route path="/development" element={<VisionaryPage />} />
        <Route path="/visionary" element={<VisionaryPage />} />
      </Route>

      {/* PROTECTED ROUTES: CHỈ TRUY CẬP ĐƯỢC SAU KHI ĐƯỢC CẤP QUYỀN (PERMISSION) */}
      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          {/* One shared element (same key) for both paths: a new chat moves from
              /chat to /c/:id mid-stream, and remounting would cancel the reply. */}
          <Route path="/chat" element={<ChatEntry />} />
          <Route path="/c/:id" element={<ChatEntry />} />
          <Route
            path="/chat/career-universe"
            element={<CareerUniversePage />}
          />
          <Route path="/chat/contributors" element={<ContributorsPage />} />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/knowledge" element={<KnowledgePage />} />
          <Route path="/documents" element={<DocumentsPage />} />
          <Route path="/academic" element={<AcademicRouteEntry />} />
          <Route
            path="/reports"
            element={<Navigate to="/admin/academic?tab=notifications" replace />}
          />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/settings" element={<SettingsPage />} />
          <Route element={<TeacherRoute />}>
            <Route path="/teacher/students" element={<TeacherStudentsPage />} />
          </Route>
          <Route element={<AdminRoute />}>
            <Route path="/admin" element={<AdminPage />} />
            <Route path="/admin/academic" element={<AdminAcademicPage />} />
            <Route path="/admin/timetable" element={<TimetableLayout />}>
              <Route index element={<TimetableOverviewPage />} />
              <Route path="classes" element={<TimetableClassesPage />} />
              <Route path="lecturers" element={<TimetableLecturersPage />} />
              <Route path="rooms" element={<TimetableRoomsPage />} />
              <Route path="exams" element={<TimetableExamsPage />} />
              <Route path="changes" element={<TimetableChangesPage />} />
              <Route path="sources" element={<TimetableSourcesPage />} />
              <Route path="sync" element={<TimetableSyncPage />} />
            </Route>
          </Route>
        </Route>
      </Route>

      {/* FALLBACK */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
}

export default AppRouter;
