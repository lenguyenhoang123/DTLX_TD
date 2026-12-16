import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Tabs } from '@/components/ui/premium-controls';
import { Field, Input, Select } from '@/components/shared/Field';
import { hasPermission } from '@/auth/permissions';
import { getErrorMessage } from '@/utils/error';
import { useAuthStore } from '@/stores/auth';
import { useListInstructors } from '@/api/endpoints/instructors/instructors';
import { useDashboardQuality } from '@/api/endpoints/dashboard/dashboard';
import type { QualityBreakdownRow, QualityPartRow } from '@/api/models';
import { useCourseOptions } from '@/components/features/admin/documents/useCourseOptions';
import { partLabel } from '@/components/features/admin/examination/exam-meta';

function pct(v?: number | null): string {
  return v == null ? '—' : `${(v * 100).toFixed(1)}%`;
}

function StatTile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

/** Quality Dashboard — tỷ lệ đạt lần đầu + hài lòng + chỉ tiêu (BC-06 §7). */
/** Bảng breakdown chất lượng (theo khóa / theo hạng — HDSD §18.3). */

function QualityBreakdownTable({ rows }: { rows: QualityBreakdownRow[] }) {
  if (!rows.length)
    return <p className="text-sm text-muted-foreground">Chưa có dữ liệu.</p>;
  return (
    <div className="ops-data-table">
      <div className="ops-table-scroll">
        <table>
          <thead>
            <tr>
              <th>Nhóm</th>
              <th className="text-right">Lượt đầu</th>
              <th className="text-right">Đạt</th>
              <th className="text-right">Tỷ lệ đạt lần đầu</th>
              <th className="text-right">Khảo sát</th>
              <th className="text-right">Điểm TB</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.key ?? r.label}>
                <td>{r.label ?? r.key}</td>
                <td className="text-right tabular-nums">{r.first_attempt_denom ?? 0}</td>
                <td className="text-right tabular-nums">{r.first_attempt_pass ?? 0}</td>
                <td className="text-right tabular-nums">{pct(r.first_attempt_pass_rate)}</td>
                <td className="text-right tabular-nums">{r.surveyed ?? 0}</td>
                <td className="text-right tabular-nums">
                  {r.avg_score == null ? '—' : r.avg_score.toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function QualityDashboardPage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [courseId, setCourseId] = useState('');
  const [instructorId, setInstructorId] = useState('');
  const permissions = useAuthStore((s) => s.permissions);
  const courseOptions = useCourseOptions(hasPermission(permissions, 'course:read'));
  const instructors = useListInstructors(
    { per_page: 100, sort: 'code' },
    { query: { enabled: hasPermission(permissions, 'instructor:read') } },
  );
  const instructorCodeMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const inst of instructors.data?.data ?? []) {
      if (inst.id && inst.code) m.set(inst.id, inst.code);
    }
    return m;
  }, [instructors.data]);
  const formatLimitation = (raw: string) => {
    if (raw.startsWith('lich_su_thieu:')) {
      return 'Một số hồ sơ từ bước 6 trở lên chưa có lượt sát hạch ghi nhận trong hệ thống (ví dụ hồ sơ chuyển tiếp hoặc chưa chốt kỳ thi).';
    }
    if (raw.startsWith('vang_thi:')) {
      return 'Các lượt vắng thi được tách riêng, không tính vào mẫu số tỷ lệ đạt.';
    }
    if (raw.startsWith('chi_tieu_chua_cau_hinh:')) {
      return 'Chưa cấu hình ngưỡng chỉ tiêu chất lượng tại Cài đặt hệ thống.';
    }
    return raw;
  };
  const params = {
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
    ...(courseId ? { course_id: courseId } : {}),
    ...(instructorId ? { instructor_id: instructorId } : {}),
  };
  const q = useDashboardQuality(params);
  const r = q.data?.data;
  const a = r?.attempts;
  const s = r?.satisfaction;
  const t = r?.targets;
  const [qualityTab, setQualityTab] = useState<
    'overview' | 'instructors' | 'courses' | 'classes' | 'parts'
  >('overview');

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Từ ngày">
          <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label="Đến ngày">
          <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </Field>
        <Field label="Khóa học">
          <Select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            <option value="">Tất cả</option>
            {courseOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Giáo viên">
          <Select value={instructorId} onChange={(e) => setInstructorId(e.target.value)}>
            <option value="">Tất cả</option>
            {(instructors.data?.data ?? []).map((i) => (
              <option key={i.id} value={i.id}>
                {i.code} — {i.full_name}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      {q.isError && (
        <div role="alert" className="rounded-md border p-4 text-sm">
          <p className="text-destructive">{getErrorMessage(q.error)}</p>
          <Button variant="outline" className="mt-2" onClick={() => q.refetch()}>
            Thử lại
          </Button>
        </div>
      )}
      {q.isPending && <p className="text-sm">Đang tải...</p>}

      {r && (
        <>
          <Tabs
            label="Phân tích chất lượng đào tạo"
            value={qualityTab}
            onChange={setQualityTab}
            items={[
              { value: 'overview', label: 'Chỉ số tổng hợp' },
              {
                value: 'instructors',
                label: `Giáo viên theo chỉ tiêu${(r.instructors ?? []).length ? ` (${(r.instructors ?? []).length})` : ''}`,
              },
              { value: 'courses', label: 'Thống kê theo khóa' },
              { value: 'classes', label: 'Thống kê theo hạng' },
              { value: 'parts', label: 'Theo phần thi' },
            ]}
          />

          {qualityTab === 'overview' && (
            <>
              <h2 className="text-sm font-semibold uppercase text-muted-foreground">
                Kết quả sát hạch
              </h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <StatTile
                  label="Lượt thi hợp lệ"
                  value={String(a?.valid_attempts ?? 0)}
                  sub={`${a?.pass_attempts ?? 0} đạt · ${a?.distinct_students ?? 0} HV`}
                />
                <StatTile
                  label="Tỷ lệ đạt chung"
                  value={pct(a?.overall_pass_rate)}
                  sub={`${a?.pass_attempts ?? 0}/${a?.valid_attempts ?? 0} lượt`}
                />
                <StatTile
                  label="Đạt sát hạch lần đầu"
                  value={pct(a?.first_attempt_pass_rate)}
                  sub={`${a?.first_attempt_pass ?? 0}/${a?.first_attempt_denom ?? 0} lượt đầu`}
                />
                <StatTile
                  label="Đạt cuối cùng"
                  value={pct(a?.final_pass_rate)}
                  sub={`${a?.final_pass ?? 0}/${a?.first_attempt_denom ?? 0} enrollment`}
                />
                <StatTile
                  label="Vắng thi"
                  value={String(a?.absent_count ?? 0)}
                  sub="Tham khảo — không vào mẫu số"
                />
                <StatTile
                  label="Thiếu lịch sử thi"
                  value={String(a?.missing_history ?? 0)}
                  sub="Enrollment chưa có lượt SH hợp lệ trong hệ thống"
                />
                <StatTile
                  label="Lượt đầu là vắng"
                  value={String(a?.absent_first_slot ?? 0)}
                  sub="Cần kiểm tra thứ tự lần thi"
                />
                <StatTile
                  label="Chỉ tiêu đạt lần đầu"
                  value={r.targets_configured ? pct(t?.first_attempt_pass_target) : 'Chưa cấu hình'}
                  sub="Thiết lập tại Cài đặt hệ thống"
                />
              </div>

              <h2 className="text-sm font-semibold uppercase text-muted-foreground">Mức độ hài lòng</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <StatTile label="HV được khảo sát" value={String(s?.surveyed ?? 0)} />
                <StatTile
                  label="Đã đánh giá"
                  value={String(s?.responded ?? 0)}
                  sub={`Tỷ lệ phản hồi ${pct(s?.response_rate)}`}
                />
                <StatTile label="Điểm TB (1–5)" value={s?.avg_score?.toFixed(2) ?? '—'} />
                <StatTile
                  label="Tỷ lệ hài lòng"
                  value={s?.satisfied_rate == null ? 'Chưa xác định' : pct(s.satisfied_rate)}
                  sub={
                    s?.threshold_used == null
                      ? 'Ngưỡng hài lòng chưa xác nhận'
                      : `Ngưỡng ≥ ${s.threshold_used}`
                  }
                />
              </div>

              {!!r.data_limitations?.length && (
                <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  <p className="font-medium">Hạn chế dữ liệu</p>
                  <ul className="mt-1 list-disc pl-5">
                    {r.data_limitations.map((l, i) => (
                      <li key={i}>{formatLimitation(l)}</li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          {qualityTab === 'instructors' && (
            <>
              <h2 className="text-sm font-semibold uppercase text-muted-foreground">
                Giáo viên theo chỉ tiêu
              </h2>
              {!r.targets_configured ? (
                <p className="text-sm text-muted-foreground">
                  Chưa cấu hình chỉ tiêu chất lượng trong Cài đặt hệ thống — hệ thống chưa xếp loại
                  giáo viên dưới chỉ tiêu.
                </p>
              ) : (r.instructors ?? []).length === 0 ? (
                <p className="text-sm text-muted-foreground">Chưa có dữ liệu giáo viên.</p>
              ) : (
                <div className="ops-data-table">
                  <div className="ops-table-scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Mã GV</th>
                          <th>Họ tên</th>
                          <th className="text-right">Lượt đầu</th>
                          <th className="text-right">Đạt</th>
                          <th className="text-right">Tỷ lệ đạt lần đầu</th>
                          <th>Chỉ tiêu</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(r.instructors ?? []).map((i) => (
                          <tr
                            key={i.instructor_id}
                            className={i.below_target === true ? 'bg-red-50' : undefined}
                          >
                            <td>{(i.instructor_id && instructorCodeMap.get(i.instructor_id)) ?? i.instructor_id?.slice(0, 8)}</td>
                            <td>{i.instructor_name}</td>
                            <td className="text-right tabular-nums">
                              {i.first_attempt_denom ?? 0}
                            </td>
                            <td className="text-right tabular-nums">
                              {i.first_attempt_pass ?? 0}
                            </td>
                            <td className="text-right tabular-nums">
                              {pct(i.first_attempt_pass_rate)}
                            </td>
                            <td>
                              {i.below_target === true ? (
                                <span className="rounded bg-red-100 px-1.5 py-0.5 text-xs font-medium text-red-800">
                                  Dưới chỉ tiêu
                                </span>
                              ) : (
                                <span className="text-xs text-muted-foreground">Đạt</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}

          {qualityTab === 'courses' && (
            <>
              <h2 className="text-sm font-semibold uppercase text-muted-foreground">
                Thống kê theo khóa
              </h2>
              <QualityBreakdownTable rows={r.by_course ?? []} />
            </>
          )}

          {qualityTab === 'classes' && (
            <>
              <h2 className="text-sm font-semibold uppercase text-muted-foreground">
                Thống kê theo hạng đào tạo
              </h2>
              <QualityBreakdownTable rows={r.by_license_class ?? []} />
            </>
          )}

          {qualityTab === 'parts' && (
            <>
              <h2 className="text-sm font-semibold uppercase text-muted-foreground">
                Tỷ lệ đạt theo phần thi
              </h2>
              <QualityPartTable rows={r.by_part ?? []} />
              <p className="text-xs text-muted-foreground">
                Mã phần thi động theo rule snapshot — không hardcode LT/SH/DT. Mẫu số tỷ lệ đạt
                = lượt Đạt + Không đạt; Vắng / Chưa thi / Miễn / Bảo lưu loại khỏi mẫu số.
              </p>
            </>
          )}
        </>
      )}
    </div>
  );
}

/** Bảng tỷ lệ đạt theo phần thi (V5.6/CN-D02) — part codes dynamic. */
function QualityPartTable({ rows }: { rows: QualityPartRow[] }) {
  if (!rows.length)
    return <p className="text-sm text-muted-foreground">Chưa có dữ liệu phần thi.</p>;
  return (
    <div className="ops-data-table">
      <div className="ops-table-scroll">
        <table>
          <thead>
            <tr>
              <th>Phần thi</th>
              <th className="text-right">Đã thi</th>
              <th className="text-right">Đạt</th>
              <th className="text-right">Không đạt</th>
              <th className="text-right">Tỷ lệ đạt</th>
              <th className="text-right">Vắng</th>
              <th className="text-right">Chưa thi</th>
              <th className="text-right">Miễn</th>
              <th className="text-right">Bảo lưu</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.part}>
                <td className="font-medium">{partLabel(r.part ?? '')}</td>
                <td className="text-right tabular-nums">{r.attempted ?? 0}</td>
                <td className="text-right tabular-nums">{r.pass ?? 0}</td>
                <td className="text-right tabular-nums">{r.fail ?? 0}</td>
                <td className="text-right tabular-nums">{pct(r.pass_rate)}</td>
                <td className="text-right tabular-nums">{r.absent ?? 0}</td>
                <td className="text-right tabular-nums">{r.not_taken ?? 0}</td>
                <td className="text-right tabular-nums">{r.not_applicable ?? 0}</td>
                <td className="text-right tabular-nums">{r.retained ?? 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Đánh giá học viên — staff xem/ghi nhận satisfaction (enrollment:write). */