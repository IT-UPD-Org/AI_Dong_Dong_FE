import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useConfirm } from '../../components/useConfirm';
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ADMIN_PAGE_SIZE, adminApi } from "../../api/admin.api";
import type { ModelInfo, ModelInput, ModelTypeEnum, ProviderInfo } from "../../api/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import { ListState, Pager, inputClass, primaryButtonClass, secondaryButtonClass, usePagedList } from "./shared";

const MODEL_TYPES: { value: ModelTypeEnum; label: string }[] = [
  { value: "instant", label: "Instant (L1)" },
  { value: "standard", label: "Standard (L2)" },
  { value: "detailed", label: "Detailed (L3)" },
];
const MODEL_TYPE_LABELS: Record<ModelTypeEnum, string> = {
  instant: "Instant (L1)",
  standard: "Standard (L2)",
  detailed: "Detailed (L3)",
};

type FormState = { mode: "create" } | { mode: "edit"; model: ModelInfo };

/** Load every provider for the picker; the endpoint pages by 10. */
async function loadAllProviders(): Promise<ProviderInfo[]> {
  const all: ProviderInfo[] = [];
  for (let page = 1; ; page++) {
    const batch = await adminApi.getProviders(page);
    all.push(...batch.items);
    if (page * ADMIN_PAGE_SIZE >= batch.total || batch.items.length === 0) return all;
  }
}

export function ModelsTab() {
  const load = useCallback((page: number) => adminApi.getModels(page), []);
  const list = usePagedList(load, ADMIN_PAGE_SIZE);
  const [providers, setProviders] = useState<ProviderInfo[]>([]);
  const [form, setForm] = useState<FormState | null>(null);
  const { confirm, dialog: confirmDialog } = useConfirm();

  useEffect(() => {
    let cancelled = false;
    loadAllProviders()
      .then((loaded) => {
        if (!cancelled) setProviders(loaded);
      })
      .catch((err: Error) => {
        if (!cancelled) toast.error(`Không tải được provider: ${err.message}`);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const providerNameById = useMemo(
    () => new Map(providers.map((p) => [p.id, p.provider_name])),
    [providers],
  );

  async function remove(model: ModelInfo) {
    const ok = await confirm({
      title: "Xoá model?",
      description: `Model "${model.model_name}" sẽ bị xoá và không còn được dùng để trả lời.`,
      confirmLabel: "Xoá",
      destructive: true,
    });
    if (!ok) return;
    try {
      await adminApi.deleteModel(model.id);
      toast.success("Đã xoá model.");
      list.reload();
    } catch (err) {
      toast.error((err as Error).message);
    }
  }

  const providerName = (id: string) => providerNameById.get(id) ?? id;

  return (
    <section className="min-w-0">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Mỗi mức độ (L1–L3) chọn ngẫu nhiên một model cùng loại để trả lời.
        </p>
        <button
          type="button"
          className={`${primaryButtonClass} w-full sm:w-auto`}
          disabled={providers.length === 0}
          title={providers.length === 0 ? "Cần tạo provider trước" : undefined}
          onClick={() => setForm({ mode: "create" })}
        >
          <Plus size={16} /> Thêm model
        </button>
      </div>

      <ListState loading={list.loading} error={list.error} empty={list.items.length === 0} emptyText="Chưa có model.">
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <Table className="min-w-[640px]">
            <TableHeader>
              <TableRow>
                <TableHead className="px-3 sm:px-4">Tên</TableHead>
                <TableHead className="px-3">Model ID</TableHead>
                <TableHead className="px-3">Loại</TableHead>
                <TableHead className="px-3">Provider</TableHead>
                <TableHead className="px-3 sm:px-4 text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.items.map((model) => (
                <TableRow key={model.id}>
                  <TableCell className="px-3 sm:px-4 font-medium text-foreground">{model.model_name}</TableCell>
                  <TableCell className="px-3 font-mono text-xs text-muted-foreground">{model.model_id}</TableCell>
                  <TableCell className="px-3 text-foreground">{MODEL_TYPE_LABELS[model.model_type] ?? model.model_type}</TableCell>
                  <TableCell className="px-3 text-foreground">{providerName(model.provider_id)}</TableCell>
                  <TableCell className="px-3 sm:px-4 text-right">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        title="Sửa"
                        aria-label="Sửa"
                        onClick={() => setForm({ mode: "edit", model })}
                        className="inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-hover hover:text-foreground cursor-pointer"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        title="Xoá"
                        aria-label="Xoá"
                        onClick={() => remove(model)}
                        className="inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListState>
      <Pager page={list.page} totalPages={list.totalPages} loading={list.loading} onChange={list.setPage} />

      <Dialog open={form !== null} onOpenChange={(open) => !open && setForm(null)}>
        <DialogContent className="sm:max-w-lg max-h-[90dvh] overflow-y-auto">
          {form && (
            <ModelForm
              key={form.mode === "edit" ? form.model.id : "create"}
              state={form}
              providers={providers}
              onCancel={() => setForm(null)}
              onSaved={() => {
                setForm(null);
                list.reload();
              }}
            />
          )}
        </DialogContent>
      </Dialog>
      {confirmDialog}
    </section>
  );
}

function ModelForm({
  state,
  providers,
  onCancel,
  onSaved,
}: {
  state: FormState;
  providers: ProviderInfo[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const editing = state.mode === "edit" ? state.model : null;
  const [values, setValues] = useState<ModelInput>({
    model_id: editing?.model_id ?? "",
    model_name: editing?.model_name ?? "",
    model_type: editing?.model_type ?? "standard",
    provider_id: editing?.provider_id ?? providers[0]?.id ?? "",
  });
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof ModelInput>(key: K, value: ModelInput[K]) =>
    setValues((prev) => ({ ...prev, [key]: value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await adminApi.updateModel(editing.id, values);
        toast.success("Đã cập nhật model.");
      } else {
        await adminApi.createModel(values);
        toast.success("Đã thêm model.");
      }
      onSaved();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>{editing ? "Sửa model" : "Thêm model"}</DialogTitle>
      </DialogHeader>

      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">Tên hiển thị</span>
        <input
          className={inputClass}
          value={values.model_name}
          onChange={(e) => set("model_name", e.target.value)}
          required
          maxLength={200}
        />
      </label>

      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">Model ID</span>
        <input
          className={`${inputClass} font-mono`}
          value={values.model_id}
          placeholder="vd: gpt-4o-mini"
          onChange={(e) => set("model_id", e.target.value)}
          required
          maxLength={200}
        />
        <span className="text-xs text-muted-foreground">Tên model gửi tới API của provider.</span>
      </label>

      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">Loại</span>
        <select
          className={inputClass}
          value={values.model_type}
          onChange={(e) => set("model_type", e.target.value as ModelTypeEnum)}
        >
          {MODEL_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">Provider</span>
        <select
          className={inputClass}
          value={values.provider_id}
          onChange={(e) => set("provider_id", e.target.value)}
          required
        >
          {providers.map((p) => (
            <option key={p.id} value={p.id}>
              {p.provider_name}
            </option>
          ))}
        </select>
      </label>

      <div className="mt-2 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
        <button type="button" className={`${secondaryButtonClass} w-full sm:w-auto`} onClick={onCancel}>
          Huỷ
        </button>
        <button type="submit" className={`${primaryButtonClass} w-full sm:w-auto`} disabled={saving}>
          {saving ? "Đang lưu..." : "Lưu"}
        </button>
      </div>
    </form>
  );
}
