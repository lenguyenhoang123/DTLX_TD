// V5.5 CN-B06 — Giao việc Ban Giám hiệu / điều hành: danh sách + lọc
// (trạng thái, đơn vị, quá hạn, sắp hạn, của tôi), tạo & giao
// (task:manage), cập nhật tiến độ + hoàn thành (task:update — BE chỉ
// cho assignee/manage; DONE bất biến).
import { useState } from 'react';
import { SchoolManagementSummary } from './SchoolManagementSummary';
import { CheckCircle2, Eye, Pencil, PlayCircle, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useIfMatchHeader } from '@/lib/if-match';
import { HistoryDisclosure } from '@/components/features/admin/operations/audit/HistoryDisclosure';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { Can } from '@/auth/PermissionGuard';
import { useSearchParams } from 'react-router-dom';
import { useDeepLinkParam } from '@/hooks/use-deep-link';
import { useServerList } from '@/hooks/use-server-list';
import { queryClient } from '@/lib/query-client';
import { getErrorMessage } from '@/utils/error';
import { useListUsers } from '@/api/endpoints/users/users';
import {
  useCompleteTask,
  useCreateTask,
  useGetTask,
  useListOrgUnits,
  useListResolutions,
  useListTasks,
  useProgressTask,
  useUpdateTask,
} from '@/api/endpoints/governance/governance';
import type { ListTasks200DataItem } from '@/api/models';
import { useAuthStore } from '@/stores/auth';
import { DetailRow } from '../common';
import { fmtDate } from '../format';
import { taskStatusBadge, TASK_STATUS_LABELS } from './governance-meta';
import { createTaskBody, receiverOptions, taskForm, updateTaskBody } from './task-form';

type Task = ListTasks200DataItem;

function invalidate() {
  void queryClient.invalidateQueries({ queryKey: ['/api/v1/governance'] });
  return queryClient.invalidateQueries({ queryKey: ['/api/v1/tasks'] });
}

export default function TasksPage({ schoolPath }: { schoolPath?: (page: string) => string }) {
  const me = useAuthStore((s) => s.user);
  const [params] = useSearchParams();
  const list = useServerList<{
    status?: string;
    overdue?: string;
    due_soon?: string;
    org_unit_id?: string;
    mine?: string;
  }>({
    perPage: 15,
    sort: 'created_at',
    filters: { org_unit_id: params.get('org_unit_id') ?? undefined },
  });
  const query = useListTasks(list.params);
  const permissions = useAuthStore((s) => s.permissions);
  const units = useListOrgUnits({}, { query: { enabled: permissions.has('org:read') } });
  const users = useListUsers({ per_page: 100 }, {
    query: { enabled: permissions.has('user:read') && permissions.has('task:manage') },
  });
  const resolutions = useListResolutions({ per_page: 100 }, {
    query: { enabled: permissions.has('resolution:read') && permissions.has('task:manage') },
  });
  const [form, setForm] = useState<Task | 'new' | null>(null);
  const [viewingId, setViewingId] = useState('');
  useDeepLinkParam('task', setViewingId);
  const detail = useGetTask(viewingId, { query: { enabled: !!viewingId } });
  const listedViewing = viewingId
    ? (query.data?.data ?? []).find((task) => task.id === viewingId)
    : undefined;
  const viewing = listedViewing ?? detail.data?.data ?? null;
  const quickDone = useCompleteTask();
  const [progressing, setProgressing] = useState<Task | null>(null);
  const [completing, setCompleting] = useState<Task | null>(null);

  const unitOptions = (units.data?.data ?? []).map((u) => ({ id: u.id, label: u.name }));
  const userOptions = (users.data?.data ?? [])
    .map((u) => ({ id: u.id ?? '', label: u.full_name ?? u.username ?? '' }))
    .filter((o) => o.id);
  const resolutionOptions = (resolutions.data?.data ?? [])
    .filter((r) => r.status !== 'DONE' && r.status !== 'CANCELLED')
    .map((r) => ({ id: r.id, label: `${r.number} — ${r.title}` }));

  const receivers = receiverOptions(units.data?.data ?? []);
  const markDone = (t: Task) =>
    quickDone.mutate(
      { id: t.id, data: {} },
      {
        onSuccess: () => {
          toast.success('Đã xong');
          void invalidate();
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );

  const openState = (t: Task) => t.status !== 'DONE' && t.status !== 'CANCELLED';

  const columns: ServerColumn<Task>[] = [
    {
      id: 'title',
      header: 'Công việc',
      sortKey: 'title',
      cell: (t) => (
        <span className="font-medium">
          {t.title}
          {t.assignee_user_id === me?.id && (
            <span className="ml-2 text-xs text-primary">· của tôi</span>
          )}
        </span>
      ),
    },
    { id: 'assigner', header: 'Người giao', cell: (t) => t.assigner_name || '—' },
    { id: 'assignee', header: 'Người phụ trách', cell: (t) => t.assignee_name || '—' },
    { id: 'unit', header: 'Đơn vị', cell: (t) => t.org_unit_name || '—' },
    {
      id: 'resolution',
      header: 'Nghị quyết',
      cell: (t) => t.resolution_number || '—',
    },
    { id: 'assigned', header: 'Ngày giao', cell: (t) => fmtDate(t.assigned_date) },
    { id: 'due', header: 'Thời hạn', sortKey: 'due_date', cell: (t) => fmtDate(t.due_date) },
    {
      id: 'status',
      header: 'Trạng thái',
      sortKey: 'status',
      cell: (t) => taskStatusBadge(t.status, t.overdue),
    },
    {
      id: 'done',
      header: '',
      cell: (t) =>
        t.can_complete ? (
          <Button
            variant="outline"
            size="sm"
            disabled={quickDone.isPending}
            onClick={(e) => {
              e.stopPropagation();
              markDone(t);
            }}
          >
            Đã xong
          </Button>
        ) : null,
    },
    {
      id: 'actions',
      header: 'Thao tác',
      cell: (t) => (
        <div className="ui-row-actions">
          <Button
            variant="ghost"
            className="ops-row-action"
            title="Chi tiết"
            aria-label="Chi tiết"
            onClick={() => setViewingId(t.id)}
          >
            <Eye className="h-4 w-4" />
          </Button>
          <Can permission="task:manage">
            <Button
              variant="ghost"
              className="ops-row-action"
              title="Chỉnh sửa"
              aria-label="Chỉnh sửa"
              disabled={!openState(t)}
              onClick={() => setForm(t)}
            >
              <Pencil className="h-4 w-4" />
            </Button>
          </Can>
          {t.can_complete && (
            <>
              <Button
                variant="ghost"
                className="ops-row-action"
                title="Cập nhật tiến độ"
                aria-label="Cập nhật tiến độ"
                disabled={!openState(t)}
                onClick={() => setProgressing(t)}
              >
                <PlayCircle className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                className="ops-row-action"
                title="Ghi kết quả"
                aria-label="Ghi kết quả"
                disabled={!openState(t)}
                onClick={() => setCompleting(t)}
              >
                <CheckCircle2 className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  // Trang Ban Giám hiệu: đúng các cột của mẫu.
  const schoolColumns: ServerColumn<Task>[] = [
    {
      id: 'content',
      header: 'Nội dung',
      cell: (t) => <span className="whitespace-pre-wrap">{t.content || t.title}</span>,
    },
    {
      id: 'unit',
      header: 'Bộ phận nhận',
      cell: (t) => (
        <div>
          {t.org_unit_name || t.assignee_name || '—'}
          {t.org_unit_name && t.assignee_name && (
            <div className="text-xs text-muted-foreground">{t.assignee_name}</div>
          )}
        </div>
      ),
    },
    ...['assigner', 'due', 'status', 'done', 'actions'].flatMap((id) => columns.filter((x) => x.id === id)),
  ];

  return (
    <section>
      <header className="ops-page-heading">
        <div>
          <h1 className="text-2xl font-semibold">{schoolPath ? 'Ban Giám hiệu' : 'Giao việc'}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {schoolPath ? 'Việc chờ ký, duyệt; giao việc cho Trung tâm Đào tạo lái xe và theo dõi kết quả.' : 'Công việc được giao cho đơn vị/người phụ trách: tạo, theo dõi tiến độ và ghi nhận hoàn thành.'}
          </p>
        </div>
        <Can permission="task:manage">
          <Button onClick={() => setForm('new')}>
            <Plus className="h-4 w-4" /> Giao việc
          </Button>
        </Can>
      </header>

      {schoolPath && <SchoolManagementSummary path={schoolPath} onOpenTask={setViewingId} />}
      <ServerTable
        data={query.data?.data}
        meta={query.data?.meta}
        columns={schoolPath ? schoolColumns : columns}
        preferenceKey={schoolPath ? 'school-tasks' : 'tasks'}
        onResetFilters={list.resetFilters}
        filterKey={JSON.stringify(list.filters)}
        rowKey={(t) => t.id}
        isPending={query.isPending}
        isError={query.isError}
        error={query.error}
        onRetry={() => query.refetch()}
        searchInput={list.searchInput}
        onSearchInput={list.setSearchInput}
        searchPlaceholder="Tìm theo tiêu đề công việc..."
        sort={list.sort}
        order={list.order}
        onToggleSort={list.toggleSort}
        page={list.page}
        onPage={list.setPage}
        perPage={list.perPage}
        onPerPage={list.setPageSize}
        toolbar={
          <>
            <Select
              value={list.filters.status ?? ''}
              onChange={(e) => list.setFilter('status', e.target.value || undefined)}
              aria-label="Lọc trạng thái"
              className="w-40"
            >
              <option value="">Mọi trạng thái</option>
              {Object.entries(TASK_STATUS_LABELS).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
            <Select
              value={list.filters.org_unit_id ?? ''}
              onChange={(e) => list.setFilter('org_unit_id', e.target.value || undefined)}
              aria-label="Lọc đơn vị"
              className="w-52"
            >
              <option value="">Mọi đơn vị</option>
              {unitOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </Select>
            <Select
              value={list.filters.mine ?? ''}
              onChange={(e) => list.setFilter('mine', e.target.value || undefined)}
              aria-label="Lọc việc của tôi"
              className="w-40"
            >
              <option value="">Tất cả</option>
              <option value="true">Việc của tôi</option>
            </Select>
            <Select
              value={list.filters.overdue ?? ''}
              onChange={(e) => {
                list.setFilter('overdue', e.target.value || undefined);
                if (e.target.value) list.setFilter('due_soon', undefined);
              }}
              aria-label="Lọc thời hạn"
              className="w-40"
            >
              <option value="">Mọi thời hạn</option>
              <option value="true">Quá hạn</option>
            </Select>
            <Select
              value={list.filters.due_soon ?? ''}
              onChange={(e) => {
                list.setFilter('due_soon', e.target.value || undefined);
                if (e.target.value) list.setFilter('overdue', undefined);
              }}
              aria-label="Lọc sắp đến hạn"
              className="w-40"
            >
              <option value="">—</option>
              <option value="true">Sắp đến hạn (7d)</option>
            </Select>
          </>
        }
      />

      {form !== null && (
        <TaskFormDialog
          task={form}
          unitOptions={receivers}
          userOptions={userOptions}
          resolutionOptions={resolutionOptions}
          onClose={() => setForm(null)}
        />
      )}

      {progressing && <ProgressDialog task={progressing} onClose={() => setProgressing(null)} />}
      {completing && <CompleteDialog task={completing} onClose={() => setCompleting(null)} />}

      <FormDialog
        open={!!viewing}
        onOpenChange={(o) => !o && setViewingId('')}
        title={viewing?.title ?? ''}
      >
        {viewing && (
          <div>
            <DetailRow label="Người giao">{viewing.assigner_name || '—'}</DetailRow>
            <DetailRow label="Người phụ trách">{viewing.assignee_name || '—'}</DetailRow>
            <DetailRow label="Đơn vị thực hiện">{viewing.org_unit_name || '—'}</DetailRow>
            <DetailRow label="Nghị quyết liên quan">{viewing.resolution_number || '—'}</DetailRow>
            <DetailRow label="Ngày giao">{fmtDate(viewing.assigned_date)}</DetailRow>
            <DetailRow label="Thời hạn">{fmtDate(viewing.due_date)}</DetailRow>
            <DetailRow label="Trạng thái">
              {taskStatusBadge(viewing.status, viewing.overdue)}
            </DetailRow>
            <DetailRow label="Nội dung">
              <span className="whitespace-pre-wrap">{viewing.content || '—'}</span>
            </DetailRow>
            <DetailRow label="Ghi chú tiến độ">
              <span className="whitespace-pre-wrap">{viewing.progress_note || '—'}</span>
            </DetailRow>
            <DetailRow label="Kết quả">
              <span className="whitespace-pre-wrap">{viewing.result || '—'}</span>
            </DetailRow>
            <DetailRow label="Hoàn thành lúc">{fmtDate(viewing.completed_at)}</DetailRow>
            <HistoryDisclosure
              key={viewing.id}
              entityType="governance_tasks"
              entityId={viewing.id}
              version={listedViewing?.version ?? viewing.updated_at}
            />
          </div>
        )}
      </FormDialog>
    </section>
  );
}

function TaskFormDialog({
  task,
  unitOptions,
  userOptions,
  resolutionOptions,
  onClose,
}: {
  task: Task | 'new';
  unitOptions: { id: string; label: string }[];
  userOptions: { id: string; label: string }[];
  resolutionOptions: { id: string; label: string }[];
  onClose: () => void;
}) {
  const editing = task === 'new' ? null : task;
  const [f, setF] = useState(() => taskForm(editing, unitOptions[0]?.id));
  const create = useCreateTask({ mutation: { onSuccess: invalidate } });
  const ifMatch = useIfMatchHeader('governance_tasks', editing?.id, editing?.version, onClose);
  // Chờ danh sách mới về rồi mới nhả nút: thao tác kế tiếp phải mang version mới.
  const update = useUpdateTask({ mutation: { onSuccess: invalidate }, request: { headers: ifMatch.header } });
  const pending = create.isPending || update.isPending;

  const ready = !!f.content.trim() && (!!f.org_unit_id || !!f.assignee_user_id) && (!!editing || !!f.due_date);
  // Việc cũ có thể đang gắn đơn vị ngoài năm bộ phận.
  const units = editing?.org_unit_id && !unitOptions.some((o) => o.id === editing.org_unit_id)
    ? [{ id: editing.org_unit_id, label: editing.org_unit_name || 'Đơn vị hiện tại' }, ...unitOptions]
    : unitOptions;

  const submit = () => {
    if (!ready || pending) return;
    const onSuccess = () => {
      toast.success(editing ? 'Đã cập nhật công việc' : 'Đã giao việc');
      onClose();
    };
    const onError = (err: unknown) => toast.error(getErrorMessage(err));
    if (editing) update.mutate({ id: editing.id, data: updateTaskBody(f, editing) }, { onSuccess, onError });
    else create.mutate({ data: createTaskBody(f) }, { onSuccess, onError });
  };

  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && onClose()}
      pending={pending}
      title={editing ? 'Sửa việc đã giao' : 'Giao việc'}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Field label="Nội dung" required>
            <textarea
              value={f.content}
              onChange={(e) => setF({ ...f, content: e.target.value })}
              rows={2}
              className="w-full rounded-md border bg-background p-2 text-sm focus:border-primary focus:outline-none"
            />
          </Field>
        </div>
        <Field label="Bộ phận nhận">
          <Select value={f.org_unit_id} onChange={(e) => setF({ ...f, org_unit_id: e.target.value })}>
            {!f.org_unit_id && <option value="">— Chọn bộ phận —</option>}
            {units.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Hạn" required={!editing}>
          <Input
            type="date"
            value={f.due_date}
            onChange={(e) => setF({ ...f, due_date: e.target.value })}
          />
        </Field>
        <Field label="Người phụ trách (không bắt buộc)">
          <Select
            value={f.assignee_user_id}
            onChange={(e) => setF({ ...f, assignee_user_id: e.target.value })}
          >
            {!editing?.assignee_user_id && <option value="">Cả bộ phận</option>}
            {editing?.assignee_user_id && !userOptions.some((o) => o.id === editing.assignee_user_id) && (
              <option value={editing.assignee_user_id}>{editing.assignee_name || 'Người phụ trách hiện tại'}</option>
            )}
            {userOptions.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        {!editing && (
          <Field label="Nghị quyết liên quan (không bắt buộc)">
            <Select
              value={f.resolution_id}
              onChange={(e) => setF({ ...f, resolution_id: e.target.value })}
            >
              <option value="">— Không gắn nghị quyết —</option>
              {resolutionOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {editing && (
          <Field label="Trạng thái">
            <Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
              <option value={editing.status}>{TASK_STATUS_LABELS[editing.status] ?? 'Đã giao'}</option>
              <option value="CANCELLED">Huỷ công việc</option>
            </Select>
          </Field>
        )}
      </div>
      <div className="ops-dialog-actions mt-4">
        <Button variant="outline" onClick={onClose} disabled={pending}>
          Huỷ
        </Button>
        <Button onClick={submit} disabled={!ready} loading={pending}>
          {editing ? 'Lưu' : 'Giao'}
        </Button>
      </div>
    </FormDialog>
  );
}

function ProgressDialog({ task, onClose }: { task: Task; onClose: () => void }) {
  const [note, setNote] = useState(task.progress_note ?? '');
  const ifMatch = useIfMatchHeader('governance_tasks', task.id, task.version, onClose);
  const progress = useProgressTask({ mutation: { onSuccess: invalidate }, request: { headers: ifMatch.header } });
  const submit = () => {
    if (progress.isPending) return;
    progress.mutate(
      { id: task.id, data: { progress_note: note || null, status: 'IN_PROGRESS' } },
      {
        onSuccess: () => {
          toast.success('Đã cập nhật tiến độ');
          onClose();
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };
  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && onClose()}
      pending={progress.isPending}
      title={`Cập nhật tiến độ — ${task.title}`}
      description="Chuyển trạng thái sang Đang làm kèm ghi chú tiến độ."
    >
      <div className="space-y-4">
        <Field label="Ghi chú tiến độ">
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            className="w-full rounded-md border bg-background p-2 text-sm focus:border-primary focus:outline-none"
          />
        </Field>
        <div className="ops-dialog-actions">
          <Button variant="outline" onClick={onClose} disabled={progress.isPending}>
            Huỷ
          </Button>
          <Button onClick={submit} loading={progress.isPending}>
            Cập nhật
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}

function CompleteDialog({ task, onClose }: { task: Task; onClose: () => void }) {
  const [result, setResult] = useState('');
  const complete = useCompleteTask();
  const submit = () => {
    if (complete.isPending) return;
    complete.mutate(
      { id: task.id, data: result.trim() ? { result: result.trim() } : {} },
      {
        onSuccess: () => {
          toast.success('Đã ghi nhận hoàn thành — công việc đóng lại.');
          void invalidate();
          onClose();
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };
  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && onClose()}
      pending={complete.isPending}
      title={`Hoàn thành — ${task.title}`}
      description="Kết quả là bất biến sau khi ghi nhận hoàn thành."
    >
      <div className="space-y-4">
        <Field label="Kết quả thực hiện">
          <textarea
            value={result}
            onChange={(e) => setResult(e.target.value)}
            rows={3}
            className="w-full rounded-md border bg-background p-2 text-sm focus:border-primary focus:outline-none"
          />
        </Field>
        <div className="ops-dialog-actions">
          <Button variant="outline" onClick={onClose} disabled={complete.isPending}>
            Huỷ
          </Button>
          <Button onClick={submit} loading={complete.isPending}>
            Ghi hoàn thành
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}
