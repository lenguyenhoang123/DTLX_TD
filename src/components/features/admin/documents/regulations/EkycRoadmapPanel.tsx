import { maskStudentIdentity } from '@/lib/mask-student-identity';
import { useState } from 'react';
import { Download } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, Input, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { CopyTableButton } from '@/components/shared/CopyTableButton';
import { hasPermission } from '@/auth/permissions';
import { getErrorMessage } from '@/utils/error';
import { fetchAllFiltered } from '@/lib/fetch-all';
import { useQueryClient } from '@tanstack/react-query';
import { listStudents, useListStudents, useUpdateStudent } from '@/api/endpoints/students/students';
import { useGetSetting } from '@/api/endpoints/settings/settings';
import type { Student } from '@/api/models';
import { fmtDate } from '@/components/features/admin/format';

export function EkycRoadmapPanel({
  permissions,
}: {
  permissions: ReadonlySet<string>;
}) {
  const roadmap = useGetSetting('ekyc.roadmap');
  const canReadStudents = hasPermission(permissions, 'student:read');
  const canManage = hasPermission(permissions, 'student:manage');
  const unverified = useListStudents(
    { alert: 'ekyc_unverified' as never, per_page: 100 },
    { query: { enabled: canReadStudents } },
  );
  const update = useUpdateStudent();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Student | null>(null);
  const [method, setMethod] = useState('');
  const [verifiedAt, setVerifiedAt] = useState('');
  const [note, setNote] = useState('');

  const value = (roadmap.data?.data?.value ?? null) as {
    deadline?: string;
    source?: string;
    note?: string;
  } | null;
  const configured = !!roadmap.data?.data?.configured && !!value?.deadline;
  const daysLeft = configured
    ? Math.ceil(
        (new Date(value!.deadline!).getTime() - Date.now()) / 86400000,
      )
    : null;

  const students: Student[] = unverified.data?.data ?? [];
  const total = unverified.data?.meta?.total ?? students.length;

  const exportCsv = () => {
    const header = 'student_id,code,full_name,cccd_number,ekyc_status';
    const rows = students.map((s) =>
      [
        s.id ?? '',
        s.code ?? '',
        `"${(s.full_name ?? '').replace(/"/g, '""')}"`,
        s.cccd_number ? maskStudentIdentity(s.cccd_number) : '',
        ((s.ekyc_info as Record<string, unknown> | undefined)?.status as string) ??
          'UNVERIFIED',
      ].join(','),
    );
    const blob = new Blob(
      ['﻿' + [header, ...rows].join('\n')],
      { type: 'text/csv;charset=utf-8' },
    );
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'hoc-vien-chua-xac-thuc.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const save = () => {
    if (!editing?.id) return;
    update.mutate(
      {
        id: editing.id,
        data: {
          ekyc_info: {
            status: 'VERIFIED',
            method: method || null,
            verified_at: verifiedAt || null,
            note: note || null,
          },
        },
      },
      {
        onSuccess: () => {
          setEditing(null);
          toast.success('Đã ghi nhận xác thực');
          void qc.invalidateQueries({ queryKey: ['/api/v1/students'] });
          void unverified.refetch();
        },
        onError: (err) => toast.error(getErrorMessage(err)),
      },
    );
  };

  return (
    <div className="rounded-md border p-3 space-y-2">
      <div className="flex flex-wrap items-center gap-4">
        <h3 className="text-sm font-semibold">
          Lộ trình định danh điện tử
        </h3>
        {configured ? (
          <>
            <span className="text-sm">
              Hạn: <b>{fmtDate(value!.deadline)}</b>
            </span>
            <span className="text-sm">
              Còn lại:{' '}
              <b>
                {daysLeft! >= 0
                  ? `${daysLeft} ngày`
                  : `Quá hạn ${-daysLeft!} ngày`}
              </b>
            </span>
            {!!value?.source && (
              <span className="text-xs text-muted-foreground">
                Nguồn: {value.source}
              </span>
            )}
          </>
        ) : (
          <span className="rounded-md bg-warning-soft px-2 py-1 text-xs text-warning">
            Chưa cấu hình mốc hạn định danh điện tử
          </span>
        )}
      </div>
      {canReadStudents && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm">
              Học viên chưa xác thực:{' '}
              <b>{unverified.isPending ? '…' : total}</b>
            </span>
            <Button
              variant="outline"
              onClick={exportCsv}
              disabled={!students.length}
            >
              <Download className="h-4 w-4" /> Xuất danh sách (CSV)
            </Button>
            {/* HDSD §20.2 — sao chép toàn bộ danh sách chưa xác thực
                (alert=ekyc_unverified), không chỉ 100 dòng đã tải. */}
            <CopyTableButton
              label="Sao chép bảng"
              scope="filtered"
              headers={['Mã HV', 'Họ tên', 'CCCD', 'Trạng thái định danh']}
              rows={async () => {
                const { rows, truncated } = await fetchAllFiltered((p) =>
                  listStudents({ ...p, alert: 'ekyc_unverified' as never }),
                );
                if (truncated) {
                  toast.warning('Danh sách vượt 2.000 HV — chỉ sao chép phần đầu.');
                }
                return rows.map((s) => [
                  s.code ?? '',
                  s.full_name ?? '',
                  s.cccd_number ? maskStudentIdentity(s.cccd_number) : '',
                  ((s.ekyc_info as Record<string, unknown> | undefined)?.status as string) ??
                    'UNVERIFIED',
                ]);
              }}
            />
          </div>
          {students.length > 0 && (
            <div className="ops-data-table">
              <div className="ops-table-scroll max-h-72 overflow-auto">
                <table>
                  <thead>
                    <tr>
                      <th>Mã HV</th>
                      <th>Họ tên</th>
                      <th>CCCD</th>
                      {canManage && <th className="w-28 text-right">Thao tác</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {students.map((s) => (
                      <tr key={s.id}>
                        <td className="font-medium whitespace-nowrap">{s.code}</td>
                        <td>{s.full_name}</td>
                        <td className="whitespace-nowrap">{maskStudentIdentity(s.cccd_number)}</td>
                        {canManage && (
                          <td className="text-right">
                            <Button
                              variant="outline"
                              onClick={() => {
                                const ek = (s.ekyc_info ?? {}) as Record<
                                  string,
                                  unknown
                                >;
                                setMethod((ek.method as string) ?? '');
                                setVerifiedAt(
                                  (ek.verified_at as string) ?? '',
                                );
                                setNote((ek.note as string) ?? '');
                                setEditing(s);
                              }}
                            >
                              Cập nhật
                            </Button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
      {editing && (
        <FormDialog
          open
          onOpenChange={(o) => !o && setEditing(null)}
          title={`Ghi xác thực — ${editing.full_name}`}
          description="DTLX 360 chỉ ghi nhận trạng thái — không tích hợp VNeID/đầu đọc chip/nhận diện khuôn mặt."
        >
          <div className="grid gap-3">
            <Field label="Phương thức xác thực" required>
              <Select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
              >
                <option value="">— Chọn —</option>
                <option value="CHIP_READER">Đầu đọc chip</option>
                <option value="VNEID">VNeID</option>
                <option value="FACE_RECOGNITION">
                  Nhận diện khuôn mặt
                </option>
              </Select>
            </Field>
            <Field label="Ngày xác thực">
              <Input
                type="date"
                value={verifiedAt}
                onChange={(e) => setVerifiedAt(e.target.value)}
              />
            </Field>
            <Field label="Ghi chú">
              <Input
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </Field>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setEditing(null)}>
                Huỷ
              </Button>
              <Button onClick={save} disabled={update.isPending || !method}>
                {update.isPending ? 'Đang lưu...' : 'Ghi xác thực'}
              </Button>
            </div>
          </div>
        </FormDialog>
      )}
    </div>
  );
}
