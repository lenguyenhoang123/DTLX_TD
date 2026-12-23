import { useMemo, useState, type FormEvent } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Plus, Pencil, Trash2, X, Clock } from 'lucide-react';
import { toast } from 'sonner';
import type { CellContext, ColumnDef } from '@tanstack/react-table';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DataTable } from '@/components/shared/DataTable';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { MODULES, type Module, type Field } from './modules';
import type { RecordRow, Records } from './domain';
import { useTrainingSnapshot, useTrainingActions } from './use-training';
import { PreviewAuditList } from './PreviewAuditList';
function labelFor(records: Records, field: Field, value: string) {
  if (field.relation) {
    const mod = MODULES.find((m) => m.key === field.relation);
    const record = records[field.relation].find((r) => r.id === value);
    return mod && record ? record.values[mod.labelKey] : '—';
  }
  if (field.key === 'identity') return value ? '••••' + value.slice(-4) : '—';
  if (field.key === 'amount' || field.key === 'fee')
    return Number(value || 0).toLocaleString('vi-VN') + ' đ';
  if (field.type === 'date' && value) return value.split('-').reverse().join('/');
  return value || '—';
}
export default function RecordPage({
  module, readOnly = false, canCreate = !readOnly, canEdit = !readOnly,
}: {
  module: Module;
  readOnly?: boolean;
  canCreate?: boolean;
  canEdit?: boolean;
}) {
  const { records, audit } = useTrainingSnapshot();
  const mutation = useTrainingActions();
  const [editing, setEditing] = useState<RecordRow | null>(null);
  const [deleting, setDeleting] = useState<RecordRow | null>(null);
  const [historyFor, setHistoryFor] = useState<RecordRow | null>(null);
  const [reason, setReason] = useState('');
  const [deleteReason, setDeleteReason] = useState('');
  const [error, setError] = useState('');
  const columns = useMemo<ColumnDef<RecordRow>[]>(() => {
    const fields: ColumnDef<RecordRow>[] = [
      ...module.columns.map((key) => {
        const f = module.fields.find((x) => x.key === key)!;
        return {
          id: key,
          header: f.label,
          accessorFn: (r: RecordRow) => labelFor(records, f, r.values[key]),
          cell: ({ getValue }: CellContext<RecordRow, unknown>) => {
            const value = String(getValue());
            if (
              [
                'status',
                'stage',
                'datStatus',
                'feeStatus',
                'theory',
                'simulation',
                'yard',
                'road',
              ].includes(key) &&
              value !== '—'
            ) {
              const good = [
                'Đang dạy',
                'Đang hoạt động',
                'Hoàn thành',
                'Còn hạn',
                'Đã cấp giấy phép',
                'Đã thi',
                'Đạt',
                'Đạt tốt nghiệp',
                'Đã đóng',
                'Đã gửi',
                'Đã gửi Sở',
                'Hoạt động',
              ].includes(value);
              const bad = ['Huỷ', 'Đã khoá', 'Thi lại', 'Không đạt', 'Vắng thi'].includes(value);
              const warn = [
                'Tạm nghỉ',
                'Chưa gắn',
                'Chưa truyền',
                'Sắp khai giảng',
                'Sắp thi',
                'Chưa thi',
                'Chưa đóng',
                'Bản nháp',
              ].includes(value);
              return (
                <span className={cn('ops-status', good && 'good', bad && 'bad', warn && 'warn')}>
                  {value}
                </span>
              );
            }
            return (
              <span
                className={key === module.labelKey ? 'font-semibold text-slate-800' : undefined}
              >
                {value}
              </span>
            );
          },
        };
      }),
    ];
    if (readOnly && !canEdit) return fields;
    return [
      ...fields,
      {
        id: 'actions',
        header: 'Thao tác',
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex gap-1">
            {canEdit && <Button
              variant="ghost"
              className="ops-row-action"
              title="Chỉnh sửa"
              aria-label="Chỉnh sửa"
              onClick={() => {
                setError('');
                setReason('');
                setEditing(row.original);
              }}
            >
              <Pencil className="h-4 w-4" />
            </Button>}
            {!readOnly && <Button
              variant="ghost"
              className="ops-row-action"
              title="Xoá"
              aria-label="Xoá"
              onClick={() => { setDeleteReason(''); setDeleting(row.original); }}
            >
              <Trash2 className="h-4 w-4 text-destructive" />
            </Button>}
            <Button
              variant="ghost"
              className="ops-row-action"
              title="Lịch sử"
              aria-label="Lịch sử"
              onClick={() => setHistoryFor(row.original)}
            >
              <Clock className="h-4 w-4" />
            </Button>
          </div>
        ),
      },
    ];
  }, [canEdit, module, readOnly, records]);
  function openNew() {
    setError('');
    setReason('');
    setEditing({
      id: crypto.randomUUID(),
      values: Object.fromEntries(module.fields.map((f) => [f.key, f.options?.[0] ?? ''])),
    });
  }
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!editing || mutation.isPending) return;
    setError('');
    try {
      await mutation.mutateAsync({
        type: 'save',
        entity: module.key,
        row: editing,
        reason: reason.trim() || undefined,
      });
      toast.success('Đã lưu dữ liệu thử nghiệm');
      setReason('');
      setEditing(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể lưu bản ghi.');
    }
  }
  const recordHistory = historyFor
    ? audit.filter((entry) => entry.entity === module.key && entry.entityId === historyFor.id)
    : [];
  return (
    <section>
      <header className="ops-page-heading">
        <div>
          <h1 className="text-2xl font-semibold">{module.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{module.description}</p>
        </div>
        {canCreate && <Button onClick={openNew}>
          <Plus className="h-4 w-4" />
          {module.add}
        </Button>}
      </header>
      <DataTable
        data={records[module.key]}
        columns={columns}
        searchPlaceholder={'Tìm trong ' + module.title.toLocaleLowerCase('vi-VN') + '...'}
      />
      <Dialog.Root
        open={!!editing}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="ui-overlay fixed inset-0 z-40" />
          <Dialog.Content className="ops-record-dialog ui-modal fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[12px] bg-card shadow-xl">
            <div className="ops-dialog-head">
              <div>
                <Dialog.Title className="text-xl font-semibold">
                  {editing && records[module.key].some((r) => r.id === editing.id)
                    ? 'Chỉnh sửa'
                    : module.add}
                </Dialog.Title>
                <Dialog.Description className="mt-1 text-sm text-muted-foreground">
                  Chỉ nhập dữ liệu giả lập, không sử dụng thông tin cá nhân thực tế.
                </Dialog.Description>
              </div>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Đóng biểu mẫu"
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-md hover:bg-slate-100"
                >
                  <X size={19} />
                </button>
              </Dialog.Close>
            </div>
            {editing && (
              <form onSubmit={submit} className="ops-dialog-form space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  {module.fields.map((f) => {
                    const value = editing.values[f.key] ?? '';
                    const change = (v: string) =>
                      setEditing((old) =>
                        old ? { ...old, values: { ...old.values, [f.key]: v } } : old,
                      );
                    const related = f.relation
                      ? MODULES.find((m) => m.key === f.relation)
                      : undefined;
                    return (
                      <label key={f.key} className="space-y-1.5 text-sm font-medium">
                        <span>
                          {f.label}
                          {f.required ? ' *' : ''}
                        </span>
                        {f.type === 'select' ? (
                          <select
                            className="ui-select ui-select-standalone h-[38px] w-full rounded-[8px] border border-input bg-card px-3 text-[13.5px] font-medium"
                            required={f.required}
                            value={value}
                            onChange={(e) => change(e.target.value)}
                          >
                            <option value="">-- Chọn --</option>
                            {f.relation
                              ? records[f.relation].map((r) => (
                                  <option key={r.id} value={r.id}>
                                    {r.values[related?.labelKey || 'name']}
                                  </option>
                                ))
                              : f.options?.map((o) => <option key={o}>{o}</option>)}
                          </select>
                        ) : (
                          <Input
                            type={f.type || 'text'}
                            required={f.required}
                            min={f.min}
                            step={f.type === 'number' ? 'any' : undefined}
                            value={value}
                            onChange={(e) => change(e.target.value)}
                          />
                        )}
                      </label>
                    );
                  })}
                </div>
                {editing && records[module.key].some((r) => r.id === editing.id) && (
                  <label className="block space-y-1.5 text-sm font-medium">
                    <span>Lý do thay đổi (bắt buộc khi sửa ô quan trọng)</span>
                    <Input
                      aria-label="Lý do thay đổi"
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                    />
                  </label>
                )}
                {error && (
                  <p role="alert" className="rounded-md bg-destructive-soft p-3 text-sm text-destructive">
                    {error}
                  </p>
                )}
                <div className="ops-dialog-actions">
                  <Dialog.Close asChild>
                    <Button variant="outline">Huỷ</Button>
                  </Dialog.Close>
                  <Button type="submit" disabled={mutation.isPending}>
                    {mutation.isPending ? 'Đang lưu...' : 'Lưu'}
                  </Button>
                </div>
              </form>
            )}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
      <ConfirmDialog
        className="ops-record-dialog"
        open={!!deleting}
        onOpenChange={(open) => {
          if (!open) setDeleting(null);
        }}
        title="Xoá bản ghi?"
        description="Bản ghi đã xoá vẫn khôi phục được từ Nhật ký hoạt động."
        pending={mutation.isPending}
        onConfirm={async () => {
          if (!deleting || mutation.isPending) return;
          try {
            await mutation.mutateAsync({
              type: 'remove',
              entity: module.key,
              id: deleting.id,
              reason: deleteReason.trim() || undefined,
            });
            toast.success('Đã xoá');
            setDeleting(null);
            setDeleteReason('');
          } catch (err) {
            toast.error(err instanceof Error ? err.message : 'Không thể xoá.');
          }
        }}
      >
        <label className="block space-y-1.5 text-sm font-medium">
          <span>Lý do xoá</span>
          <Input
            aria-label="Lý do xoá"
            value={deleteReason}
            onChange={(e) => setDeleteReason(e.target.value)}
          />
        </label>
      </ConfirmDialog>
      <Dialog.Root
        open={!!historyFor}
        onOpenChange={(open) => {
          if (!open) setHistoryFor(null);
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="ui-overlay fixed inset-0 z-40" />
          <Dialog.Content className="ops-record-dialog ui-modal fixed left-1/2 top-1/2 z-50 max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-[12px] bg-card shadow-xl">
            <div className="ops-dialog-head">
              <Dialog.Title className="text-xl font-semibold">Lịch sử bản ghi</Dialog.Title>
              <Dialog.Close asChild>
                <button
                  type="button"
                  aria-label="Đóng lịch sử"
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-md hover:bg-slate-100"
                >
                  <X size={19} />
                </button>
              </Dialog.Close>
            </div>
            <div className="ops-dialog-body">
              <PreviewAuditList
                entries={recordHistory}
                onRestore={async (auditId) => {
                  try {
                    await mutation.mutateAsync({ type: 'restore', auditId });
                    toast.success('Đã khôi phục bản ghi');
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : 'Không thể khôi phục.');
                  }
                }}
              />
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}
