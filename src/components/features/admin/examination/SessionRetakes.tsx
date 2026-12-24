import { useState } from 'react';
import { toast } from 'sonner';
import { listExamSessions, transferExamRetakes } from '@/api/endpoints/examination/examination';
import type { ExamRetakeEntry, ExamSession } from '@/api/models';
import { CopyTableButton } from '@/components/shared/CopyTableButton';
import { FormDialog } from '@/components/shared/FormDialog';
import { Button } from '@/components/ui/button';
import { StatusBadge } from '@/components/features/admin/common';
import { fmtDate, fmtMoney } from '@/components/features/admin/format';
import { queryClient } from '@/lib/query-client';
import { getErrorMessage, translateBackendMessage } from '@/utils/error';
import { partLabel } from './exam-meta';

const HEADERS = ['SBD', 'Học viên', 'Kết quả kỳ này', 'Còn phải thi', 'Phí', 'Giáo viên / nhà đầu tư', 'Bảo lưu đến'];
const parts = (codes?: readonly string[]) => (codes ?? []).map(partLabel).join(', ');
const retained = (row: ExamRetakeEntry) =>
  Object.entries(row.retained_until ?? {}).map(([part, until]) => `${partLabel(part)}: ${fmtDate(until)}`);

/** Danh sách thi lại của kỳ và việc đưa sang kỳ sát hạch tiếp theo. */
export function SessionRetakes({ session, rows, pending, canManage }: {
  session: ExamSession;
  rows: readonly ExamRetakeEntry[];
  pending: boolean;
  canManage: boolean;
}) {
  const [moving, setMoving] = useState(false);
  const [skipped, setSkipped] = useState<{ name: string; reason: string }[]>([]);
  // Theo mẫu: một nút, đưa mọi người còn phần phải thi vào kỳ chưa thi gần nhất.
  const move = async () => {
    if (!session.id || moving) return;
    setMoving(true);
    try {
      const target = await nextSession(session.id);
      if (!target?.id) {
        toast.error('Tạo kỳ sát hạch tiếp theo trước');
        return;
      }
      const ids = rows.map((row) => row.enrollment_id ?? '').filter(Boolean);
      let added = 0;
      const left: { name: string; reason: string }[] = [];
      for (let i = 0; i < ids.length; i += 200) {
        const { data } = await transferExamRetakes(session.id, {
          target_session_id: target.id,
          enrollment_ids: ids.slice(i, i + 200),
        });
        added += data?.added.length ?? 0;
        for (const item of data?.skipped ?? []) {
          // Người đã nằm trong kỳ nhận từ trước thì bỏ qua, như mẫu.
          if (item.reason === ALREADY_IN) continue;
          left.push({
            name: rows.find((row) => row.enrollment_id === item.enrollment_id)?.full_name ?? 'Học viên',
            reason: translateBackendMessage(item.reason) ?? 'Không đủ điều kiện',
          });
        }
      }
      toast.success(`Đã đưa ${added} học viên vào kỳ ${target.code}`);
      setSkipped(left);
      void queryClient.invalidateQueries({ queryKey: [`/api/v1/exam-sessions/${target.id}/candidates`] });
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/exam-sessions'] });
      void queryClient.invalidateQueries({ queryKey: ['/api/v1/enrollments'] });
      setMoving(false);
    }
  };
  return (
    <div className="ops-data-table">
      <div className="ops-table-toolbar">
        <p className="text-sm text-muted-foreground">
          Học viên còn phần phải thi sau kỳ này; phí tính theo phần còn lại (Cài đặt). Vắng thi thì thi lại toàn bộ phần đã
          đăng ký.
        </p>
        <div className="flex flex-wrap gap-2">
          {canManage && (
            <Button disabled={!rows.length} loading={moving} onClick={() => void move()}>
              Đưa vào kỳ sát hạch tiếp theo
            </Button>
          )}
          <CopyTableButton
            label="Sao chép danh sách thi lại"
            scope="filtered"
            headers={[...HEADERS, 'Hết bảo lưu']}
            rows={() =>
              rows.map((row) => [
                row.sbd ?? '',
                `${row.student_code ?? ''} ${row.full_name ?? ''}`.trim(),
                row.absent ? 'Vắng thi' : 'Không đạt',
                parts(row.parts_to_retake),
                row.fee_estimate != null ? fmtMoney(row.fee_estimate) : 'Chưa cấu hình phí',
                [row.instructor_name, row.investor_name].filter(Boolean).join(' · '),
                retained(row).join('; '),
                parts(row.retained_expired),
              ])
            }
          />
        </div>
      </div>
      <div className="ops-table-scroll">
        <table>
          <thead><tr>{HEADERS.map((label) => <th key={label}>{label}</th>)}</tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.candidate_id}>
                <td className="font-mono">{row.sbd ?? '—'}</td>
                <td><b>{row.full_name}</b><span className="block text-xs text-muted-foreground">{row.student_code}</span></td>
                <td><StatusBadge label={row.absent ? 'Vắng thi' : 'Không đạt'} tone={row.absent ? 'warn' : 'bad'} /></td>
                <td><b>{parts(row.parts_to_retake) || '—'}</b></td>
                <td>{row.fee_estimate != null ? fmtMoney(row.fee_estimate) : <span className="text-muted-foreground">Chưa cấu hình phí</span>}</td>
                <td>{row.instructor_name || '—'}<span className="block text-xs text-muted-foreground">{row.investor_name || '—'}</span></td>
                <td>
                  {retained(row).map((line) => <div key={line}>{line}</div>)}
                  {!!row.retained_expired?.length && <div className="text-destructive">Hết hạn: {parts(row.retained_expired)}</div>}
                  {!retained(row).length && !row.retained_expired?.length && '—'}
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr><td colSpan={HEADERS.length} className="p-6 text-center text-muted-foreground">
                {pending ? 'Đang tải...' : 'Không có thí sinh thi lại.'}
              </td></tr>
            )}
          </tbody>
        </table>
      </div>
      {!!skipped.length && (
        <FormDialog open onOpenChange={(open) => !open && setSkipped([])} title={`${skipped.length} học viên chưa chuyển được`}>
          <ul className="list-disc space-y-1 pl-5 text-sm">
            {skipped.map((item, index) => <li key={index}><b>{item.name}</b>: {item.reason}</li>)}
          </ul>
          <div className="mt-4 flex justify-end"><Button onClick={() => setSkipped([])}>Đóng</Button></div>
        </FormDialog>
      )}
    </div>
  );
}

const ALREADY_IN = 'Enrollment already registered in this session';

/** Kỳ sát hạch chưa thi có ngày gần nhất, trừ kỳ đang mở xem. */
async function nextSession(currentId: string): Promise<ExamSession | undefined> {
  const pages = await Promise.all(
    (['PLANNED', 'OPEN'] as const).map((status) =>
      listExamSessions({ session_type: 'OFFICIAL_EXAM', status, per_page: 100, sort: 'exam_date', order: 'asc' })),
  );
  return pages
    .flatMap((page) => page.data ?? [])
    .filter((item) => item.id !== currentId && item.exam_date)
    .sort((a, b) => (a.exam_date ?? '').localeCompare(b.exam_date ?? ''))[0];
}
