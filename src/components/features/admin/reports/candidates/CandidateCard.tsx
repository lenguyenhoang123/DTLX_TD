import { maskStudentIdentity } from '@/lib/mask-student-identity';
import { useQueries } from '@tanstack/react-query';
import { Printer } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { EmptyState, Loading } from '@/components/shared/Feedback';
import { StatusBadge } from '@/components/features/admin/common';
import { DOMAIN_ORDER, domainLabel, fmtDate, fmtMoney } from '@/components/features/admin/format';
import { latestOfficial } from '@/components/features/admin/enrollments/exam-outlook';
import { StudentAlertsCard } from '@/components/features/admin/students/StudentAlertsCard';
import { getGetEnrollmentProgressQueryOptions } from '@/api/endpoints/enrollments/enrollments';
import { useExamHistory } from '@/api/endpoints/examination/examination';
import { useAuthStore } from '@/stores/auth';
import { workflowStepLabel } from '@/lib/workflow-steps';
import { escapeHtml, printPages, printTableHtml } from '@/lib/print';
import type {
  Card200Data,
  Card200DataGraduationEntriesItem,
  Card200DataOfficialEntriesItem,
  ProgressViewDomains,
} from '@/api/models';
import {
  CANDIDATE_SOURCES,
  FIN_DIRECTION,
  FIN_STATUS,
  PART_RESULT,
  RESULT_STATUS,
  SESSION_TYPES,
  panel,
  partLabel,
} from './report-meta';

function Field2({ label, value }: { label: string; value?: string | number | null }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm font-medium">{value ?? '—'}</p>
    </div>
  );
}

function examEntryRows(
  e: Card200DataGraduationEntriesItem | Card200DataOfficialEntriesItem,
): (string | number | null | undefined)[] {
  const parts = (e.parts ?? [])
    .map((p) => {
      const lbl = partLabel(p.code);
      const res = PART_RESULT[p.result ?? '']?.label ?? p.result ?? '—';
      const score = p.score === null || p.score === undefined ? '—' : p.score;
      return `${lbl}: ${score} (${res})${p.retained ? ' · bảo lưu' : ''}`;
    })
    .join(' | ');
  return [
    e.session_code,
    SESSION_TYPES[e.session_type] ?? e.session_type,
    e.exam_date ? fmtDate(e.exam_date) : '—',
    e.sbd ?? '—',
    parts || (e.exam_parts ?? []).map(partLabel).join(', ') || '—',
    RESULT_STATUS[e.result_status ?? '']?.label ?? e.result_status ?? '—',
    e.rule_version_code ?? '—',
  ];
}

const EXAM_HEADERS = ['Kỳ', 'Loại', 'Ngày thi', 'SBD', 'Phần thi', 'Kết quả', 'Quy tắc áp dụng'] as const;

const UNITS: Record<string, string> = { dat_km: 'km' };
const PROGRESS_HEADERS = ['Nội dung', 'Đạt được', 'Yêu cầu', 'Tình trạng'] as const;

/** Các dòng so sánh tiến độ với định mức; nội dung không áp dụng thì bỏ. */
function progressRows(domains?: ProgressViewDomains) {
  return DOMAIN_ORDER.flatMap((key) => {
    const d = domains?.[key];
    if (!d || d.state === 'not_applicable') return [];
    const unit = UNITS[key] ?? 'giờ';
    const km = unit === 'km';
    const required = km ? d.required_km : d.required_hours;
    return [{
      key,
      label: domainLabel(key),
      actual: `${((km ? d.actual_km : d.actual_hours) ?? 0).toLocaleString('vi-VN')} ${unit}`,
      required: d.state === 'config_missing' ? 'Chưa cấu hình' : `${(required ?? 0).toLocaleString('vi-VN')} ${unit}`,
      met: d.state === 'completed',
    }];
  });
}

/** Phiếu thí sinh — CN-C15 §3 mục I–VII. Fields PII/tài chính chỉ có
 * mặt khi BE cho phép (student:read / finance:read) — hiển thị thiếu
 * = thiếu quyền, không phải lỗi dữ liệu. */
export function CandidateCardView({
  card,
  isPending,
}: {
  card: Card200Data | undefined;
  isPending: boolean;
}) {
  const enrollments = card?.training?.enrollments ?? [];
  const progress = useQueries({
    queries: enrollments.map((t) => getGetEnrollmentProgressQueryOptions(t.enrollment_id, { query: { retry: false } })),
  });
  const history = useExamHistory(enrollments[0]?.enrollment_id ?? '', {
    query: { enabled: !!card?.official && !!enrollments[0], retry: false },
  });
  const canAlerts = useAuthStore((state) => state.permissions.has('alert:read'));
  if (isPending) return <Loading label="Đang tải phiếu thí sinh..." />;
  if (!card) return null;
  const s = card.student;
  const docs = card.documents;
  const training = card.training?.enrollments ?? [];
  const graduation = card.graduation?.entries ?? [];
  const official = card.official?.entries ?? [];
  const finance = card.finance;
  const warnings = card.warnings ?? [];
  const progressOf = new Map(training.map((t, index) => [t.enrollment_id, progressRows(progress[index]?.data?.data?.domains)]));
  const latest = official[0];
  const outlook = history.data?.data ? latestOfficial(history.data.data)?.outlook : undefined;

  const print = () => {
    if (!s) return;
    const pages: string[] = [];
    pages.push(`<div class="print-page">
  <h2 style="margin:0 0 4px;font-size:18px">PHIẾU THÍ SINH — ${escapeHtml(s.full_name ?? '')}</h2>
  <p class="print-meta">${escapeHtml(s.code)} · ${escapeHtml(
    CANDIDATE_SOURCES[s.source] ?? s.source,
  )} · in nội bộ</p>
  <table class="print-table"><tbody>
    <tr><th>Mã HV</th><td>${escapeHtml(s.code)}</td><th>Họ tên</th><td>${escapeHtml(s.full_name ?? '')}</td></tr>
    <tr><th>CCCD</th><td>${escapeHtml(s.cccd_masked ?? '—')}</td><th>Ngày sinh</th><td>${escapeHtml(
      s.date_of_birth ? fmtDate(s.date_of_birth) : s.birth_year ? String(s.birth_year) : '—',
    )}</td></tr>
    <tr><th>Điện thoại</th><td>${escapeHtml(maskStudentIdentity(s.phone))}</td><th>Địa chỉ</th><td>${escapeHtml(s.address ?? '—')}</td></tr>
    <tr><th>Nguồn hồ sơ</th><td>${escapeHtml(
      CANDIDATE_SOURCES[s.source] ?? s.source,
    )}</td><th>Nhập học</th><td>${escapeHtml(fmtDate(s.enrolled_at))}</td></tr>
  </tbody></table>
</div>`);
    if (docs) {
      pages.push(
        printTableHtml({
          title: 'II. Hồ sơ và giấy tờ',
          subtitle: `${docs.total} loại · ${docs.with_file} có tệp · ${docs.with_paper} có bản giấy`,
          headers: ['Giấy tờ', 'Tệp', 'Bản giấy', 'Ngày nộp'],
          rows: (docs.items ?? []).map((d) => [
            d.title,
            d.has_file ? 'Có' : '—',
            d.has_paper ? 'Có' : '—',
            d.paper_at ? fmtDate(d.paper_at) : '—',
          ]),
        }),
      );
    }
    if (training.length) {
      pages.push(
        printTableHtml({
          title: 'III. Tiến độ đào tạo',
          headers: ['Khoá', 'Hạng', 'Cơ sở', 'Nhà đầu tư', 'Bước', 'Số CC'],
          rows: training.map((t) => [
            `${t.course_code ?? ''} ${t.course_name ?? ''}`.trim(),
            t.license_class ?? '—',
            t.campus_code ?? '—',
            t.investor_name ?? '—',
            workflowStepLabel(t.workflow_step),
            t.cert_no ?? '—',
          ]),
        }),
      );
    }
    for (const t of training) {
      const rows = progressOf.get(t.enrollment_id) ?? [];
      if (!rows.length) continue;
      pages.push(
        printTableHtml({
          title: `Tiến độ so với định mức: ${t.course_name ?? t.course_code ?? ''}`,
          headers: PROGRESS_HEADERS,
          rows: rows.map((r) => [r.label, r.actual, r.required, r.met ? 'Đủ' : 'Chưa đủ']),
        }),
      );
    }
    if (graduation.length) {
      pages.push(
        printTableHtml({
          title: 'IV. Kiểm tra tốt nghiệp',
          headers: EXAM_HEADERS,
          rows: graduation.map(examEntryRows),
        }),
      );
    }
    if (official.length) {
      pages.push(
        printTableHtml({
          title: 'V. Kết quả sát hạch',
          headers: EXAM_HEADERS,
          rows: official.map(examEntryRows),
        }),
      );
    }
    if (finance) {
      pages.push(
        printTableHtml({
          title: 'VI. Lệ phí và công nợ',
          subtitle: `Phải thu ${fmtMoney(finance.expected_total)} · Đã thu ${fmtMoney(
            finance.paid_total,
          )} · Còn nợ ${fmtMoney(finance.outstanding)}`,
          headers: ['Nghiệp vụ', 'Chiều', 'Số tiền', 'Đã thu/chi', 'Còn lại', 'Trạng thái'],
          rows: (finance.items ?? []).map((f) => [
            f.ref_label ?? f.tx_type,
            FIN_DIRECTION[f.direction] ?? f.direction,
            fmtMoney(f.amount),
            fmtMoney(f.paid_amount ?? 0),
            fmtMoney(f.outstanding),
            FIN_STATUS[f.status ?? '']?.label ?? f.status ?? '—',
          ]),
        }),
      );
    }
    if (warnings.length) {
      pages.push(
        printTableHtml({
          title: 'VII. Cảnh báo',
          headers: ['Nội dung'],
          rows: warnings.map((w) => [w.message]),
        }),
      );
    }
    void printPages(pages.join(''));
    toast.success('Đã chuẩn bị bản in phiếu thí sinh');
  };

  return (
    <div className="space-y-4">
      <div className={panel}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">
              PHIẾU THEO DÕI THÍ SINH — {s?.full_name ?? '—'}
            </h2>
            <p className="text-xs text-muted-foreground">
              {[s?.code, CANDIDATE_SOURCES[s?.source ?? ''], training[0] && workflowStepLabel(training[0].workflow_step)].filter(Boolean).join(' · ')}
            </p>
          </div>
          {card.print_allowed && (
            <Button variant="outline" onClick={print}>
              <Printer size={15} /> In phiếu
            </Button>
          )}
        </div>
      </div>

      <section className={panel}>
        <h3 className="mb-3 text-sm font-semibold">I. Thông tin thí sinh</h3>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field2 label="Mã học viên" value={s?.code} />
          <Field2 label="Họ tên" value={s?.full_name} />
          <Field2 label="CCCD" value={s?.cccd_masked} />
          <Field2
            label="Ngày sinh"
            value={
              s?.date_of_birth
                ? fmtDate(s.date_of_birth)
                : s?.birth_year
                  ? String(s.birth_year)
                  : '—'
            }
          />
          <Field2 label="Điện thoại" value={maskStudentIdentity(s?.phone)} />
          <Field2 label="Địa chỉ" value={s?.address} />
          <Field2
            label="Nguồn hồ sơ"
            value={s?.source ? (CANDIDATE_SOURCES[s.source] ?? s.source) : '—'}
          />
          <Field2 label="Ngày nhập học" value={s ? fmtDate(s.enrolled_at) : '—'} />
        </div>
      </section>

      {docs && (
        <section className={panel}>
          <h3 className="mb-3 text-sm font-semibold">
            II. Hồ sơ và giấy tờ{' '}
            <span className="text-xs font-normal text-muted-foreground">
              {docs.total} loại · {docs.with_file} có tệp · {docs.with_paper} có bản giấy
            </span>
          </h3>
          <ul className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            {(docs.items ?? []).map((d, i) => (
              <li key={i} className="flex items-center justify-between gap-2 border-b py-1">
                <span>{d.title}</span>
                <span className="flex gap-1">
                  {d.has_file && <StatusBadge label="Tệp" tone="good" />}
                  {d.has_paper && <StatusBadge label="Giấy" tone="muted" />}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={panel}>
        <h3 className="mb-3 text-sm font-semibold">III. Tiến độ đào tạo</h3>
        {training.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted">
                <tr>
                  {['Khoá học', 'Hạng', 'Cơ sở', 'Nhà đầu tư', 'Bước', 'Số chứng chỉ'].map((h) => (
                    <th key={h} className="whitespace-nowrap p-2">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {training.map((t) => (
                  <tr key={t.enrollment_id} className="border-t">
                    <td className="p-2">
                      <p className="font-medium">{t.course_code}</p>
                      <p className="text-xs text-muted-foreground">{t.course_name}</p>
                    </td>
                    <td className="p-2">{t.license_class ?? '—'}</td>
                    <td className="p-2">{t.campus_code ?? '—'}</td>
                    <td className="p-2">{t.investor_name ?? '—'}</td>
                    <td className="p-2">{workflowStepLabel(t.workflow_step)}</td>
                    <td className="p-2 font-mono text-xs">{t.cert_no ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Chưa có ghi danh.</p>
        )}
        {training.map((t) => {
          const rows = progressOf.get(t.enrollment_id) ?? [];
          return rows.length ? (
            <div key={t.enrollment_id} className="mt-3 overflow-x-auto">
              {training.length > 1 && <p className="mb-1 text-sm font-medium">{t.course_name ?? t.course_code}</p>}
              <table className="w-full text-left text-sm">
                <thead className="bg-muted">
                  <tr>{PROGRESS_HEADERS.map((label) => <th key={label} className="p-2">{label}</th>)}</tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.key} className="border-t">
                      <td className="p-2">{r.label}</td>
                      <td className="p-2">{r.actual}</td>
                      <td className="p-2">{r.required}</td>
                      <td className="p-2"><StatusBadge label={r.met ? 'Đủ' : 'Chưa đủ'} tone={r.met ? 'good' : 'warn'} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null;
        })}
      </section>

      {[
        { title: 'IV. Kiểm tra tốt nghiệp', rows: graduation },
        { title: 'V. Kết quả sát hạch', rows: official },
      ].map(({ title, rows }) => (
        <section key={title} className={panel}>
          <h3 className="mb-3 text-sm font-semibold">{title}</h3>
          {rows.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted">
                  <tr>
                    {EXAM_HEADERS.map((h) => (
                      <th key={h} className="whitespace-nowrap p-2">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((e) => (
                    <tr key={e.candidate_id} className="border-t align-top">
                      <td className="p-2">{e.session_code}</td>
                      <td className="p-2">{SESSION_TYPES[e.session_type] ?? e.session_type}</td>
                      <td className="p-2">{e.exam_date ? fmtDate(e.exam_date) : '—'}</td>
                      <td className="p-2 font-mono text-xs">{e.sbd ?? '—'}</td>
                      <td className="p-2 text-xs">
                        {(e.parts ?? []).length ? (
                          <ul className="space-y-0.5">
                            {(e.parts ?? []).map((p) => (
                              <li key={p.code} className="flex flex-wrap items-center gap-1">
                                <span className="font-medium">{partLabel(p.code)}</span>
                                <span>
                                  {p.score ?? '—'}
                                  {p.max_score ? `/${p.max_score}` : ''}
                                </span>
                                <StatusBadge
                                  label={PART_RESULT[p.result ?? '']?.label ?? p.result ?? '—'}
                                  tone={PART_RESULT[p.result ?? '']?.tone ?? 'muted'}
                                />
                                {p.retained && <StatusBadge label="Bảo lưu" tone="warn" />}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          (e.exam_parts ?? []).map(partLabel).join(', ') || '—'
                        )}
                      </td>
                      <td className="p-2">
                        <StatusBadge
                          label={RESULT_STATUS[e.result_status ?? '']?.label ?? e.result_status ?? '—'}
                          tone={RESULT_STATUS[e.result_status ?? '']?.tone ?? 'muted'}
                        />
                      </td>
                      <td className="p-2 text-xs">{e.rule_version_code ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Chưa có dữ liệu.</p>
          )}
          {rows === official && latest && outlook && (
            <p className="mt-3 text-sm">
              Còn phải thi: <b>{outlook.parts_remaining.length ? outlook.parts_remaining.map(partLabel).join(', ') : 'Không'}</b>
              {Object.entries(outlook.retained_until).map(([part, until]) => ` · ${partLabel(part)} bảo lưu đến hết ngày ${fmtDate(until)}`)}
            </p>
          )}
        </section>
      ))}

      {finance && (
        <section className={panel}>
          <h3 className="mb-3 text-sm font-semibold">VI. Lệ phí và công nợ</h3>
          <div className="mb-3 flex flex-wrap gap-2">
            <StatusBadge label={`Phải thu ${fmtMoney(finance.expected_total)}`} tone="muted" />
            <StatusBadge label={`Đã thu ${fmtMoney(finance.paid_total)}`} tone="good" />
            <StatusBadge
              label={`Còn nợ ${fmtMoney(finance.outstanding)}`}
              tone={finance.outstanding > 0 ? 'bad' : 'good'}
            />
          </div>
          {(finance.items ?? []).length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted">
                  <tr>
                    {['Nghiệp vụ', 'Chiều', 'Số tiền', 'Đã thu/chi', 'Còn lại', 'Trạng thái'].map(
                      (h) => (
                        <th key={h} className="whitespace-nowrap p-2">
                          {h}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {(finance.items ?? []).map((f) => (
                    <tr key={f.tx_id} className="border-t">
                      <td className="p-2">{f.ref_label ?? f.tx_type}</td>
                      <td className="p-2">{FIN_DIRECTION[f.direction] ?? f.direction}</td>
                      <td className="p-2">{fmtMoney(f.amount)}</td>
                      <td className="p-2">{fmtMoney(f.paid_amount ?? 0)}</td>
                      <td className="p-2">{fmtMoney(f.outstanding)}</td>
                      <td className="p-2">{FIN_STATUS[f.status ?? '']?.label ?? f.status ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Không có giao dịch liên quan.</p>
          )}
        </section>
      )}

      <section className={panel}>
        <h3 className="mb-3 text-sm font-semibold">VII. Cảnh báo</h3>
        {warnings.map((w) => (
          <p key={w.code} className="flex items-center gap-2 py-1 text-sm">
            <StatusBadge label="Chú ý" tone="warn" /> {w.message}
          </p>
        ))}
        {canAlerts && s?.student_id ? <StudentAlertsCard studentId={s.student_id} />
          : !warnings.length && <p className="text-sm text-muted-foreground">Không có.</p>}
      </section>
    </div>
  );
}

export function CandidateCardEmpty() {
  return <EmptyState title="Chọn học viên để xem phiếu thí sinh" />;
}
