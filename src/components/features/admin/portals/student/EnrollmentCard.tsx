import { PORTAL_DOC_TYPE_LABELS } from '../portal-labels';
import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/premium-controls';
import { Field, Select } from '@/components/shared/Field';
import { FormDialog } from '@/components/shared/FormDialog';
import { Loading } from '@/components/shared/Feedback';
import { getErrorMessage } from '@/utils/error';
import { useSetSatisfaction, useGetEnrollmentProgress, useGetEnrollmentDossierStatus } from '@/api/endpoints/enrollments/enrollments';
import { useExamHistory, useGetExamSession } from '@/api/endpoints/examination/examination';
import type { GplxIssuanceInfo } from '@/types/gplx';
import type { Enrollment, ProgressView } from '@/api/models';
import { domainLabel, fmtDate, fmtMoney } from '@/components/features/admin/format';
import { DomainsTable } from '@/components/features/admin/ProgressDomains';
import { PortalMetric, StageTimeline } from '@/components/features/admin/PortalPresentation';
import { StatusBadge } from '@/components/features/admin/common';
import { fmtExamParts } from '@/components/features/admin/portals/portal-format';
import { ExamAttemptCard } from './ExamAttemptCard';
import { EXAM_PART_LABELS } from './exam-labels';

function UpcomingExamInfo({ sessionId }: { sessionId: string }) {
  const s = useGetExamSession(sessionId, { query: { enabled: !!sessionId } });
  const d = s.data?.data;
  if (s.isPending) return <span className="text-muted-foreground">đang tải lịch thi…</span>;
  if (s.isError || !d) return <span className="text-muted-foreground">—</span>;
  return (
    <span>
      {fmtDate(d.exam_date)}
      {d.exam_time ? ` ${d.exam_time}` : ''}
      {d.location ? ` · ${d.location}` : ''}
    </span>
  );
}

function addMonthsIso(isoDate?: string | null, months = 12): string | null {
  if (!isoDate) return null;
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return null;
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
}

export function EnrollmentCard({
  e,
  courseName,
  defermentMonths = 12,
}: {
  e: Enrollment;
  courseName?: string;
  defermentMonths?: number;
}) {
  const history = useExamHistory(e.id!, { query: { enabled: !!e.id } });
  const progress = useGetEnrollmentProgress(e.id ?? '', { query: { enabled: !!e.id } });
  const dossier = useGetEnrollmentDossierStatus(e.id ?? '', { query: { enabled: !!e.id } });
  const sat = useSetSatisfaction();
  const qc = useQueryClient();
  const [scoreOpen, setScoreOpen] = useState(false);
  const [score, setScore] = useState(e.satisfaction_score ?? 5);
  const attempts = history.data?.data ?? [];
  const pv = progress.data?.data as ProgressView | undefined;
  const p = pv?.progress;
  const gplxInfo = ((e.progress as Record<string, unknown> | undefined)?.gplx_issuance ??
    undefined) as GplxIssuanceInfo | undefined;
  // Lượt sắp tới = candidate mới nhất chưa có kết quả.
  const upcoming = attempts.find((a) => !a.result_status);
  const missingDocs = (dossier.data?.data?.missing_required ?? []).map(
    (k) => PORTAL_DOC_TYPE_LABELS[k] ?? k,
  );
  const retained = upcoming?.retained_results
    ? Object.values(upcoming.retained_results)
    : attempts[0]?.retained_results
      ? Object.values(attempts[0].retained_results)
      : [];
  const progressView = progress.data?.data;
  const feeDebt = attempts.reduce(
    (acc, a) => acc + Math.max(0, (a.fee_amount ?? 0) - (a.fee_paid ?? 0)),
    0,
  );
  const todos: string[] = [];
  if (missingDocs.length > 0) {
    todos.push(`Bổ sung giấy tờ hồ sơ còn thiếu: ${missingDocs.join(', ')}.`);
  }
  if (feeDebt > 0) {
    todos.push(`Hoàn tất lệ phí thi còn thiếu: ${fmtMoney(feeDebt)}.`);
  }
  if (upcoming) {
    todos.push(
      `Chuẩn bị dự thi kỳ sắp tới (SBD: ${upcoming.sbd || 'chờ cấp'}) — mang theo CCCD bản gốc.`,
    );
  }
  if ((e.workflow_step ?? 0) >= 5 && e.satisfaction_score == null) {
    todos.push('Gửi đánh giá mức độ hài lòng khóa học (1–5 sao).');
  }
  if (e.workflow_step === 9 && gplxInfo?.status === 'ISSUED') {
    todos.push(
      `Bằng lái đã được cấp số ${gplxInfo.license_no ?? ''} — liên hệ Trung tâm để nhận bằng.`,
    );
  }
  const [cardTab, setCardTab] = useState<'progress' | 'timeline' | 'exams'>('progress');
  return (
    <article className="space-y-4 rounded-lg border bg-card p-4">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">
          {courseName ?? `Khoá học #${e.course_id?.slice(0, 8) ?? '—'}`}
        </h3>
        <StatusBadge label={`Bước ${e.workflow_step ?? '—'}/9`} tone="muted" />
      </header>

      {todos.length > 0 && (
        <div className="rounded-md border border-warning/30 bg-warning-soft/70 p-3 text-xs text-warning">
          <p className="mb-1 font-semibold">Việc cần làm của bạn:</p>
          <ul className="list-inside list-disc space-y-0.5">
            {todos.map((t, idx) => (
              <li key={idx}>{t}</li>
            ))}
          </ul>
        </div>
      )}

      {e.workflow_step === 9 && (
        <div className="rounded-md border border-success/30 bg-success-soft p-3 text-sm text-success">
          <p className="font-semibold">
            Trạng thái cấp phát GPLX:{' '}
            {gplxInfo?.status === 'DELIVERED'
              ? 'Đã bàn giao bằng lái'
              : gplxInfo?.status === 'ISSUED'
                ? 'Đã có số GPLX — chờ nhận bằng'
                : 'Đạt sát hạch — đang chờ Sở cấp GPLX'}
          </p>
          {gplxInfo?.license_no && (
            <p className="mt-0.5 text-xs">
              Số GPLX: <b>{gplxInfo.license_no}</b>
              {gplxInfo.issued_date ? ` · Ngày cấp: ${fmtDate(gplxInfo.issued_date)}` : ''}
              {gplxInfo.delivered_date ? ` · Ngày nhận: ${fmtDate(gplxInfo.delivered_date)}` : ''}
            </p>
          )}
        </div>
      )}

      <Tabs
        label="Chi tiết khóa học"
        value={cardTab}
        onChange={setCardTab}
        items={[
          { value: 'progress', label: 'Tiến độ đào tạo' },
          { value: 'timeline', label: 'Lộ trình 9 bước' },
          {
            value: 'exams',
            label: `Lịch sử thi & Đánh giá${attempts.length ? ` (${attempts.length})` : ''}`,
          },
        ]}
      />

      {cardTab === 'progress' && (
        <div className="space-y-3">
          {(() => {
            // Chỉ tiêu động theo rule — ô thuộc domain not_applicable
            // (vd Cabin/DAT với hạng A1/A) không hiển thị.
            const state = (key: string) => progressView?.domains?.[key]?.state;
            const tiles: Array<{ key: string; label: string; text: string }> = [
              {
                key: 'theory',
                label: 'Lý thuyết',
                text: `${p?.theory?.hours ?? 0}${pv?.requirements?.theory_hours != null ? ` / ${pv.requirements.theory_hours}` : ''} giờ`,
              },
              {
                key: 'cabin',
                label: 'Cabin',
                text: `${p?.cabin?.hours ?? 0}${pv?.requirements?.cabin_hours != null ? ` / ${pv.requirements.cabin_hours}` : ''} giờ`,
              },
              {
                key: 'dat_km',
                label: 'DAT',
                text: `${p?.dat?.km ?? 0}${pv?.requirements?.dat_km != null ? ` / ${pv.requirements.dat_km}` : ''} km · ${p?.dat?.hours ?? 0} giờ`,
              },
              {
                key: 'dat_night',
                label: 'DAT ban đêm',
                text: `${p?.dat?.night_hours ?? 0}${pv?.requirements?.dat_night_hours != null ? ` / ${pv.requirements.dat_night_hours}` : ''} giờ`,
              },
              {
                key: 'dat_auto',
                label: 'DAT số tự động',
                text: `${p?.dat?.auto_hours ?? 0}${pv?.requirements?.dat_auto_hours != null ? ` / ${pv.requirements.dat_auto_hours}` : ''} giờ`,
              },
            ].filter((t) => state(t.key) !== 'not_applicable');
            return (
              <div
                className="grid gap-2 rounded-md border bg-muted/20 p-3 text-sm sm:grid-cols-5"
              >
                {tiles.map((t) => (
                  <div key={t.key}>
                    <p className="text-xs text-muted-foreground">{t.label}</p>
                    <p className="font-medium tabular-nums">{t.text}</p>
                  </div>
                ))}
              </div>
            );
          })()}

          {missingDocs.length > 0 && (
            <p role="alert" className="rounded-md bg-warning-soft p-2 text-sm text-warning">
              Giấy tờ còn thiếu: {missingDocs.join(', ')}
            </p>
          )}

          <div className="space-y-2">
            <p className="text-sm font-medium">Tiến độ đào tạo chính thức</p>
            {progress.isPending ? (
              <Loading />
            ) : progress.isError ? (
              <p role="alert" className="text-sm text-destructive">
                {getErrorMessage(progress.error)}
              </p>
            ) : (
              <>
                <div className="space-y-3">
                  {Object.entries(progressView?.domains ?? {}).map(([key, domain]) => {
                    if (domain.state === 'not_applicable') return null;
                    const km = (domain.required_km ?? 0) > 0;
                    const required = km ? domain.required_km : domain.required_hours;
                    const actual = km ? domain.actual_km : domain.actual_hours;
                    const unit = km ? 'km' : 'giờ';
                    const known =
                      actual != null &&
                      required != null &&
                      required > 0 &&
                      domain.state !== 'config_missing' &&
                      domain.state !== 'data_missing';
                    return (
                      <PortalMetric
                        key={key}
                        label={domainLabel(key)}
                        value={known ? actual + ' / ' + required + ' ' + unit : '— / —'}
                        percent={known ? (actual / required) * 100 : undefined}
                      />
                    );
                  })}
                  <details className="rounded border p-2">
                    <summary className="cursor-pointer text-sm font-medium">
                      Chi tiết định mức và trạng thái
                    </summary>
                    <div className="overflow-x-auto">
                      <DomainsTable domains={progressView?.domains} />
                    </div>
                  </details>
                </div>
                {!!progressView?.missing?.length && (
                  <div className="rounded border p-3 text-sm">
                    <p className="font-medium">Nội dung đào tạo còn thiếu</p>
                    <ul className="mt-1 list-disc space-y-1 pl-5">
                      {progressView.missing.map((domain) => (
                        <li key={domain}>{domainLabel(domain)}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {!!progressView?.config_missing?.length && (
                  <p className="text-sm text-warning">
                    Chưa cấu hình định mức: {progressView.config_missing.map(domainLabel).join(', ')}.
                    Liên hệ trung tâm để kiểm tra.
                  </p>
                )}
              </>
            )}
            <p className="text-xs text-muted-foreground">
              Đối chiếu định mức của khóa học; không thay thế kết quả xét tốt nghiệp.
            </p>
          </div>
        </div>
      )}

      {cardTab === 'timeline' && (
        <div className="space-y-2">
          <h4 className="text-sm font-medium">Bạn đang ở bước</h4>
          <StageTimeline step={e.workflow_step} />
        </div>
      )}

      {cardTab === 'exams' && (
        <div className="space-y-3">
          {upcoming && (
            <div className="rounded-md border border-blue-200 bg-blue-50 p-2.5 text-sm">
              <span className="font-medium">Kỳ thi sắp tới</span> — SBD{' '}
              <b>{upcoming.sbd ?? 'chưa cấp'}</b>
              {' · '}
              <UpcomingExamInfo sessionId={upcoming.session_id ?? ''} />
              {upcoming.exam_parts ? ` · phần thi: ${fmtExamParts(upcoming.exam_parts)}` : ''}
            </div>
          )}

          {retained.length > 0 && (
            <div className="rounded-md border bg-muted/30 p-2.5 text-xs">
              <p className="font-medium">Kết quả phần thi được bảo lưu ({defermentMonths} tháng):</p>
              <p className="mt-0.5 text-muted-foreground">
                {retained
                  .map((r) => {
                    const exp = addMonthsIso(r.recorded_at, defermentMonths);
                    return `${EXAM_PART_LABELS[r.part ?? ''] ?? r.part} (đạt ${fmtDate(r.recorded_at)}${exp ? ` · hạn bảo lưu ${fmtDate(exp)}` : ''})`;
                  })
                  .join(' · ')}
              </p>
            </div>
          )}

          <div className="space-y-1.5 text-sm">
            <p className="font-medium">Lịch sử sát hạch</p>
            {history.isPending ? (
              <Loading />
            ) : history.isError ? (
              <p role="alert" className="text-destructive">
                {getErrorMessage(history.error)}
              </p>
            ) : (
              !attempts.length && <p className="text-muted-foreground">Chưa có lượt thi.</p>
            )}
            {attempts.map((a, index) => (
              <ExamAttemptCard key={a.id ?? index} attempt={a} />
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t pt-3 text-sm">
            <span>
              Đánh giá mức độ hài lòng:{' '}
              <strong>
                {e.satisfaction_score != null ? `${e.satisfaction_score}/5` : 'chưa đánh giá'}
              </strong>
            </span>
            {(e.workflow_step ?? 0) >= 5 ? (
              <Button
                variant="outline"
                onClick={() => {
                  setScore(e.satisfaction_score ?? 5);
                  setScoreOpen(true);
                }}
              >
                {e.satisfaction_score != null ? 'Cập nhật đánh giá' : 'Đánh giá'}
              </Button>
            ) : (
              <span className="text-xs text-muted-foreground">Đánh giá khi hoàn thành khóa</span>
            )}
            <Button asChild variant="outline">
              <Link to="/practice">Luyện thi thử</Link>
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Luyện thi trên trang công cộng — kết quả làm đề không cộng vào giờ học lý thuyết chính
            thức.
          </p>
        </div>
      )}

      <FormDialog
        open={scoreOpen}
        onOpenChange={setScoreOpen}
        pending={sat.isPending}
        title="Đánh giá mức độ hài lòng"
        description="Chấm điểm từ 1 đến 5 sao cho chất lượng đào tạo của khóa học bạn đang theo học."
      >
        <div className="space-y-3 p-1">
          <Field label="Điểm hài lòng" required>
            <Select
              aria-label="Điểm hài lòng"
              value={score}
              onChange={(ev) => setScore(Number(ev.target.value))}
            >
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {n} / 5
                </option>
              ))}
            </Select>
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="outline" disabled={sat.isPending} onClick={() => setScoreOpen(false)}>
              Huỷ
            </Button>
            <Button
              disabled={sat.isPending}
              onClick={async () => {
                try {
                  await sat.mutateAsync({ id: e.id!, data: { score } });
                  toast.success('Đã gửi đánh giá');
                  setScoreOpen(false);
                  await qc.invalidateQueries();
                } catch (err) {
                  toast.error(getErrorMessage(err));
                }
              }}
            >
              Gửi đánh giá
            </Button>
          </div>
        </div>
      </FormDialog>
    </article>
  );
}
