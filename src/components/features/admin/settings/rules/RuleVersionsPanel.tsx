import { useMemo, useState } from 'react';
import { Plus, RotateCcw, Search, Wand2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { Select } from '@/components/shared/Field';
import { StatusBadge } from '@/components/features/admin/common';
import { toApiError } from '@/lib/api-error';
import { getErrorMessage } from '@/utils/error';
import { queryClient } from '@/lib/query-client';
import { ifMatchHeader } from '@/lib/if-match';
import { useAuthStore } from '@/stores/auth';
import {
  getGetRuleVersionQueryKey,
  getListRuleVersionsQueryKey,
  useDeleteRuleVersion,
  useListRuleVersions,
  useTransitionRuleStatus,
} from '@/api/endpoints/settings/settings';
import {
  ExamSessionType,
  RuleStatus,
  RuleType,
  type ListRuleVersionsParams,
  type RuleVersion,
  type RuleVersionResponse,
} from '@/api/models';
import { fmtDate, fmtDateTime } from '@/components/features/admin/format';
import { panel } from '@/components/features/admin/settings/settings-meta';
import {
  effectiveRange,
  ruleAxes,
  RULE_LICENSE_CLASSES,
  RULE_STATUS_LABELS,
  RULE_STATUS_TONES,
  RULE_TYPE_LABELS,
  SESSION_TYPE_LABELS,
} from './rule-meta';
import { RuleVersionFormDialog } from './RuleVersionFormDialog';
import { RuleVersionDetailDialog } from './RuleVersionDetailDialog';
import { RuleResolveDialog } from './RuleResolveDialog';

type Confirm =
  | { kind: 'verify' | 'retire' | 'delete'; v: RuleVersion }
  | null;

/**
 * V5.2 — Quản lý phiên bản quy tắc nghiệp vụ trong Settings.
 * Danh sách/lọc/tìm kiếm + CRUD DRAFT + chuyển trạng thái một chiều
 * (DRAFT→VERIFIED→RETIRED) + dry-run resolver. Version được snapshot
 * tham chiếu bị BE chặn sửa/xoá (409) — hiển thị lỗi đúng contract.
 */
export function RuleVersionsPanel() {
  const canManage = useAuthStore((s) => s.permissions.has('setting:manage'));
  const [filters, setFilters] = useState<{
    rule_type?: RuleType;
    status?: RuleStatus;
    license_class?: string;
    campus_code?: string;
    session_type?: ExamSessionType;
  }>({});
  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<RuleVersion | null>(null);
  const [viewing, setViewing] = useState<RuleVersion | null>(null);
  const [resolveOpen, setResolveOpen] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);

  const params = useMemo<ListRuleVersionsParams>(() => {
    const p: ListRuleVersionsParams = {};
    if (filters.rule_type) p.rule_type = filters.rule_type;
    if (filters.status) p.status = filters.status;
    if (filters.license_class) p.license_class = filters.license_class;
    if (filters.campus_code) p.campus_code = filters.campus_code.trim();
    if (filters.session_type) p.session_type = filters.session_type;
    return p;
  }, [filters]);

  const list = useListRuleVersions(params);
  const items = useMemo(() => list.data?.data?.items ?? [], [list.data]);
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (v) =>
        v.version_code.toLowerCase().includes(q) ||
        (v.legal_ref ?? '').toLowerCase().includes(q),
    );
  }, [items, search]);

  const transitionHeaders = ifMatchHeader('rule_versions', confirm?.v.id, confirm?.v.version);
  const transition = useTransitionRuleStatus({ request: { headers: transitionHeaders } });
  const remove = useDeleteRuleVersion();
  const busy = transition.isPending || remove.isPending;

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: getListRuleVersionsQueryKey() });
  const onActionError = (err: unknown) => {
    const apiErr = toApiError(err);
    toast.error(
      apiErr.code === 'CONFLICT'
        ? `${getErrorMessage(err)}`
        : getErrorMessage(err),
    );
  };

  const runConfirm = () => {
    if (!confirm || busy) return;
    const { kind, v } = confirm;
    if (kind === 'delete') {
      remove.mutate(
        { id: v.id },
        {
          onSuccess: () => {
            void invalidate();
            toast.success(`Đã xoá ${v.version_code}`);
            setConfirm(null);
            setViewing(null);
          },
          onError: (err) => {
            onActionError(err);
            setConfirm(null);
          },
        },
      );
      return;
    }
    if (!transitionHeaders) {
      toast.error('Không xác định được phiên bản quy tắc. Vui lòng tải lại danh sách.');
      setConfirm(null);
      return;
    }
    transition.mutate(
      {
        id: v.id,
        data: { status: kind === 'verify' ? 'VERIFIED' : 'RETIRED' },
      },
      {
        onSuccess: () => {
          void invalidate();
          toast.success(
            kind === 'verify'
              ? `Đã xác minh ${v.version_code} — sẽ được áp dụng`
              : `Đã ngưng áp dụng ${v.version_code}`,
          );
          setConfirm(null);
          setViewing(null);
        },
        onError: (err) => {
          onActionError(err);
          setConfirm(null);
          if (toApiError(err).code === 'VERSION_CONFLICT') setViewing(null);
        },
      },
    );
  };

  const openEdit = (v: RuleVersion) => {
    const latest = queryClient.getQueryData(list.queryKey)?.data?.items?.find((row) => row.id === v.id);
    const listed = latest ?? v;
    const detail = queryClient.getQueryData<RuleVersionResponse>(getGetRuleVersionQueryKey(v.id))?.data;
    const original = detail && (detail.version ?? 0) > (listed.version ?? 0) ? detail : listed;
    if (original.status !== 'DRAFT') {
      toast.error('Chỉ sửa được bản nháp chưa áp dụng.');
      return;
    }
    setEditing(original);
    setFormOpen(true);
    setViewing(null);
  };

  return (
    <section className={panel}>
      <header className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Phiên bản quy tắc nghiệp vụ</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Mỗi khoá học và hồ sơ thí sinh giữ nguyên quy tắc đã áp dụng khi tạo.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setResolveOpen(true)}
          >
            <Wand2 className="mr-1.5 h-4 w-4" /> Kiểm tra áp dụng
          </Button>
          {canManage && (
            <Button
              size="sm"
              onClick={() => {
                setEditing(null);
                setFormOpen(true);
              }}
            >
              <Plus className="mr-1.5 h-4 w-4" /> Tạo phiên bản
            </Button>
          )}
        </div>
      </header>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo mã phiên bản hoặc căn cứ pháp lý"
            className="w-64 rounded-md border bg-background py-1.5 pl-8 pr-2 text-sm focus:border-primary focus:outline-none"
          />
        </div>
        <Select
          value={filters.rule_type ?? ''}
          onChange={(e) =>
            setFilters({
              ...filters,
              rule_type: (e.target.value || undefined) as RuleType | undefined,
            })
          }
          aria-label="Lọc loại quy tắc"
          className="w-52"
        >
          <option value="">Mọi loại quy tắc</option>
          {(Object.keys(RULE_TYPE_LABELS) as RuleType[]).map((t) => (
            <option key={t} value={t}>
              {RULE_TYPE_LABELS[t]}
            </option>
          ))}
        </Select>
        <Select
          value={filters.status ?? ''}
          onChange={(e) =>
            setFilters({
              ...filters,
              status: (e.target.value || undefined) as RuleStatus | undefined,
            })
          }
          aria-label="Lọc trạng thái"
          className="w-44"
        >
          <option value="">Mọi trạng thái</option>
          {Object.values(RuleStatus).map((s) => (
            <option key={s} value={s}>
              {RULE_STATUS_LABELS[s]}
            </option>
          ))}
        </Select>
        <Select
          value={filters.license_class ?? ''}
          onChange={(e) =>
            setFilters({ ...filters, license_class: e.target.value || undefined })
          }
          aria-label="Lọc hạng"
          className="w-32"
        >
          <option value="">Mọi hạng</option>
          {RULE_LICENSE_CLASSES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
        <Select
          value={filters.session_type ?? ''}
          onChange={(e) =>
            setFilters({
              ...filters,
              session_type: (e.target.value || undefined) as
                | ExamSessionType
                | undefined,
            })
          }
          aria-label="Lọc loại kỳ"
          className="w-48"
        >
          <option value="">Mọi loại kỳ</option>
          {Object.values(ExamSessionType).map((s) => (
            <option key={s} value={s}>
              {SESSION_TYPE_LABELS[s]}
            </option>
          ))}
        </Select>
        <input
          value={filters.campus_code ?? ''}
          onChange={(e) =>
            setFilters({ ...filters, campus_code: e.target.value })
          }
          placeholder="Cơ sở (vd TA)"
          aria-label="Lọc cơ sở"
          className="w-28 rounded-md border bg-background px-2 py-1.5 text-sm focus:border-primary focus:outline-none"
        />
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setFilters({});
            setSearch('');
          }}
        >
          <RotateCcw className="mr-1 h-4 w-4" /> Xoá lọc
        </Button>
      </div>

      {list.isPending && <Loading label="Đang tải phiên bản quy tắc..." />}
      {list.isError && (
        <div role="alert" className="flex items-center justify-between rounded-md border p-3">
          <p className="text-sm text-destructive">{getErrorMessage(list.error)}</p>
          <Button variant="outline" size="sm" onClick={() => list.refetch()}>
            Thử lại
          </Button>
        </div>
      )}
      {list.data && !visible.length && (
        <EmptyState
          title={
            items.length
              ? 'Không phiên bản nào khớp bộ lọc'
              : 'Chưa có phiên bản quy tắc nào'
          }
        />
      )}
      {visible.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th className="py-2 pr-3 font-medium">Mã phiên bản</th>
                <th className="py-2 pr-3 font-medium">Loại</th>
                <th className="py-2 pr-3 font-medium">Phạm vi</th>
                <th className="py-2 pr-3 font-medium">Hiệu lực</th>
                <th className="py-2 pr-3 font-medium">Trạng thái</th>
                <th className="py-2 pr-3 font-medium">Cập nhật</th>
                <th className="py-2 font-medium">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((v) => (
                <tr key={v.id} className="border-b last:border-0">
                  <td className="py-2 pr-3 font-mono text-xs font-semibold">
                    {v.version_code}
                    {v.legal_ref && (
                      <span className="mt-0.5 block max-w-56 truncate font-sans font-normal text-muted-foreground">
                        {v.legal_ref}
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-3 text-xs">
                    {RULE_TYPE_LABELS[v.rule_type]}
                  </td>
                  <td className="py-2 pr-3 text-xs">{ruleAxes(v)}</td>
                  <td className="py-2 pr-3 text-xs">{effectiveRange(v)}</td>
                  <td className="py-2 pr-3">
                    <StatusBadge
                      label={RULE_STATUS_LABELS[v.status]}
                      tone={RULE_STATUS_TONES[v.status]}
                    />
                  </td>
                  <td className="py-2 pr-3 text-xs text-muted-foreground">
                    {fmtDate(v.updated_at?.slice(0, 10))}
                  </td>
                  <td className="py-2">
                    <div className="flex gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setViewing(v)}
                      >
                        Xem
                      </Button>
                      {canManage && v.status === 'DRAFT' && (
                        <>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openEdit(v)}
                          >
                            Sửa
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => setConfirm({ kind: 'verify', v })}
                          >
                            Xác minh
                          </Button>
                        </>
                      )}
                      {canManage && v.status === 'VERIFIED' && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setConfirm({ kind: 'retire', v })}
                        >
                          Ngưng áp dụng
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {formOpen && (
        <RuleVersionFormDialog open={formOpen} onClose={() => setFormOpen(false)} editing={editing} />
      )}
      <RuleVersionDetailDialog
        open={!!viewing}
        onClose={() => setViewing(null)}
        version={viewing}
        canManage={canManage}
        onEdit={openEdit}
        onTransition={(v, status) =>
          setConfirm({ kind: status === 'VERIFIED' ? 'verify' : 'retire', v })
        }
        onDelete={(v) => setConfirm({ kind: 'delete', v })}
      />
      <RuleResolveDialog open={resolveOpen} onClose={() => setResolveOpen(false)} />

      <ConfirmDialog
        open={!!confirm}
        onOpenChange={(o) => !o && setConfirm(null)}
        pending={busy}
        tone={
          confirm?.kind === 'delete'
            ? 'destructive'
            : confirm?.kind === 'retire'
              ? 'warning'
              : 'success'
        }
        title={
          confirm?.kind === 'verify'
            ? `Xác minh ${confirm.v.version_code}?`
            : confirm?.kind === 'retire'
              ? `Ngưng áp dụng ${confirm.v.version_code}?`
              : `Xoá ${confirm?.v.version_code}?`
        }
        description={
          confirm?.kind === 'verify'
            ? 'Sau khi xác minh, phiên bản sẽ được áp dụng đúng phạm vi và khóa chỉnh sửa.'
            : confirm?.kind === 'retire'
              ? 'Phiên bản sẽ ngừng áp dụng cho hồ sơ mới. Hồ sơ đã áp dụng phiên bản này giữ nguyên.'
              : 'Chỉ có thể xoá phiên bản khi chưa có hồ sơ nào áp dụng.'
        }
        confirmLabel={
          confirm?.kind === 'verify'
            ? 'Xác minh'
            : confirm?.kind === 'retire'
              ? 'Ngưng áp dụng'
              : 'Xoá'
        }
        onConfirm={runConfirm}
      />
      <p className="mt-2 text-xs text-muted-foreground">
        Cập nhật gần nhất: {items.length ? fmtDateTime(items[0].updated_at) : '—'}
      </p>
    </section>
  );
}
