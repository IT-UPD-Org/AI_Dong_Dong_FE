import { StudentManagementWorkspace } from "../components/academic-analytics/StudentManagementWorkspace";

/**
 * Teacher / advisor student management at `/teacher/students`.
 * Shows only the classes assigned to the signed-in account (checked by the server)
 * and never includes the admin training-program tabs.
 */
export function TeacherStudentsPage() {
  return (
    <main className="w-full min-w-0 px-4 py-5 sm:px-6 sm:py-6">
      <StudentManagementWorkspace />
    </main>
  );
}
