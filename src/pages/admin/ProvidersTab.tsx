import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useConfirm } from '../../components/useConfirm';
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ADMIN_PAGE_SIZE, adminApi } from "../../api/admin.api";
import type { JsonSchemaProperty, ProviderInfo, ProviderTypeResponse } from "../../api/types";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "../../components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../components/ui/table";
import { ListState, Pager, inputClass, primaryButtonClass, secondaryButtonClass, usePagedList } from "./shared";

const SECRET_FIELD = /key|secret|token|password/i;

type FormState = { mode: "create" } | { mode: "edit"; provider: ProviderInfo };

export function ProvidersTab() {
  const { confirm, dialog: confirmDialog } = useConfirm();
  const load = useCallback((page: number) => adminApi.getProviders(page), []);
  const list = usePagedList(load, ADMIN_PAGE_SIZE);
  const [types, setTypes] = useState<ProviderTypeResponse[]>([]);
  const [form, setForm] = useState<FormState | null>(null);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .getProviderTypes()
      .then((loaded) => {
        if (!cancelled) setTypes(loaded);
      })
      .catch((err: Error) => {
        if (!cancelled) toast.error(`Không tải được loại provider: ${err.message}`);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const typeNameById = useMemo(
    () => new Map(types.map((t) => [t.provider_id, t.provider_name])),
    [types],
  );

  async function remove(provider: ProviderInfo) {
    const ok = await confirm({
      title: "Xoá provider?",
      description: `Provider "${provider.provider_name}" sẽ bị xoá. Không thể xoá khi vẫn còn model dùng provider này.`,
      confirmLabel: "Xoá",
      destructive: true,
    });
    if (!ok) return;
    try {
      await adminApi.deleteProvider(provider.id);
      toast.success("Đã xoá provider.");
      list.reload();
    } catch (err) {
      // 409 when a model still uses this provider.
      toast.error((err as Error).message);
    }
  }

  const typeName = (id: string) => typeNameById.get(id) ?? id;

  return (
    <section className="min-w-0">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">Kết nối tới các dịch vụ AI. Mỗi model thuộc về một provider.</p>
        <button
          type="button"
          className={`${primaryButtonClass} w-full sm:w-auto`}
          disabled={types.length === 0}
          onClick={() => setForm({ mode: "create" })}
        >
          <Plus size={16} /> Thêm provider
        </button>
      </div>

      <ListState loading={list.loading} error={list.error} empty={list.items.length === 0} emptyText="Chưa có provider.">
        <div className="overflow-x-auto rounded-2xl border border-border bg-card">
          <Table className="min-w-[600px]">
            <TableHeader>
              <TableRow>
                <TableHead className="px-3 sm:px-4">Tên</TableHead>
                <TableHead className="px-3">Loại</TableHead>
                <TableHead className="px-3">ID</TableHead>
                <TableHead className="px-3 sm:px-4 text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.items.map((provider) => (
                <TableRow key={provider.id}>
                  <TableCell className="px-3 sm:px-4 font-medium text-foreground">{provider.provider_name}</TableCell>
                  <TableCell className="px-3 text-foreground">{typeName(provider.provider_type)}</TableCell>
                  <TableCell className="px-3 font-mono text-xs text-muted-foreground">{provider.id}</TableCell>
                  <TableCell className="px-3 sm:px-4 text-right">
                    <div className="flex justify-end gap-1">
                      <button
                        type="button"
                        title="Sửa"
                        aria-label="Sửa"
                        onClick={() => setForm({ mode: "edit", provider })}
                        className="inline-flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-hover hover:text-foreground cursor-pointer"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        type="button"
                        title="Xoá"
                        aria-label="Xoá"
                        onClick={() => remove(provider)}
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
            <ProviderForm
              key={form.mode === "edit" ? form.provider.id : "create"}
              state={form}
              types={types}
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

function stringify(value: unknown): string {
  return value === undefined || value === null ? "" : String(value);
}

function ProviderForm({
  state,
  types,
  onCancel,
  onSaved,
}: {
  state: FormState;
  types: ProviderTypeResponse[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const editing = state.mode === "edit" ? state.provider : null;
  const [providerType, setProviderType] = useState(editing?.provider_type ?? types[0]?.provider_id ?? "");
  const [name, setName] = useState(editing?.provider_name ?? "");
  const [config, setConfig] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(editing?.config ?? {}).map(([k, v]) => [k, stringify(v)])),
  );
  const [saving, setSaving] = useState(false);

  const schema = types.find((t) => t.provider_id === providerType)?.config_schema;
  const properties: Record<string, JsonSchemaProperty> = schema?.properties ?? {};
  const required = new Set(schema?.required ?? []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    // Send only fields with a value so schema defaults (e.g. api_base) apply.
    const cleanConfig = Object.fromEntries(
      Object.entries(config).filter(([key, value]) => key in properties && value.trim() !== ""),
    );
    setSaving(true);
    try {
      if (editing) {
        await adminApi.updateProvider(editing.id, { provider_name: name, config: cleanConfig });
        toast.success("Đã cập nhật provider.");
      } else {
        await adminApi.createProvider({ provider_type: providerType, provider_name: name, config: cleanConfig });
        toast.success("Đã thêm provider.");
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
        <DialogTitle>{editing ? "Sửa provider" : "Thêm provider"}</DialogTitle>
      </DialogHeader>

      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">Loại provider</span>
        <select
          className={inputClass}
          value={providerType}
          disabled={!!editing}
          onChange={(e) => {
            setProviderType(e.target.value);
            setConfig({});
          }}
        >
          {types.map((t) => (
            <option key={t.provider_id} value={t.provider_id}>
              {t.provider_name}
            </option>
          ))}
        </select>
        {editing && <span className="text-xs text-muted-foreground">Không thể đổi loại sau khi tạo.</span>}
      </label>

      <label className="flex flex-col gap-1.5 text-sm">
        <span className="font-medium">Tên hiển thị</span>
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} required maxLength={200} />
      </label>

      {Object.entries(properties).map(([key, prop]) => (
        <label key={key} className="flex flex-col gap-1.5 text-sm">
          <span className="font-medium">
            {prop.title || key}
            {required.has(key) && <span className="text-rose-600 dark:text-rose-400"> *</span>}
          </span>
          <input
            className={`${inputClass} font-mono`}
            type={SECRET_FIELD.test(key) ? "password" : "text"}
            autoComplete="off"
            value={config[key] ?? ""}
            placeholder={prop.default !== undefined ? `Mặc định: ${stringify(prop.default)}` : undefined}
            required={required.has(key)}
            onChange={(e) => setConfig((prev) => ({ ...prev, [key]: e.target.value }))}
          />
          {prop.description && <span className="text-xs text-muted-foreground">{prop.description}</span>}
        </label>
      ))}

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
