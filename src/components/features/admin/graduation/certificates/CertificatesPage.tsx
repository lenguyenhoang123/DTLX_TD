import { useEffect, useMemo, useState } from 'react';
import { Download, Eye, Printer } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/premium-controls';
import { Field, Select } from '@/components/shared/Field';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { Can } from '@/auth/PermissionGuard';
import {
  hasPermission,
  isAggregateOnlyRole,
  isEntityScopedRole,
} from '@/auth/permissions';
import { useAuthStore } from '@/stores/auth';
import { getErrorMessage } from '@/utils/error';
import { StatusBadge } from '@/components/features/admin/common';
import { useListCertificates } from '@/api/endpoints/report2/report2';
import { useGetCourseDossierStatus, useListEnrollments } from '@/api/endpoints/enrollments/enrollments';
import { downloadCourseDossiersZip } from '@/api/v4-extensions';
import type { GplxIssuanceInfo } from '@/types/gplx';
import { fmtDate } from '@/components/features/admin/format';
import type { CertificateView } from '@/api/models';
import { panel, STEP_LABELS } from '@/components/features/admin/graduation/graduation-meta';
import { useCoursePicker } from '@/components/features/admin/graduation/useCoursePicker';
import { CertPrintDialog } from '@/components/features/admin/graduation/certificates/CertPrintDialog';
import { BatchCertDialog } from '@/components/features/admin/graduation/certificates/BatchCertDialog';
import { CardPrintDialog } from '@/components/features/admin/graduation/certificates/CardPrintDialog';
import { CardPreviewStrip } from '@/components/features/admin/graduation/certificates/CardPreviewStrip';
import { DossierDialog } from '@/components/features/admin/graduation/certificates/DossierDialog';
import { GplxIssuanceDialog } from './GplxIssuanceDialog';
import { GPLX_STATUS_META } from './gplx-status';
import { certScores, graduatedIds, saveDossierZip } from './certificate-rows';

export function CertificatesPage() {
  const { courseId, picker, courses } = useCoursePicker();
  const [tab, setTab] = useState<'certs' | 'cards' | 'dossier' | 'gplx'>('certs');
  const [issued, setIssued] = useState<string>('');
  const q = useListCertificates(
    courseId,
    tab === 'certs' && issued !== '' ? { issued: issued === 'yes' } : {},
    { query: { enabled: !!courseId } },
  );
  const enrollmentsQ = useListEnrollments(
    { course_id: courseId, per_page: 200 },
    { query: { enabled: !!courseId && tab === 'gplx' } },
  );
  const dossierQ = useGetCourseDossierStatus(courseId, {
    query: { enabled: !!courseId && tab === 'dossier' },
  });
  const [savingId, setSavingId] = useState('');
  const [viewing, setViewing] = useState<CertificateView | null>(null);
  const [batch, setBatch] = useState<CertificateView[]>([]);
  const [cardBatch, setCardBatch] = useState<CertificateView[]>([]);
  const [dossierFor, setDossierFor] = useState<CertificateView | null>(null);
  const [gplxTarget, setGplxTarget] = useState<{
    enrollment_id: string;
    student_code?: string;
    full_name?: string;
    info?: GplxIssuanceInfo;
  } | null>(null);
  const [zippingCourse, setZippingCourse] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const permissions = useAuthStore((s) => s.permissions);
  const user = useAuthStore((s) => s.user);
  const canWriteGplx =
    hasPermission(permissions, 'enrollment:write') &&
    !isEntityScopedRole(user?.role) && !isAggregateOnlyRole(user?.role);

  const rows = useMemo(() => q.data?.data ?? [], [q.data?.data]);
  // Mỗi lần đổi khoá, tab hoặc bộ lọc: tab chứng chỉ chọn sẵn người đạt.
  // Tải lại nền thì giữ lựa chọn của người dùng.
  const listKey = `${courseId}|${tab}|${issued}`;
  const [selectedFor, setSelectedFor] = useState('');
  const ready = !courseId || q.isSuccess;
  useEffect(() => {
    if (!ready || selectedFor === listKey) return;
    setSelectedFor(listKey);
    setSelected(tab === 'certs' ? graduatedIds(rows) : new Set());
  }, [ready, selectedFor, listKey, tab, rows]);
  const dossierById = useMemo(
    () => new Map((dossierQ.data?.data?.items ?? []).map((line) => [line.enrollment_id, line])),
    [dossierQ.data],
  );
  const gplxMap = useMemo(() => {
    const m = new Map<string, GplxIssuanceInfo>();
    for (const e of enrollmentsQ.data?.data ?? []) {
      const raw = (e.progress as Record<string, unknown> | undefined)?.gplx_issuance;
      if (e.id && raw && typeof raw === 'object') {
        m.set(e.id, raw as GplxIssuanceInfo);
      }
    }
    return m;
  }, [enrollmentsQ.data]);
  const passedRows = useMemo(
    () => rows.filter((c) => c.workflow_step === 9),
    [rows],
  );
  const selectedCourseCode =
    (courses.data?.data ?? []).find((c) => c.id === courseId)?.code ?? '';

  const onDownloadCourseZip = async () => {
    if (!courseId) return;
    setZippingCourse(true);
    try {
      await downloadCourseDossiersZip(courseId, selectedCourseCode || undefined);
      toast.success('Đã tải gói hồ sơ ZIP toàn khóa');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setZippingCourse(false);
    }
  };
  const onSaveDossier = async (cert: CertificateView) => {
    if (savingId) return;
    setSavingId(cert.enrollment_id ?? '');
    try {
      await saveDossierZip(cert);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSavingId('');
    }
  };
  const dossierCell = (c: CertificateView) => {
    if (dossierQ.isPending) return <span className="text-muted-foreground">Đang kiểm tra…</span>;
    const line = dossierById.get(c.enrollment_id ?? '');
    if (dossierQ.isError || !line) return <span className="text-muted-foreground">Không kiểm tra được</span>;
    if (!dossierQ.data?.data?.rules_configured)
      return <span className="text-muted-foreground">Chưa cấu hình giấy tờ bắt buộc</span>;
    return line.missing.length ? (
      <div>
        <StatusBadge label={`Thiếu ${line.missing.length}`} tone="warn" />
        <div className="mt-1 text-xs text-muted-foreground">{line.missing.join(', ')}</div>
      </div>
    ) : (
      <StatusBadge label="Đủ giấy tờ" tone="good" />
    );
  };
  const columns =
    tab === 'dossier'
      ? ['Học viên', 'Giấy tờ', 'Đã TN', '']
      : tab === 'certs'
        ? ['Chọn', 'Học viên', 'Lý thuyết', 'Mô phỏng', 'Sa hình', 'Đường trường', 'Ngày kiểm tra', 'Số chứng chỉ', 'Báo cáo 2', '']
        : ['Chọn', 'Học viên', 'Số chứng chỉ', 'Đã TN', 'Báo cáo 2', 'Bước', ''];
  const selectable = (c: CertificateView) =>
    tab === 'certs' ? !!c.graduated : tab === 'cards';
  const selectedCerts = rows.filter(
    (c) => c.enrollment_id && selected.has(c.enrollment_id),
  );

  const toggleAll = () => {
    const ids = rows
      .filter(selectable)
      .map((c) => c.enrollment_id as string);
    setSelected(
      selected.size === ids.length && ids.length > 0 ? new Set() : new Set(ids),
    );
  };

  return (
    <div className="space-y-4">
      <header className="ops-page-heading">
        <div>
          <h1>Chứng chỉ & thẻ học viên</h1>
          <p>
            Cấp số chứng chỉ khi in (điền sẵn theo mã chính thức, sửa được, duy nhất toàn hệ thống); in lại dùng
            số cũ. Thẻ học viên và chứng chỉ là bản in nội bộ — chưa phải phôi chính thức.
          </p>
        </div>
      </header>
      <div className={`${panel} space-y-3`}>
        <Tabs
          label="Phân hệ chứng chỉ & cấp phát"
          value={tab}
          onChange={setTab}
          items={[
            { value: 'certs', label: 'Chứng chỉ tốt nghiệp' },
            { value: 'cards', label: 'Thẻ học viên đi đường trường' },
            { value: 'dossier', label: 'Tải hồ sơ học' },
            { value: 'gplx', label: 'Cấp phát GPLX & Lưu trữ' },
          ]}
        />
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-72">{picker}</div>
          {tab === 'dossier' && courseId && (
            <Button
              variant="outline"
              onClick={() => void onDownloadCourseZip()}
              disabled={zippingCourse}
            >
              <Download size={14} />
              {zippingCourse ? 'Đang đóng gói ZIP khóa...' : 'Tải ZIP cả khoá'}
            </Button>
          )}
          {tab === 'certs' && (
            <Field label="Trạng thái cấp" className="w-44">
              <Select value={issued} onChange={(e) => setIssued(e.target.value)}>
                <option value="">Tất cả</option>
                <option value="yes">Đã cấp số</option>
                <option value="no">Chưa cấp</option>
              </Select>
            </Field>
          )}
          {tab !== 'dossier' && tab !== 'gplx' && selected.size > 0 && (
            <>
              <Button variant="outline" onClick={toggleAll}>
                Bỏ chọn ({selected.size})
              </Button>
              <Can permission="exam:manage">
                <Button
                  variant="outline"
                  onClick={() =>
                    tab === 'certs' ? setBatch(selectedCerts) : setCardBatch(selectedCerts)
                  }
                >
                  <Printer size={15} />
                  {tab === 'certs'
                    ? `In chứng chỉ đã chọn (${selected.size})`
                    : `In thẻ đã chọn (${selected.size})`}
                </Button>
              </Can>
            </>
          )}
        </div>
      </div>
      {courseId && tab === 'cards' && !q.isPending && !q.isError && rows.length > 0 && (
        <div className={`${panel} space-y-3`}>
          <CardPreviewStrip certs={rows} course={courses.data?.data?.find((c) => c.id === courseId)} />
        </div>
      )}
      {courseId &&
        (q.isPending ? (
          <Loading label="Đang tải danh sách..." />
        ) : q.isError ? (
          <div role="alert" className={panel}>
            <p>Không tải được danh sách.</p>
            <Button className="mt-2" onClick={() => q.refetch()}>
              Thử lại
            </Button>
          </div>
        ) : tab === 'gplx' ? (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <StatusBadge
                label={`${passedRows.length} HV đạt sát hạch (bước 9)`}
                tone="muted"
              />
              <StatusBadge
                label={`${passedRows.filter((r) => (gplxMap.get(r.enrollment_id ?? '')?.status ?? 'WAITING_ISSUANCE') === 'WAITING_ISSUANCE').length} chờ cấp GPLX`}
                tone="warn"
              />
              <StatusBadge
                label={`${passedRows.filter((r) => gplxMap.get(r.enrollment_id ?? '')?.status === 'ISSUED').length} đã có số GPLX`}
                tone="good"
              />
              <StatusBadge
                label={`${passedRows.filter((r) => gplxMap.get(r.enrollment_id ?? '')?.status === 'DELIVERED').length} đã trả bằng & lưu trữ`}
                tone="good"
              />
            </div>
            <div className="overflow-x-auto rounded-lg border bg-card">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted">
                  <tr>
                    {[
                      'Học viên',
                      'Trạng thái GPLX',
                      'Số GPLX / Ngày cấp',
                      'Ngày trả / Người nhận',
                      'Mã lưu trữ',
                      '',
                    ].map((h) => (
                      <th key={h} className="whitespace-nowrap p-3">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {passedRows.map((c) => {
                    const info = gplxMap.get(c.enrollment_id ?? '');
                    const st = info?.status ?? 'WAITING_ISSUANCE';
                    const meta = GPLX_STATUS_META[st] ?? GPLX_STATUS_META.WAITING_ISSUANCE;
                    return (
                      <tr key={c.enrollment_id} className="border-t">
                        <td className="p-3">
                          <p className="font-medium">{c.student_code}</p>
                          <p className="text-xs text-muted-foreground">{c.full_name}</p>
                        </td>
                        <td className="p-3">
                            <StatusBadge
                              label={`${meta.label}${info?.digital ? ' · Bản điện tử' : ''}`}
                              tone={meta.tone}
                            />
                        </td>
                        <td className="p-3 text-xs">
                          <p className="font-mono font-medium">{info?.license_no || '—'}</p>
                          <p className="text-muted-foreground">
                            {info?.issued_date ? `Cấp: ${fmtDate(info.issued_date)}` : ''}
                          </p>
                        </td>
                        <td className="p-3 text-xs">
                          <p>{info?.delivered_date ? fmtDate(info.delivered_date) : '—'}</p>
                          <p className="text-muted-foreground">{info?.receiver_name || ''}</p>
                        </td>
                        <td className="p-3 font-mono text-xs">{info?.archive_code || '—'}</td>
                        <td className="p-3 text-right">
                          {canWriteGplx && c.enrollment_id && (
                            <Button
                              variant="outline"
                              onClick={() =>
                                setGplxTarget({
                                  enrollment_id: c.enrollment_id as string,
                                  student_code: c.student_code,
                                  full_name: c.full_name,
                                  info,
                                })
                              }
                            >
                              Cập nhật GPLX
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {!passedRows.length && (
                    <tr>
                      <td colSpan={6} className="p-6 text-center text-muted-foreground">
                        Chưa có học viên đạt sát hạch (bước 9) trong khóa này.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted">
                <tr>
                  {columns.map((c) => (
                    <th key={c} className="whitespace-nowrap p-3">
                      {c === 'Chọn' ? (
                        <input
                          type="checkbox"
                          aria-label="Chọn tất cả"
                          onChange={toggleAll}
                          checked={selected.size > 0}
                        />
                      ) : (
                        c
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.enrollment_id} className="border-t">
                    {tab !== 'dossier' && (
                      <td className="p-3">
                        {selectable(c) && c.enrollment_id ? (
                          <input
                            type="checkbox"
                            aria-label={`Chọn ${c.student_code}`}
                            checked={selected.has(c.enrollment_id)}
                            onChange={(e) =>
                              setSelected((prev) => {
                                const next = new Set(prev);
                                if (e.target.checked) {
                                  next.add(c.enrollment_id as string);
                                } else {
                                  next.delete(c.enrollment_id as string);
                                }
                                return next;
                              })
                            }
                          />
                        ) : (
                          '—'
                        )}
                      </td>
                    )}
                    <td className="p-3">
                      <p className="font-medium">{c.full_name}</p>
                      <p className="text-xs text-muted-foreground">{c.student_code}</p>
                    </td>
                    {tab === 'dossier' && <td className="p-3">{dossierCell(c)}</td>}
                    {tab === 'certs' && (
                      <>
                        {certScores(c).map((value, index) => (
                          <td key={index} className="whitespace-nowrap p-3">{value}</td>
                        ))}
                        <td className="whitespace-nowrap p-3">
                          {c.graduation_exam_date
                            ? fmtDate(c.graduation_exam_date)
                            : c.graduated ? '—' : <span className="text-muted-foreground">Chưa đạt</span>}
                        </td>
                      </>
                    )}
                    {tab !== 'dossier' && (
                      <td className="p-3 font-mono">
                        {c.cert_no || <span className="font-sans text-muted-foreground">{c.graduated ? 'Cấp khi in' : '—'}</span>}
                      </td>
                    )}
                    {tab !== 'certs' && <td className="p-3">
                      <StatusBadge
                        label={c.graduated ? 'Đã TN' : 'Chưa'}
                        tone={c.graduated ? 'good' : 'muted'}
                      />
                    </td>}
                    {tab !== 'dossier' && <td className="p-3">
                      <StatusBadge
                        label={c.report2_sent ? 'Đã gửi' : 'Chưa'}
                        tone={c.report2_sent ? 'good' : 'muted'}
                      />
                    </td>}
                    {tab === 'cards' && <td className="p-3 text-xs">
                      {c.workflow_step} · {STEP_LABELS[c.workflow_step ?? 0] ?? ''}
                    </td>}
                    <td className="p-3 text-right">
                      {tab === 'dossier' ? (
                        <div className="flex justify-end gap-2">
                          <Button variant="outline" onClick={() => setDossierFor(c)}>
                            <Eye size={14} />
                            Xem hồ sơ
                          </Button>
                          <Button
                            variant="outline"
                            disabled={!!savingId || dossierById.get(c.enrollment_id ?? '')?.has_files === false}
                            onClick={() => void onSaveDossier(c)}
                          >
                            <Download size={14} />
                            {savingId && savingId === c.enrollment_id ? 'Đang tải...' : 'Tải về'}
                          </Button>
                        </div>
                      ) : (
                        <Button
                          variant="outline"
                          onClick={() => tab === 'cards' ? setCardBatch([c]) : setViewing(c)}
                        >
                          <Eye size={14} />
                          {tab === 'cards' ? 'Xem trước / in thẻ' : 'Xem / in chứng chỉ'}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {!rows.length && (
                  <tr>
                    <td colSpan={columns.length} className="p-6 text-center text-muted-foreground">
                      Không có học viên phù hợp.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ))}
      {!courseId && <EmptyState title="Chọn khoá để xem chứng chỉ" />}
      <CertPrintDialog cert={viewing} onClose={() => setViewing(null)} />
      <BatchCertDialog certs={batch} onClose={() => setBatch([])} />
      <CardPrintDialog certs={cardBatch} onClose={() => setCardBatch([])} />
      <DossierDialog cert={dossierFor} onClose={() => setDossierFor(null)} />
      {gplxTarget && (
        <GplxIssuanceDialog
          key={gplxTarget.enrollment_id}
          target={gplxTarget}
          initial={gplxTarget.info}
          courseId={courseId}
          onClose={() => setGplxTarget(null)}
        />
      )}
    </div>
  );
}
