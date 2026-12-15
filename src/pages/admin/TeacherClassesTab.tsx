import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { Download, Loader2, Plus, Upload } from "lucide-react";
import { toast } from "sonner";

import {
  CLASS_ROSTER_PAGE_SIZE,
  ROSTER_CSV_MAX_BYTES,
  TEACHER_CLASS_PAGE_SIZE,
  teacherClassesApi,
  type AdminTeacherClass,
  type ClassRosterStudent,
  type RosterImportResult,
  type TeacherClassAssignment,
} from "../../api/teacherClasses.api";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import type { ManagedClassStatus, TeacherAdvisorRole } from "../../types/teacher";
import {
  ListState,
  Pager,
  inputClass,
  primaryButtonClass,
  secondaryButtonClass,
  useAdminUserLookup,
  usePagedList,
} from "./shared";

const ROLE_OPTIONS: { value: TeacherAdvisorRole; label: string }[] = [
  { value: "homeroom_teacher", label: "Giảng viên chủ nhiệm" },
  { value: "academic_advisor", label: "Cố vấn học tập" },
  { value: "homeroom_and_advisor", label: "Chủ nhiệm + Cố vấn" },
];

const STATUS_LABELS: Record<ManagedClassStatus, string> = {
  active: "Đang hoạt động",
  archived: "Lưu trữ",
};

/** Header plus one example row; the backend needs exactly these three columns. */
const ROSTER_CSV_TEMPLATE =
  "student_code,full_name,email\n2201020001,Nguyễn Văn A,2201020001@pduni.edu.vn\n";

function downloadRosterTemplate() {
  // BOM so Excel opens the file as UTF-8.
  const blob = new Blob(["\ufeff", ROSTER_CSV_TEMPLATE], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "class-roster-template.csv";
  link.click();
  URL.revokeObjectURL(url);
}

function roleLabel(role: TeacherAdvisorRole): string {
  return ROLE_OPTIONS.find((o) => o.value === role)?.label ?? role;
}

interface ClassFormState {
  class_id: string;
  class_name: string;
  academic_year: string;
  major: string;
  status: ManagedClassStatus;
}

const EMPTY_FORM: ClassFormState = {
  class_id: "",
  class_name: "",
  academic_year: "",
  major: "",
  status: "active",
};

/** Create a class, or edit the mutable fields of an existing one (`class_id` is fixed). */
function ClassForm({
  editing,
  onSaved,
  onCancelEdit,
}: {
  editing: AdminTeacherClass | null;
  onSaved: (cls: AdminTeacherClass) => void;
  onCancelEdit: () => void;
}) {
  const [form, setForm] = useState<ClassFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(
      editing
        ? {
            class_id: editing.class_id,
            class_name: editing.class_name,
            academic_year: editing.academic_year,
            major: editing.major,
            status: editing.status,
          }
        : EMPTY_FORM,
    );
  }, [editing]);

  const set = (patch: Partial<ClassFormState>) => setForm((prev) => ({ ...prev, ...patch }));
  const canSubmit =
    form.class_id.trim() !== "" && form.class_name.trim() !== "" && !saving;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setSaving(true);
    try {
      const fields = {
        class_name: form.class_name.trim(),
        academic_year: form.academic_year.trim(),
        major: form.major.trim(),
        status: form.status,
      };
      const saved = editing
        ? await teacherClassesApi.update(editing.class_id, fields)
        : await teacherClassesApi.create({ class_id: form.class_id.trim(), ...fields });
      toast.success(editing ? "Đã cập nhật lớp." : "Đã tạo lớp mới.");
      if (!editing) setForm(EMPTY_FORM);
      onSaved(saved);
    } catch (err) {
      toast.error((err as Error).message || "Không thể lưu lớp.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-border bg-card p-4">
      <h3 className="font-semibold text-foreground">
        {editing ? `Sửa lớp ${editing.class_id}` : "Tạo lớp mới"}
      </h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <label className="text-xs text-muted-foreground">
          Mã lớp
          <input
            value={form.class_id}
            onChange={(e) => set({ class_id: e.target.value })}
            disabled={editing !== null}
            placeholder="7254801B01"
            className={`${inputClass} mt-1 disabled:opacity-60`}
          />
        </label>
        <label className="text-xs text-muted-foreground">
          Tên lớp
          <input
            value={form.class_name}
            onChange={(e) => set({ class_name: e.target.value })}
            className={`${inputClass} mt-1`}
          />
        </label>
        <label className="text-xs text-muted-foreground">
          Năm học
          <input
            value={form.academic_year}
            onChange={(e) => set({ academic_year: e.target.value })}
            placeholder="2025-2026"
            className={`${inputClass} mt-1`}
          />
        </label>
        <label className="text-xs text-muted-foreground">
          Ngành
          <input
            value={form.major}
            onChange={(e) => set({ major: e.target.value })}
            className={`${inputClass} mt-1`}
          />
        </label>
        <label className="text-xs text-muted-foreground">
          Trạng thái
          <select
            value={form.status}
            onChange={(e) => set({ status: e.target.value as ManagedClassStatus })}
            className={`${inputClass} mt-1 cursor-pointer`}
          >
            <option value="active">{STATUS_LABELS.active}</option>
            <option value="archived">{STATUS_LABELS.archived}</option>
          </select>
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="submit" className={primaryButtonClass} disabled={!canSubmit}>
          {saving ? <Loader2 className="animate-spin" size={16} /> : <Plus size={16} />}
          {editing ? "Lưu thay đổi" : "Tạo lớp"}
        </button>
        {editing && (
          <button type="button" className={secondaryButtonClass} onClick={onCancelEdit}>
            Hủy sửa
          </button>
        )}
      </div>
    </form>
  );
}

/** Teacher assignments for one class. Only user IDs are stored; accounts and roles are not changed here. */
function AssignmentsPanel({ classId }: { classId: string }) {
  const [items, setItems] = useState<TeacherClassAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [userId, setUserId] = useState("");
  const [role, setRole] = useState<TeacherAdvisorRole>("homeroom_teacher");
  const [lookupId, setLookupId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const lookup = useAdminUserLookup(lookupId);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setItems(await teacherClassesApi.getAssignments(classId));
    } catch (err) {
      setItems([]);
      setError((err as Error).message || "Không thể tải danh sách phân công.");
    } finally {
      setLoading(false);
    }
  }, [classId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(assignment: TeacherClassAssignment) {
    setBusyId(assignment.teacher_user_id);
    try {
      await teacherClassesApi.saveAssignment(classId, assignment);
      toast.success(assignment.active ? "Đã lưu phân công." : "Đã tắt phân công.");
      await load();
    } catch (err) {
      toast.error((err as Error).message || "Không thể lưu phân công.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    const id = userId.trim();
    if (!id) return;
    await save({ teacher_user_id: id, role, active: true });
    setUserId("");
    setLookupId(null);
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h3 className="font-semibold text-foreground">Phân công giảng viên</h3>
      <p className="mt-1 text-xs text-muted-foreground">
        Nhập ID người dùng của giảng viên (xem ở tab Người dùng). Việc phân công không thay đổi vai trò tài khoản.
      </p>

      <form onSubmit={handleAdd} className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
        <label className="flex-1 text-xs text-muted-foreground">
          ID người dùng
          <input
            value={userId}
            onChange={(e) => {
              setUserId(e.target.value);
              setLookupId(null);
            }}
            className={`${inputClass} mt-1 font-mono`}
          />
        </label>
        <label className="text-xs text-muted-foreground">
          Vai trò
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as TeacherAdvisorRole)}
            className={`${inputClass} mt-1 cursor-pointer`}
          >
            {ROLE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className={secondaryButtonClass}
          disabled={!userId.trim()}
          onClick={() => setLookupId(userId.trim())}
        >
          Kiểm tra
        </button>
        <button type="submit" className={primaryButtonClass} disabled={!userId.trim() || busyId !== null}>
          Phân công
        </button>
      </form>
      {lookupId && (
        <p className="mt-2 text-xs text-muted-foreground" aria-live="polite">
          {lookup.status === "loading" && "Đang tìm người dùng..."}
          {lookup.status === "missing" && "Không tìm thấy người dùng có ID này."}
          {lookup.status === "error" && "Không thể tra cứu người dùng."}
          {lookup.user &&
            `${lookup.user.display_name || lookup.user.email} · ${lookup.user.email} · vai trò tài khoản: ${lookup.user.role}`}
        </p>
      )}

      <div className="mt-3">
        <ListState loading={loading} error={error} empty={items.length === 0} emptyText="Lớp này chưa có giảng viên được phân công.">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID người dùng</TableHead>
                <TableHead>Vai trò</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead className="w-28" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.teacher_user_id}>
                  <TableCell className="font-mono text-xs break-all">{item.teacher_user_id}</TableCell>
                  <TableCell>{roleLabel(item.role)}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {item.active ? "Đang phân công" : "Đã tắt"}
                  </TableCell>
                  <TableCell>
                    <button
                      type="button"
                      className={secondaryButtonClass}
                      disabled={busyId === item.teacher_user_id}
                      onClick={() => void save({ ...item, active: !item.active })}
                    >
                      {item.active ? "Tắt" : "Bật lại"}
                    </button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </ListState>
      </div>
    </section>
  );
}

function ImportSummary({ result }: { result: RosterImportResult }) {
  return (
    <div className="mt-3 space-y-2 rounded-xl border border-border bg-surface/40 p-3 text-sm">
      <p className="text-foreground">
        Thêm mới: <strong>{result.added.length}</strong> · Cập nhật: <strong>{result.updated.length}</strong> · Dòng lỗi:{" "}
        <strong>{result.invalid.length}</strong>
      </p>
      {result.added.length > 0 && (
        <details>
          <summary className="cursor-pointer text-xs text-muted-foreground">Mã sinh viên thêm mới</summary>
          <p className="mt-1 break-all text-xs text-muted-foreground">{result.added.join(", ")}</p>
        </details>
      )}
      {result.updated.length > 0 && (
        <details>
          <summary className="cursor-pointer text-xs text-muted-foreground">Mã sinh viên đã cập nhật</summary>
          <p className="mt-1 break-all text-xs text-muted-foreground">{result.updated.join(", ")}</p>
        </details>
      )}
      {result.invalid.length > 0 && (
        <ul className="list-disc space-y-0.5 pl-5 text-xs text-rose-700 dark:text-rose-300">
          {result.invalid.map((row) => (
            <li key={`${row.row}-${row.message}`}>
              Dòng {row.row}: {row.message}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Class roster: read the current list and import a CSV. Imports never approve accounts or change roles. */
function RosterPanel({ classId, onImported }: { classId: string; onImported: () => void }) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<RosterImportResult | null>(null);

  const loadPage = useCallback(
    (page: number) => teacherClassesApi.listStudents(classId, page, CLASS_ROSTER_PAGE_SIZE),
    [classId],
  );
  const { page, setPage, items, loading, error, reload, totalPages, total } = usePagedList<ClassRosterStudent>(
    loadPage,
    CLASS_ROSTER_PAGE_SIZE,
    classId,
  );

  async function handleFile(file: File | undefined) {
    if (fileInput.current) fileInput.current.value = "";
    if (!file) return;
    if (file.size > ROSTER_CSV_MAX_BYTES) {
      toast.error("Tệp CSV vượt quá 1 MB.");
      return;
    }
    setBusy(true);
    try {
      const res = await teacherClassesApi.importStudents(classId, file);
      setResult(res);
      toast.success(`Đã thêm ${res.added.length}, cập nhật ${res.updated.length} sinh viên.`);
      reload();
      onImported();
    } catch (err) {
      toast.error((err as Error).message || "Không thể nhập danh sách sinh viên.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h3 className="font-semibold text-foreground">
        Danh sách sinh viên{total !== null && <span className="text-muted-foreground"> ({total})</span>}
      </h3>
      <p className="mt-1 text-xs text-muted-foreground">
        CSV UTF-8 gồm 3 cột bắt buộc: student_code, full_name, email (tối đa 1 MB, 5000 dòng). Nhập danh sách không tự
        duyệt tài khoản và không đổi vai trò.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <input
          ref={fileInput}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(e) => void handleFile(e.target.files?.[0])}
        />
        <button type="button" className={primaryButtonClass} disabled={busy} onClick={() => fileInput.current?.click()}>
          {busy ? <Loader2 className="animate-spin" size={16} /> : <Upload size={16} />}
          Nhập file CSV
        </button>
        <button
          type="button"
          onClick={downloadRosterTemplate}
          className="inline-flex items-center gap-1 text-xs font-semibold text-brand-text hover:underline cursor-pointer"
        >
          <Download size={13} />
          Tải file CSV mẫu
        </button>
      </div>
      {result && <ImportSummary result={result} />}

      <div className="mt-3">
        <ListState loading={loading} error={error} empty={items.length === 0} emptyText="Lớp này chưa có sinh viên.">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Mã SV</TableHead>
                <TableHead>Họ tên</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Tài khoản</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-mono text-xs">{s.student_code}</TableCell>
                  <TableCell>{s.full_name}</TableCell>
                  <TableCell className="break-all text-xs">{s.email}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {s.user_id ? "Đã liên kết" : "Chưa đăng nhập"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </ListState>
        <Pager page={page} totalPages={totalPages} loading={loading} onChange={setPage} />
      </div>
    </section>
  );
}

/** Admin tab: manage classes, teacher assignments and the CSV student roster. */
export function TeacherClassesTab() {
  const [editing, setEditing] = useState<AdminTeacherClass | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  const loadPage = useCallback(
    (page: number) => {
      void version;
      return teacherClassesApi.list(page, TEACHER_CLASS_PAGE_SIZE);
    },
    [version],
  );
  const { page, setPage, items, loading, error, totalPages, total } = usePagedList<AdminTeacherClass>(
    loadPage,
    TEACHER_CLASS_PAGE_SIZE,
  );

  const refresh = () => setVersion((v) => v + 1);

  return (
    <div className="space-y-6">
      <section>
        <h2 className="text-lg font-semibold text-foreground">Lớp &amp; phân công</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Quản lý lớp, phân công giảng viên chủ nhiệm / cố vấn học tập và danh sách sinh viên. Giảng viên chỉ xem được
          các lớp được phân công và chỉ thấy tóm tắt hội thoại của sinh viên, không thấy nội dung tin nhắn gốc.
        </p>
      </section>

      <ClassForm
        editing={editing}
        onCancelEdit={() => setEditing(null)}
        onSaved={(cls) => {
          setEditing(null);
          setSelectedId(cls.class_id);
          refresh();
        }}
      />

      <section>
        <h3 className="font-semibold text-foreground">
          Danh sách lớp{total !== null && <span className="text-muted-foreground"> ({total})</span>}
        </h3>
        <div className="mt-3">
          <ListState loading={loading} error={error} empty={items.length === 0} emptyText="Chưa có lớp nào.">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Mã lớp</TableHead>
                  <TableHead>Tên lớp</TableHead>
                  <TableHead>Năm học</TableHead>
                  <TableHead>Ngành</TableHead>
                  <TableHead>Sĩ số</TableHead>
                  <TableHead>Trạng thái</TableHead>
                  <TableHead className="w-44" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((cls) => (
                  <TableRow key={cls.class_id} className={selectedId === cls.class_id ? "bg-brand-soft/40" : undefined}>
                    <TableCell className="font-mono text-xs">{cls.class_id}</TableCell>
                    <TableCell>{cls.class_name}</TableCell>
                    <TableCell className="text-xs">{cls.academic_year}</TableCell>
                    <TableCell className="text-xs">{cls.major}</TableCell>
                    <TableCell className="tabular-nums text-xs">{cls.student_count ?? "—"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{STATUS_LABELS[cls.status]}</TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          className={secondaryButtonClass}
                          onClick={() => setSelectedId(selectedId === cls.class_id ? null : cls.class_id)}
                        >
                          {selectedId === cls.class_id ? "Đóng" : "Quản lý"}
                        </button>
                        <button type="button" className={secondaryButtonClass} onClick={() => setEditing(cls)}>
                          Sửa
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ListState>
          <Pager page={page} totalPages={totalPages} loading={loading} onChange={setPage} />
        </div>
      </section>

      {selectedId && (
        <div key={selectedId} className="space-y-6">
          <h3 className="text-base font-semibold text-foreground">
            Lớp <span className="font-mono">{selectedId}</span>
          </h3>
          <AssignmentsPanel classId={selectedId} />
          <RosterPanel classId={selectedId} onImported={refresh} />
        </div>
      )}
    </div>
  );
}
