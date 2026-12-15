import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';

/**
 * Only teachers and admins may open teacher pages. This is a UX guard; the backend
 * checks the class assignment on every `/api/teacher` endpoint (403 otherwise).
 */
export function TeacherRoute() {
  const { user, isAdmin } = useAuth();
  if (!isAdmin && user?.role !== 'teacher') {
    return <Navigate to="/chat" replace />;
  }
  return <Outlet />;
}
