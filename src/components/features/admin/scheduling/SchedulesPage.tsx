import ImportDataButton from '@/components/features/admin/ImportDataDialog';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Copy, Download, Eye, Pencil, Plus, Settings2, Trash2, Wand2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/premium-controls';
import { CalendarDatePicker } from '@/components/ui/calendar-date-picker';
import { adminPagePath } from '@/configs/app-routes';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { CopyTableButton } from '@/components/shared/CopyTableButton';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { ServerTable, type ServerColumn } from '@/components/shared/ServerTable';
import { useAuthStore } from '@/stores/auth';
import { useServerList } from '@/hooks/use-server-list';
import { getErrorMessage } from '@/utils/error';
import { fetchAllFiltered } from '@/lib/fetch-all';
import { queryClient } from '@/lib/query-client';
import { cn } from '@/lib/utils';
import { exportSchedules, getSchedule, listSchedules, useUpdateSchedule, useDeleteSchedule, useListSchedules } from '@/api/endpoints/schedules/schedules';
import { useListCourses } from '@/api/endpoints/courses/courses';
import { useListInstructors } from '@/api/endpoints/instructors/instructors';
import { useListVehicles } from '@/api/endpoints/vehicles/vehicles';
import type { ListSchedulesScheduleType, Schedule } from '@/api/models';
import { fmtDateTime } from '@/components/features/admin/format';
import { panel, scheduleDateRange, type Filters } from '@/components/features/admin/scheduling/schedule-meta';
import { useScheduleManagement } from '@/components/features/admin/scheduling/useScheduleManagement';
import { PlanGeneratorDialog } from '@/components/features/admin/scheduling/PlanGeneratorDialog';
import { ScheduleEditorDialog } from '@/components/features/admin/scheduling/ScheduleEditorDialog';
import { ParticipantsDialog } from '@/components/features/admin/scheduling/ParticipantsDialog';

export default function SchedulesPage({ type }: { type: 'CABIN' | 'DAT' }) {
  const navigate = useNavigate();
  const title = type === 'CABIN' ? 'Lịch Cabin' : 'Lịch DAT';
  const permissions = useAuthStore((s) => s.permissions);
  const canManage = useScheduleManagement();
  const canEdit = useScheduleManagement('edit');
  const list = useServerList<Filters>({ perPage: 20 });
  const params = {
    page: list.page,
    per_page: list.perPage,
    ...(list.sort ? { sort: list.sort, order: list.order } : {}),
    course_id: list.filters.course_id,
    instructor_id: list.filters.instructor_id,
    vehicle_id: list.filters.vehicle_id,
    ...scheduleDateRange(list.filters.from, list.filters.to),
    schedule_type: type as ListSchedulesScheduleType,
  };
  const query = useListSchedules(params);
  const del = useDeleteSchedule();
  const updateSched = useUpdateSchedule();
  const [viewing, setViewing] = useState<Schedule | null>(null);
  const [editing, setEditing] = useState<Schedule | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Schedule | null>(null);
  const [editingMeta, setEditingMeta] = useState<Schedule | null>(null);
  const [machineNo, setMachineNo] = useState('');
  const [cabinShift, setCabinShift] = useState('');
  const [genOpen, setGenOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const courses = useListCourses({ per_page: 100 }, { query: { enabled: permissions.has('course:read') } });
  const instructors = useListInstructors({ per_page: 100 }, { query: { enabled: permissions.has('instructor:read') } });
  const vehicles = useListVehicles({ per_page: 100 }, { query: { enabled: permissions.has('vehicle:read') } });
  const courseName = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of courses.data?.data ?? []) if (c.id) m.set(c.id, c.code ?? c.id);
    return m;
  }, [courses.data]);
  const instructorName = useMemo(() => {
    const m = new Map<string, string>();
    for (const i of instructors.data?.data ?? [])
      if (i.id) m.set(i.id, `${i.code ?? ''} ${i.full_name ?? ''}`.trim());
    return m;
  }, [instructors.data]);
  const vehicleName = useMemo(() => {
    const m = new Map<string, string>();
    for (const v of vehicles.data?.data ?? []) if (v.id) m.set(v.id, v.plate_number ?? v.id);
    return m;
  }, [vehicles.data]);

  const onExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const csv = await exportSchedules({
        schedule_type: type,
        ...(list.filters.course_id ? { course_id: list.filters.course_id } : {}),
        ...(list.filters.instructor_id ? { instructor_id: list.filters.instructor_id } : {}),
        ...(list.filters.vehicle_id ? { vehicle_id: list.filters.vehicle_id } : {}),
        ...scheduleDateRange(list.filters.from, list.filters.to),
      });
      const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `lich-${type.toLowerCase()}-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Đã xuất dữ liệu lịch (nội bộ)');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setExporting(false);
    }
  };

  const copyZaloForSchedule = async (s: Schedule) => {
    try {
      const meta = (s.meta ?? {}) as Record<string, unknown>;
      const machine = meta.machine_no ? String(meta.machine_no) : '';
      const shift = meta.shift ? String(meta.shift) : '';
      let parts = s.participants ?? [];
      if (!parts.length && s.id) {
        const full = await getSchedule(s.id);
        parts = full.data?.participants ?? [];
      }
      const header =
        type === 'CABIN'
          ? `[LỊCH HỌC CABIN MÔ PHỎNG — ${courseName.get(s.course_id ?? '') ?? 'Khoá'}]`
          : `[LỊCH THỰC HÀNH DAT — ${courseName.get(s.course_id ?? '') ?? 'Khoá'}]`;
      const lines = [
        header,
        `• Thời gian: ${fmtDateTime(s.start_at)}${s.end_at ? ` → ${fmtDateTime(s.end_at)}` : ''}`,
        ...(shift ? [`• Ca học: ${shift}`] : []),
        ...(type === 'CABIN'
          ? [`• Máy Cabin: ${machine || 'Theo điều phối phòng máy'}`]
          : [`• Xe tập lái: ${s.vehicle_id ? (vehicleName.get(s.vehicle_id) ?? '—') : '—'}`]),
        `• Giáo viên phụ trách: ${s.instructor_id ? (instructorName.get(s.instructor_id) ?? '—') : '—'}`,
        `• Số lượng học viên: ${parts.length} HV`,
        'Vui lòng mang theo CCCD & Thẻ học viên có mặt trước 15 phút.',
      ];
      await navigator.clipboard.writeText(lines.join('\n'));
      toast.success('Đã sao chép tin nhắn lịch học để dán gửi Zalo');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const columns: ServerColumn<Schedule>[] = [
    {
      id: 'time',
      header: 'Thời gian',
      sortKey: 'start_at',
      cell: (s) => (
        <div>
          <p className="font-medium">{fmtDateTime(s.start_at)}</p>
          <p className="text-xs text-muted-foreground">
            {s.end_at ? `→ ${fmtDateTime(s.end_at)}` : 'Chưa có giờ kết thúc'}
          </p>
        </div>
      ),
    },
    {
      id: 'course',
      header: 'Khoá học',
      cell: (s) => courseName.get(s.course_id ?? '') ?? '—',
    },
    {
      id: 'instructor',
      header: 'Giáo viên',
      cell: (s) => (s.instructor_id ? instructorName.get(s.instructor_id) ?? '—' : '—'),
    },
    type === 'CABIN'
      ? {
          id: 'cabin_machine',
          header: 'Máy Cabin / Ca',
          cell: (s) => {
            const meta = (s.meta ?? {}) as Record<string, unknown>;
            const m = meta.machine_no ? `Máy ${String(meta.machine_no)}` : '';
            const sh = meta.shift ? String(meta.shift) : '';
            return m || sh ? (
              <span className="text-xs font-medium">{[m, sh].filter(Boolean).join(' · ')}</span>
            ) : (
              <span className="text-xs text-muted-foreground">Chưa gán máy</span>
            );
          },
        }
      : {
          id: 'vehicle',
          header: 'Xe',
          cell: (s) => (s.vehicle_id ? vehicleName.get(s.vehicle_id) ?? '—' : '—'),
        },
    {
      id: 'count',
      header: 'HV tham gia',
      cell: (s) => s.participants?.length ?? 0,
    },
    {
      id: 'actions',
      header: 'Thao tác',
      cell: (s) => (
        <div className="flex justify-end gap-1">
          <Button
            variant="ghost"
            size="icon"
            className="ops-row-action"
            onClick={() => void copyZaloForSchedule(s)}
            title="Gửi Zalo"
            aria-label="Sao chép lịch gửi Zalo"
          >
            <Copy size={15} />
          </Button>
          {type === 'CABIN' && canManage && (
            <>
              <Button
                variant="ghost"
                size="icon"
                className="ops-row-action"
                title="Gán máy Cabin"
                aria-label="Gán máy Cabin"
                onClick={() => {
                  const meta = (s.meta ?? {}) as Record<string, unknown>;
                  setMachineNo(meta.machine_no ? String(meta.machine_no) : '');
                  setCabinShift(meta.shift ? String(meta.shift) : '');
                  setEditingMeta(s);
                }}
              >
                <Settings2 size={15} />
              </Button>
            </>
          )}
          <Button variant="ghost" size="icon" className="ops-row-action" onClick={() => setViewing(s)} title="Xem HV" aria-label="Xem HV">
            <Eye size={15} />
          </Button>
          {canEdit && <Button variant="ghost" size="icon" className="ops-row-action" onClick={() => setEditing(s)} title="Sửa lịch" aria-label="Sửa lịch"><Pencil size={15} /></Button>}
          {canManage && <Button variant="ghost" size="icon" className="ops-row-action" onClick={() => setDeleting(s)} title="Huỷ lịch" aria-label="Huỷ lịch"><Trash2 size={15} /></Button>}
        </div>
      ),
    },
  ];

  return (
    <section className="space-y-4">
      <header className="ops-page-heading">
        <div>
          <h1 className="text-2xl font-semibold">Lịch thực hành — {title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Lịch dự kiến — kết quả học thực tế ghi nhận qua trạng thái tham gia / import.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ImportDataButton kind={type === 'CABIN' ? 'cabin' : 'dat'} label={type === 'CABIN' ? 'Nhập kết quả Cabin' : 'Nhập kết quả DAT'} />
          {/* HDSD §14: "Bấm Sao chép sang Excel để gửi lịch cho giáo
              viên" — toàn bộ lịch theo bộ lọc hiện tại. */}
          <CopyTableButton
            label="Sao chép sang Excel"
            scope="filtered"
            headers={['Bắt đầu', 'Kết thúc', 'Khoá học', 'Giáo viên', 'Xe', 'HV tham gia']}
            rows={async () => {
              const { rows, truncated } = await fetchAllFiltered((p) =>
                listSchedules({
                  ...p,
                  schedule_type: type,
                  ...(list.filters.course_id ? { course_id: list.filters.course_id } : {}),
                  ...(list.filters.instructor_id
                    ? { instructor_id: list.filters.instructor_id }
                    : {}),
                  ...(list.filters.vehicle_id ? { vehicle_id: list.filters.vehicle_id } : {}),
                  ...scheduleDateRange(list.filters.from, list.filters.to),
                  sort: 'start_at',
                }),
              );
              if (truncated) {
                toast.warning('Lịch vượt 2.000 dòng — chỉ sao chép phần đầu, hãy lọc thêm.');
              }
              return rows.map((s) => [
                fmtDateTime(s.start_at),
                fmtDateTime(s.end_at),
                courseName.get(s.course_id ?? '') ?? '',
                s.instructor_id ? (instructorName.get(s.instructor_id) ?? '') : '',
                s.vehicle_id ? (vehicleName.get(s.vehicle_id) ?? '') : '',
                s.participants?.length ?? 0,
              ]);
            }}
          />
          <Button variant="outline" onClick={onExport} disabled={exporting}>
            <Download size={15} />
            {exporting ? 'Đang xuất...' : 'Xuất CSV'}
          </Button>
          {canManage && permissions.has('course:read') && <>
            <Button variant="outline" onClick={() => setEditing('new')}><Plus size={15} /> Tạo ca học</Button>
            <Button onClick={() => setGenOpen(true)}>
              <Wand2 size={15} />
              Sinh lịch {type === 'CABIN' ? 'cabin' : 'DAT'}
            </Button>
          </>}
        </div>
      </header>

      <Tabs
        label="Loại lịch thực hành"
        value={type}
        onChange={(next) => {
          if (next === type) return;
          navigate(adminPagePath(next === 'CABIN' ? 'cabins' : 'dat'));
        }}
        items={[
          { value: 'CABIN', label: 'Lịch học Cabin' },
          { value: 'DAT', label: 'Lịch học DAT' },
        ]}
      />

      <div className={cn(panel, 'grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-5')}>
        <Field label="Khoá học">
          <Select
            value={list.filters.course_id ?? ''}
            onChange={(e) => list.setFilter('course_id', e.target.value || undefined)}
          >
            <option value="">— Tất cả —</option>
            {(courses.data?.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.code}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Giáo viên">
          <Select
            value={list.filters.instructor_id ?? ''}
            onChange={(e) => list.setFilter('instructor_id', e.target.value || undefined)}
          >
            <option value="">— Tất cả —</option>
            {(instructors.data?.data ?? []).map((i) => (
              <option key={i.id} value={i.id}>
                {i.code} · {i.full_name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Xe">
          <Select
            value={list.filters.vehicle_id ?? ''}
            onChange={(e) => list.setFilter('vehicle_id', e.target.value || undefined)}
          >
            <option value="">— Tất cả —</option>
            {(vehicles.data?.data ?? []).map((v) => (
              <option key={v.id} value={v.id}>
                {v.plate_number}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Từ ngày">
          <CalendarDatePicker
            aria-label="Từ ngày"
            value={list.filters.from ?? ''}
            onValueChange={(v) => list.setFilter('from', v || undefined)}
          />
        </Field>
        <Field label="Đến ngày">
          <CalendarDatePicker
            aria-label="Đến ngày"
            value={list.filters.to ?? ''}
            onValueChange={(v) => list.setFilter('to', v || undefined)}
          />
        </Field>
      </div>

      <ServerTable
        data={query.data?.data}
        meta={query.data?.meta}
        columns={columns}
        rowKey={(s) => s.id ?? ''}
        isPending={query.isPending}
        isError={query.isError}
        error={query.error}
        onRetry={() => query.refetch()}
        searchInput={list.searchInput}
        onSearchInput={list.setSearchInput}
        searchPlaceholder="Lọc theo các điều kiện phía trên"
        preferenceKey={`schedules-${type.toLowerCase()}`}
        filterKey={JSON.stringify(list.filters)}
        hideSearch
        sort={list.sort}
        order={list.order}
        onToggleSort={list.toggleSort}
        page={list.page}
        onPage={list.setPage}
        perPage={list.perPage}
        onPerPage={list.setPageSize}
      />

      {genOpen && canManage && <PlanGeneratorDialog type={type} open onOpenChange={setGenOpen} />}
      {viewing && <ParticipantsDialog key={viewing.id} schedule={viewing} onClose={() => setViewing(null)} />}
      {editing && (editing === 'new' ? canManage : canEdit) && <ScheduleEditorDialog type={type} schedule={editing} onClose={() => setEditing(null)} />}
      {editingMeta && canManage && (
        <FormDialog
          open={!!editingMeta}
          onOpenChange={(o) => !o && setEditingMeta(null)}
          title="Gán số máy Cabin & ca học"
          description="Cập nhật máy Cabin mô phỏng và nhãn ca học để gửi lịch Zalo cho giáo viên & học viên."
        >
          <div className="grid grid-cols-2 gap-3">
            <Field label="Số máy Cabin">
              <Input
                value={machineNo}
                maxLength={30}
                placeholder="VD: Cabin 01, Cabin 02..."
                onChange={(e) => setMachineNo(e.target.value)}
              />
            </Field>
            <Field label="Ca học">
              <Select value={cabinShift} onChange={(e) => setCabinShift(e.target.value)}>
                <option value="">— Tự động theo giờ —</option>
                <option value="Ca sáng (07:30 - 11:30)">Ca sáng (07:30 - 11:30)</option>
                <option value="Ca chiều (13:30 - 17:30)">Ca chiều (13:30 - 17:30)</option>
                <option value="Ca tối (18:00 - 21:00)">Ca tối (18:00 - 21:00)</option>
              </Select>
            </Field>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditingMeta(null)}>
              Đóng
            </Button>
            <Button
              disabled={updateSched.isPending}
              onClick={async () => {
                if (!editingMeta.id) return;
                try {
                  const nextMeta = {
                    ...(editingMeta.meta ?? {}),
                    machine_no: machineNo.trim() || undefined,
                    shift: cabinShift || undefined,
                  };
                  await updateSched.mutateAsync({
                    id: editingMeta.id,
                    data: { meta: nextMeta },
                  });
                  void queryClient.invalidateQueries({ queryKey: ['/api/v1/schedules'] });
                  toast.success('Đã cập nhật số máy Cabin & ca học');
                  setEditingMeta(null);
                } catch (err) {
                  toast.error(getErrorMessage(err));
                }
              }}
            >
              {updateSched.isPending ? 'Đang lưu...' : 'Lưu'}
            </Button>
          </div>
        </FormDialog>
      )}
      <ConfirmDialog
        confirmLabel="Hủy lịch"
        tone="destructive"
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Huỷ lịch?"
        description="Huỷ lịch học này cùng danh sách học viên tham gia. Tiến độ đào tạo đã ghi nhận sẽ không bị ảnh hưởng."
        pending={del.isPending}
        onConfirm={async () => {
          if (!deleting?.id) return;
          try {
            await del.mutateAsync({ id: deleting.id });
            void queryClient.invalidateQueries({ queryKey: ['/api/v1/schedules'] });
            setDeleting(null);
            toast.success('Đã huỷ lịch');
          } catch (err) {
            setDeleting(null);
            toast.error(getErrorMessage(err));
          }
        }}
      />
    </section>
  );
}
