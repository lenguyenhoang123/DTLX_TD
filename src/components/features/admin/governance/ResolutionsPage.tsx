// V5.5 CN-B04 — Nghị quyết Hội đồng trường / Ban điều hành: danh sách
// + lọc trạng thái/quá hạn/đơn vị, tạo/chỉnh sửa (resolution:manage),
// ghi kết quả (resolution:update). Trạng thái do BE chuyển — FE không
// tự suy ra.
import { useState, type ReactNode } from 'react';
import { CheckCircle2, Eye, Pencil, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { useIfMatchHeader } from '@/lib/if-match';
import { HistoryDisclosure } from '@/components/features/admin/operations/audit/HistoryDisclosure';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { Can } from '@/auth/PermissionGuard';
import { useDeepLinkParam } from '@/hooks/use-deep-link';
import { useServerList } from '@/hooks/use-server-list';
import { queryClient } from '@/lib/query-client';
import { getErrorMessage } from '@/utils/error';
import { useAuthStore } from '@/stores/auth';
import {
  useCreateResolution,
  useGetResolution,
  useListOrgUnits,
  useListResolutionAssignees,
  useListResolutions,
  useRecordResult,
  useUpdateResolution,
} from '@/api/endpoints/governance/governance';
import type { ListResolutions200DataItem } from '@/api/models';
import { DetailRow } from '../common';
import { fmtDate } from '../format';
import { resolutionStatusBadge, RESOLUTION_STATUS_LABELS } from './governance-meta';
import { createResolutionBody, resolutionForm, updateResolutionBody } from './resolution-form';
import { findReferenceUnit } from './school-org-reference';

type Resolution = ListResolutions200DataItem;

function invalidate() {
  void queryClient.invalidateQueries({ queryKey: ['/api/v1/governance'] });
  return queryClient.invalidateQueries({ queryKey: ['/api/v1/resolutions'] });
}

export default function ResolutionsPage() {
  return <ResolutionRegister />;
}

export function ResolutionRegister({ school = false, renderHeading }: { school?: boolean; renderHeading?: (openCreate: () => void) => ReactNode }) {
  const list = useServerList<{ status?: string; overdue?: string; org_unit_id?: string }>({
    perPage: 15,
    sort: 'issued_date',
  });
  const query = useListResolutions(list.params);
  const permissions = useAuthStore((s) => s.permissions);
  const units = useListOrgUnits({}, { query: { enabled: permissions.has('org:read') } });
  const assignees = useListResolutionAssignees({ query: { enabled: permissions.has('resolution:manage') } });
  const [form, setForm] = useState<Resolution | 'new' | null>(null);
  const [openedId, setOpenedId] = useState('');
  const [linkedId, setLinkedId] = useState('');
  useDeepLinkParam('resolution', setLinkedId);
  const viewingId = openedId || linkedId;
  const detail = useGetResolution(viewingId, { query: { enabled: !!viewingId } });
  const listedViewing = viewingId
    ? (query.data?.data ?? []).find((resolution) => resolution.id === viewingId)
    : undefined;
  const viewing = listedViewing ?? detail.data?.data ?? null;
  const setViewing = (r: Resolution | null) => {
    setOpenedId(r?.id ?? '');
    setLinkedId('');
  };
  const [resulting, setResulting] = useState<Resolution | null>(null);

  const unitOptions = (units.data?.data ?? []).map((u) => ({ id: u.id, label: u.name }));
  const centerId = findReferenceUnit(
    units.data?.data ?? [], 'Trung tâm Đào tạo lái xe', 'CENTER', ['Trung tâm ĐTLX'],
  )?.id;
  const userOptions = (assignees.data?.data ?? []).map((u) => ({
    id: u.id,
    label:
      (u.role_label ? `${u.full_name} — ${u.role_label}` : u.full_name) +
      (u.org_unit_name ? ` (${u.org_unit_name})` : ''),
  }));

  const columns: ServerColumn<Resolution>[] = [
    {
      id: 'number',
      header: 'Số NQ',
      sortKey: 'number',
      cell: (r) => <span className="font-semibold">{r.number}</span>,
    },
    { id: 'title', header: 'Tiêu đề', cell: (r) => r.title },
    {
      id: 'issued_date',
      header: 'Ngày BH',
      sortKey: 'issued_date',
      cell: (r) => fmtDate(r.issued_date),
    },
    { id: 'unit', header: 'Đơn vị TH', cell: (r) => r.org_unit_name || '—' },
    { id: 'owner', header: 'Người phụ trách', cell: (r) => r.owner_name || '—' },
    { id: 'due', header: 'Thời hạn', sortKey: 'due_date', cell: (r) => fmtDate(r.due_date) },
    {
      id: 'status',
      header: 'Trạng thái',
      sortKey: 'status',
      cell: (r) => resolutionStatusBadge(r.status, r.overdue),
    },
    {
      id: 'actions',
      header: 'Thao tác',
      cell: (r) => (
        <div className="ui-row-actions">
          <Button
            variant="ghost"
            className="ops-row-action"
            title="Chi tiết"
            aria-label="Chi tiết"
            onClick={() => setViewing(r)}
          >
            <Eye className="h-4 w-4" />
          </Button>
          <Can permission="resolution:manage">
            <Button
              variant="ghost"
              className="ops-row-action"
              title="Chỉnh sửa"
              aria-label="Chỉnh sửa"
              disabled={r.status === 'DONE' || r.status === 'CANCELLED'}
              onClick={() => setForm(r)}
            >
              <Pencil className="h-4 w-4" />
            </Button>
          </Can>
          <Can permission="resolution:update">
            <Button
              variant="ghost"
              className="ops-row-action"
              title="Ghi kết quả"
              aria-label="Ghi kết quả"
              disabled={r.status === 'DONE' || r.status === 'CANCELLED'}
              onClick={() => setResulting(r)}
            >
              <CheckCircle2 className="h-4 w-4" />
            </Button>
          </Can>
        </div>
      ),
    },
  ];

  const schoolColumns: ServerColumn<Resolution>[] = [
    {
      id: 'number-date',
      header: 'Số, ngày',
      cell: (r) => (
        <div>
          <b>{r.number}</b>
          <div className="text-xs text-muted-foreground">{fmtDate(r.issued_date)}</div>
        </div>
      ),
    },
    {
      id: 'content',
      header: 'Nội dung',
      cell: (r) => <div className="whitespace-pre-wrap">{r.content || r.title}</div>,
    },
    { id: 'unit', header: 'Đơn vị thực hiện', cell: (r) => r.org_unit_name || '—' },
    { id: 'due', header: 'Hạn', cell: (r) => fmtDate(r.due_date) },
    { id: 'status', header: 'Tình trạng', cell: (r) => resolutionStatusBadge(r.status, r.overdue) },
    {
      id: 'result',
      header: 'Kết quả',
      cell: (r) => <span className="whitespace-pre-wrap">{r.result || '—'}</span>,
    },
    {
      id: 'edit',
      header: '',
      cell: (r) => {
        const closed = r.status === 'DONE' || r.status === 'CANCELLED';
        if (permissions.has('resolution:manage'))
          return <Button variant="outline" size="sm" disabled={closed} onClick={() => setForm(r)}>Sửa</Button>;
        if (permissions.has('resolution:update'))
          return <Button variant="outline" size="sm" disabled={closed} onClick={() => setResulting(r)}>Ghi kết quả</Button>;
        return null;
      },
    },
  ];

  return (
    <section className={school ? 'school-council-page' : undefined}>
      {renderHeading ? (
        renderHeading(() => setForm('new'))
      ) : (
        <header className="ops-page-heading">
          <div>
            <h1 className="text-2xl font-semibold">{school ? 'Hội đồng trường' : 'Nghị quyết'}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {school
                ? 'Quyết nghị chủ trương và giám sát. Số liệu tổng hợp, không có thông tin cá nhân học viên.'
                : 'Nghị quyết của Hội đồng trường / Ban điều hành: ban hành, giao đơn vị thực hiện và theo dõi kết quả.'}
            </p>
          </div>
          <Can permission="resolution:manage">
            <Button onClick={() => setForm('new')}>
              <Plus className="h-4 w-4" /> {school ? 'Ghi nghị quyết' : 'Ban hành nghị quyết'}
            </Button>
          </Can>
        </header>
      )}
      <div className={school ? 'school-fidelity-card' : undefined}>
      <ServerTable
        data={query.data?.data}
        meta={query.data?.meta}
        columns={school ? schoolColumns : columns}
        preferenceKey={school ? 'school-council-register' : 'resolutions'}
        hideSearch={school}
        onResetFilters={list.resetFilters}
        filterKey={JSON.stringify(list.filters)}
        rowKey={(r) => r.id}
        isPending={query.isPending}
        isError={query.isError}
        error={query.error}
        onRetry={() => query.refetch()}
        searchInput={list.searchInput}
        onSearchInput={list.setSearchInput}
        searchPlaceholder="Tìm theo số NQ, tiêu đề..."
        sort={list.sort}
        order={list.order}
        onToggleSort={list.toggleSort}
        page={list.page}
        onPage={list.setPage}
        perPage={list.perPage}
        onPerPage={list.setPageSize}
        toolbar={school ? undefined : (
          <>
            <Select
              value={list.filters.status ?? ''}
              onChange={(e) => list.setFilter('status', e.target.value || undefined)}
              aria-label="Lọc trạng thái"
              className="w-44"
            >
              <option value="">Mọi trạng thái</option>
              {Object.entries(RESOLUTION_STATUS_LABELS).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
            <Select
              value={list.filters.org_unit_id ?? ''}
              onChange={(e) => list.setFilter('org_unit_id', e.target.value || undefined)}
              aria-label="Lọc đơn vị"
              className="w-56"
            >
              <option value="">Mọi đơn vị</option>
              {unitOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </Select>
            <Select
              value={list.filters.overdue ?? ''}
              onChange={(e) => list.setFilter('overdue', e.target.value || undefined)}
              aria-label="Lọc quá hạn"
              className="w-36"
            >
              <option value="">Mọi thời hạn</option>
              <option value="true">Quá hạn</option>
            </Select>
          </>
        )}
      />
      </div>

      {form !== null && (
        <ResolutionFormDialog
          resolution={form}
          school={school}
          defaultUnitId={centerId}
          unitOptions={unitOptions}
          userOptions={userOptions}
          assigneesLoading={assignees.isLoading}
          assigneesError={assignees.isError}
          onClose={() => setForm(null)}
        />
      )}

      {resulting && (
        <ResultDialog resolution={resulting} onClose={() => setResulting(null)} />
      )}

      <FormDialog
        open={!!viewing}
        onOpenChange={(o) => !o && setViewing(null)}
        title={`Nghị quyết ${viewing?.number ?? ''}`}
      >
        {viewing && (
          <div>
            <DetailRow label="Tiêu đề">{viewing.title}</DetailRow>
            <DetailRow label="Ngày ban hành">{fmtDate(viewing.issued_date)}</DetailRow>
            <DetailRow label="Đơn vị thực hiện">{viewing.org_unit_name || '—'}</DetailRow>
            <DetailRow label="Người phụ trách">{viewing.owner_name || '—'}</DetailRow>
            <DetailRow label="Thời hạn">{fmtDate(viewing.due_date)}</DetailRow>
            <DetailRow label="Trạng thái">
              {resolutionStatusBadge(viewing.status, viewing.overdue)}
            </DetailRow>
            <DetailRow label="Nội dung">
              <span className="whitespace-pre-wrap">{viewing.content || '—'}</span>
            </DetailRow>
            <DetailRow label="Kết quả">
              <span className="whitespace-pre-wrap">{viewing.result || '—'}</span>
            </DetailRow>
            <DetailRow label="Hoàn thành lúc">{fmtDate(viewing.completed_at)}</DetailRow>
            <HistoryDisclosure
              key={viewing.id}
              entityType="resolutions"
              entityId={viewing.id}
              version={listedViewing?.version ?? viewing.updated_at}
            />
          </div>
        )}
      </FormDialog>
    </section>
  );
}

function ResolutionFormDialog({
  resolution,
  school,
  defaultUnitId,
  unitOptions,
  userOptions,
  assigneesLoading,
  assigneesError,
  onClose,
}: {
  resolution: Resolution | 'new';
  school: boolean;
  defaultUnitId?: string;
  unitOptions: { id: string; label: string }[];
  userOptions: { id: string; label: string }[];
  assigneesLoading: boolean;
  assigneesError: boolean;
  onClose: () => void;
}) {
  const editing = resolution === 'new' ? null : resolution;
  const [f, setF] = useState(() => resolutionForm(editing, defaultUnitId));
  const create = useCreateResolution({ mutation: { onSuccess: invalidate } });
  const ifMatch = useIfMatchHeader('resolutions', editing?.id, editing?.version, onClose);
  // Chờ danh sách mới về rồi mới nhả nút: thao tác kế tiếp phải mang version mới.
  const update = useUpdateResolution({ mutation: { onSuccess: invalidate }, request: { headers: ifMatch.header } });
  const pending = create.isPending || update.isPending;
  const ready = !!f.number.trim() && !!f.issued_date && !!f.content.trim();

  const ownerOptions = [...userOptions];
  if (editing?.owner_user_id && !ownerOptions.some((o) => o.id === editing.owner_user_id)) {
    ownerOptions.unshift({
      id: editing.owner_user_id,
      label: editing.owner_name ?? 'Người phụ trách hiện tại',
    });
  }
  const statuses = ['IN_PROGRESS', 'DONE', 'PAUSED'];
  if (editing?.status === 'ISSUED') statuses.unshift('ISSUED');
  if (editing) statuses.push('CANCELLED');

  const submit = () => {
    if (pending || !ready) return;
    const onSuccess = () => {
      toast.success(editing ? 'Đã cập nhật nghị quyết' : 'Đã ghi nghị quyết');
      onClose();
    };
    const onError = (err: unknown) => toast.error(getErrorMessage(err));
    if (editing) update.mutate({ id: editing.id, data: updateResolutionBody(f, editing) }, { onSuccess, onError });
    else create.mutate({ data: createResolutionBody(f) }, { onSuccess, onError });
  };

  return (
    <FormDialog
      open
      onOpenChange={(o) => !o && onClose()}
      pending={pending}
      title={editing ? 'Sửa nghị quyết' : 'Ghi nghị quyết'}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Số nghị quyết" required>
          <Input value={f.number} onChange={(e) => setF({ ...f, number: e.target.value })} />
        </Field>
        <Field label="Ngày" required>
          <Input
            type="date"
            value={f.issued_date}
            onChange={(e) => setF({ ...f, issued_date: e.target.value })}
          />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Nội dung" required>
            <textarea
              value={f.content}
              onChange={(e) => setF({ ...f, content: e.target.value })}
              rows={3}
              className="w-full rounded-md border bg-background p-2 text-sm focus:border-primary focus:outline-none"
            />
          </Field>
        </div>
        <Field label="Đơn vị thực hiện">
          <Select value={f.org_unit_id} onChange={(e) => setF({ ...f, org_unit_id: e.target.value })}>
            {!editing?.org_unit_id && <option value="">— Chưa phân đơn vị —</option>}
            {unitOptions.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Hạn">
          <Input
            type="date"
            value={f.due_date}
            onChange={(e) => setF({ ...f, due_date: e.target.value })}
          />
        </Field>
        <Field label="Tình trạng">
          <Select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
            {statuses.map((value) => (
              <option key={value} value={value}>
                {value === 'CANCELLED' ? 'Huỷ nghị quyết' : RESOLUTION_STATUS_LABELS[value]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Kết quả">
          <Input value={f.result} onChange={(e) => setF({ ...f, result: e.target.value })} />
        </Field>
        {!school && (
          <Field
            label="Người phụ trách"
            hint={
              assigneesError
                ? 'Không tải được danh sách nhân sự — giữ nguyên người phụ trách hiện tại.'
                : assigneesLoading
                  ? 'Đang tải danh sách nhân sự…'
                  : undefined
            }
          >
            <Select
              value={f.owner_user_id}
              disabled={assigneesLoading}
              onChange={(e) => setF({ ...f, owner_user_id: e.target.value })}
            >
              {!editing?.owner_user_id && <option value="">— Chưa phân công —</option>}
              {ownerOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </Select>
          </Field>
        )}
      </div>
      {editing && (
        <div className="mt-4">
          <HistoryDisclosure entityType="resolutions" entityId={editing.id} version={editing.version} />
        </div>
      )}
      <div className="ops-dialog-actions mt-4">
        <Button variant="outline" onClick={onClose} disabled={pending}>
          Huỷ
        </Button>
        <Button onClick={submit} disabled={!ready} loading={pending}>
          Lưu
        </Button>
      </div>
    </FormDialog>
  );
}

function ResultDialog({
  resolution,
  onClose,
}: {
  resolution: Resolution;
  onClose: () => void;
}) {
  const [result, setResult] = useState(resolution.result ?? '');
  const [status, setStatus] = useState<'DONE' | 'CANCELLED'>('DONE');
  const ifMatch = useIfMatchHeader('resolutions', resolution.id, resolution.version, onClose);
  const record = useRecordResult({ request: { headers: ifMatch.header } });

  const submit = () => {
    if (!result.trim() || record.isPending) return;
    record.mutate(
      { id: resolution.id, data: { result: result.trim(), status } },
      {
        onSuccess: () => {
          toast.success('Đã ghi kết quả nghị quyết');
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
      pending={record.isPending}
      title={`Ghi kết quả — ${resolution.number}`}
      description="Kết quả không thể sửa sau khi ghi. Nghị quyết sẽ chuyển Hoàn thành hoặc Huỷ rồi đóng lại."
    >
      <div className="space-y-4">
        <Field label="Trạng thái kết thúc">
          <Select value={status} onChange={(e) => setStatus(e.target.value as 'DONE' | 'CANCELLED')}>
            <option value="DONE">Hoàn thành</option>
            <option value="CANCELLED">Huỷ</option>
          </Select>
        </Field>
        <Field label="Kết quả thực hiện" required>
          <textarea
            value={result}
            onChange={(e) => setResult(e.target.value)}
            rows={4}
            className="w-full rounded-md border bg-background p-2 text-sm focus:border-primary focus:outline-none"
          />
        </Field>
        <div className="ops-dialog-actions">
          <Button variant="outline" onClick={onClose} disabled={record.isPending}>
            Huỷ
          </Button>
          <Button onClick={submit} disabled={!result.trim()} loading={record.isPending}>
            Ghi kết quả
          </Button>
        </div>
      </div>
    </FormDialog>
  );
}
