import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Eye } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/premium-controls';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { hasPermission } from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import { useServerList } from '@/hooks/use-server-list';
import { useListStudents } from '@/api/endpoints/students/students';
import type { Student } from '@/api/models';
import { StatusBadge } from '@/components/features/admin/common';
import ImportDataButton from '@/components/features/admin/ImportDataDialog';
import { StudentViolationDetail } from '@/components/features/admin/operations/violations/StudentViolationDetail';
import { C08ImportCard } from '@/components/features/admin/operations/violations/C08ImportCard';

export function useViolations(enabled: boolean) {
  const [params] = useSearchParams();
  const page = Number(params.get('page'));
  const list = useServerList({
    sort: params.get('sort') === 'code' ? 'code' : 'created_at',
    order: params.get('order') === 'desc' ? 'desc' : 'asc',
    initialSearch: params.get('search') ?? '',
    initialPage: Number.isSafeInteger(page) && page > 0 ? page : 1,
    filters: { cccd_last4: params.get('cccd_last4') || undefined },
  });
  const q = useListStudents({ ...list.params, has_violations: true }, { query: { enabled } });
  return { list, q };
}

export function ViolationsPage({ list, q, showImportButton = true }: ReturnType<typeof useViolations> & { showImportButton?: boolean }) {
  const [detailId, setDetailId] = useState('');
  const [tab, setTab] = useState<'list' | 'import'>('list');
  const canImport = hasPermission(useAuthStore((s) => s.permissions), 'data:import');

  const columns: ServerColumn<Student>[] = useMemo(
    () => [
      {
        id: 'student',
        header: 'Học viên',
        sortKey: 'code',
        cell: (s) => (
          <div>
            <p className="font-medium">
              {s.code} — {s.full_name}
            </p>
            <p className="text-xs text-muted-foreground">CCCD •••{s.cccd_number?.slice(-4)}</p>
          </div>
        ),
      },
      {
        id: 'phone',
        header: 'Điện thoại',
        cell: (s) => s.phone ?? '—',
      },
      {
        id: 'violations',
        header: 'Số bản ghi',
        cell: (s) => (
          <StatusBadge
            label={`${s.violations?.length ?? 0} vi phạm`}
            tone={s.violations?.length ? 'warn' : 'muted'}
          />
        ),
      },
      {
        id: 'act',
        header: 'Thao tác',
        cell: (s) => (
          <Button variant="outline" size="sm" onClick={() => setDetailId(s.id ?? '')}>
            <Eye size={14} /> Chi tiết
          </Button>
        ),
      },
    ],
    [],
  );

  return (
    <section className="space-y-4">
      <header className="ops-page-heading">
        <div>
          <h2 className="text-lg font-semibold">Học viên vi phạm</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Theo dõi học viên có ghi nhận vi phạm giao thông (C08). Thông tin dùng để cảnh báo và kiểm tra trước khi dự sát hạch.
          </p>
        </div>
        {showImportButton && <ImportDataButton kind="c08" label="Nhập danh sách vi phạm" />}
      </header>
      {canImport && (
        <Tabs
          label="Phân hệ vi phạm C08"
          value={tab}
          onChange={setTab}
          items={[
            { value: 'list', label: 'Danh sách học viên vi phạm' },
            { value: 'import', label: 'Nhập tệp C08 (.xlsx)' },
          ]}
        />
      )}
      {canImport && tab === 'import' ? (
        <C08ImportCard />
      ) : (
        <ServerTable
          data={q.data?.data}
          meta={q.data?.meta}
          columns={columns}
          rowKey={(s) => s.id ?? ''}
          isPending={q.isPending}
          isError={q.isError}
          error={q.error}
          onRetry={() => void q.refetch()}
          searchInput={list.searchInput}
          onSearchInput={list.setSearchInput}
          searchPlaceholder="Tìm mã / tên / CCCD..."
          sort={list.sort}
          order={list.order}
          onToggleSort={list.toggleSort}
          page={list.page}
          onPage={list.setPage}
          perPage={list.perPage}
          onPerPage={list.setPageSize}
        />
      )}
      <StudentViolationDetail studentId={detailId} onClose={() => setDetailId('')} />
    </section>
  );
}

// ==================== Nhật ký audit ====================
