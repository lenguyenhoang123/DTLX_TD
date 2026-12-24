import { useEffect, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/shared/Field';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { Can } from '@/auth/PermissionGuard';
import { StatusBadge } from '@/components/features/admin/common';
import { fmtDate, fmtMoney } from '@/components/features/admin/format';
import { useListExamSessions, useGetExamSession } from '@/api/endpoints/examination/examination';
import { useDeepLinkParam } from '@/hooks/use-deep-link';
import type { ExamSession } from '@/api/models';
import { panel, type SessionType, SESSION_STATUS, SESSION_TONE } from '@/components/features/admin/examination/exam-meta';
import { SessionFormDialog } from '@/components/features/admin/examination/SessionFormDialog';
import { SessionDetail } from '@/components/features/admin/examination/SessionDetail';

export function ExamSessionsPage({
  type,
  onPick,
  hideHeader = false,
  titleOverride,
  subtitleOverride,
}: {
  type: SessionType;
  onPick?: (s: ExamSession) => void;
  hideHeader?: boolean;
  titleOverride?: string;
  subtitleOverride?: string;
}) {
  const list = useListExamSessions({ session_type: type, per_page: 100, sort: 'exam_date', order: 'desc' });
  const [editing, setEditing] = useState<ExamSession | null | 'new'>(null);
  const [detail, setDetail] = useState<ExamSession | null>(null);
  const [deepId, setDeepId] = useState('');
  useDeepLinkParam('session', setDeepId);
  const deepSession = useGetExamSession(deepId, { query: { enabled: !!deepId } });
  useEffect(() => {
    const found = deepSession.data?.data;
    if (!found) return;
    setDetail(found);
    setDeepId('');
  }, [deepSession.data]);
  const title = titleOverride ?? (type === 'GRADUATION' ? 'Kỳ xét tốt nghiệp' : 'Kỳ sát hạch');
  const subtitle =
    subtitleOverride ??
    (type === 'GRADUATION'
      ? 'Quản lý kỳ xét tốt nghiệp theo hạng và khoá học; chọn học viên đủ điều kiện dự xét.'
      : 'Đăng ký với Phòng CSGT, thu lệ phí, nhập kết quả, lập danh sách thi lại. Thi tuần tự: lý thuyết đạt mới thi sa hình, sa hình đạt mới thi đường trường. Lý thuyết đạt được bảo lưu theo Cài đặt; thi phần nào nộp phí phần đó.');

  if (detail) {
    return (
      <div className="space-y-4">
        <header className="ops-page-heading">
          <div>
            <h1>{title}</h1>
            <p>{subtitle}</p>
          </div>
          <div className="ops-heading-actions shrink-0">
            <Select
              aria-label="Chọn kỳ"
              className="w-80"
              value={detail.id ?? ''}
              onChange={(e) => {
                const next = list.data?.data?.find((item) => item.id === e.target.value);
                if (next) setDetail(next);
              }}
            >
              {!list.data?.data?.some((item) => item.id === detail.id) && <option value={detail.id}>{detail.code}</option>}
              {(list.data?.data ?? []).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.code} · {fmtDate(item.exam_date)} · {SESSION_STATUS[item.status ?? ''] ?? '—'}
                </option>
              ))}
            </Select>
            <Button variant="outline" onClick={() => setDetail(null)}>
              ← Danh sách kỳ
            </Button>
          </div>
        </header>
        <SessionDetail key={detail.id} session={list.data?.data?.find((item) => item.id === detail.id) ?? detail} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {!hideHeader && (
        <header className="ops-page-heading">
          <div><h1>{title}</h1><p>{subtitle}</p></div>
          <Can permission="exam:manage">
            <div className="ops-heading-actions shrink-0">
            <Button onClick={() => setEditing('new')}>
              <Plus size={15} />
              Tạo kỳ mới
            </Button>
            </div>
          </Can>
        </header>
      )}
      {list.isPending ? (
        <Loading label="Đang tải danh sách kỳ..." />
      ) : list.isError ? (
        <div role="alert" className={panel}>
          <p>Không tải được danh sách kỳ.</p>
          <Button className="mt-2" onClick={() => list.refetch()}>
            Thử lại
          </Button>
        </div>
      ) : !(list.data?.data ?? []).length ? (
        <EmptyState title="Chưa có kỳ nào" />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {(list.data?.data ?? []).map((s) => (
            <div key={s.id} className={panel}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{s.code}</p>
                  {s.name && <p className="text-sm text-muted-foreground">{s.name}</p>}
                </div>
                <StatusBadge
                  label={SESSION_STATUS[s.status ?? ''] ?? s.status}
                  tone={SESSION_TONE[s.status ?? ''] ?? 'muted'}
                />
              </div>
              <div className="mt-2 space-y-1 text-sm">
                <p>
                  {fmtDate(s.exam_date)}
                  {s.exam_date_2 ? ` → ${fmtDate(s.exam_date_2)}` : ''}
                  {s.exam_time ? ` · ${s.exam_time}` : ''}
                </p>
                <p>
                  <b>{s.total_candidates ?? 0}</b> {type === 'GRADUATION' ? 'học viên' : 'thí sinh'}
                  {(s.total_debt ?? 0) > 0 && <> · còn thu <b className="text-warning">{fmtMoney(s.total_debt)}</b></>}
                </p>
                {s.location && <p className="text-muted-foreground">{s.location}</p>}
                {s.reg_date && (
                  <p className="text-xs text-muted-foreground">
                    ĐK CSGT: {fmtDate(s.reg_date)}
                  </p>
                )}
                {!!s.license_classes?.length && (
                  <p className="text-xs">Hạng: {s.license_classes.join(', ')}</p>
                )}
              </div>
              <div className="mt-3 flex gap-2">
                <Button onClick={() => (onPick ? onPick(s) : setDetail(s))}>
                  Mở danh sách
                </Button>
                <Can permission="exam:manage">
                  <Button

                    variant="outline"
                    onClick={() => setEditing(s)}
                    disabled={s.status === 'CONFIRMED'}
                  >
                    <Pencil size={13} />
                    Sửa
                  </Button>
                </Can>
              </div>
            </div>
          ))}
        </div>
      )}
      {/* Chỉ gắn khi mở: ô nhập lấy giá trị của kỳ thi đúng một lần lúc gắn. */}
      {editing !== null && (
        <SessionFormDialog type={type} session={editing} onClose={() => setEditing(null)} />
      )}
    </div>
  );
}
