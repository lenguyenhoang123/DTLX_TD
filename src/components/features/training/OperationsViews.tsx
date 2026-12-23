import { useState } from 'react';
import { ArrowRight, FileText, Printer, Users, ClipboardCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/shared/Feedback';
import { ROLE_MENU, ROLES } from './roles';
import { qualitySummary, graduatePassed } from './demo-rules';
import { useTrainingSnapshot, useTrainingActions } from './use-training';
import {
  localDate,
  trainingReady,
  addMonths,
  daysLeft,
  REQUIRED_DOCS,
  type RecordRow,
} from './domain';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import type { Module } from './modules';
import RecordPage from './RecordPage';

const panel = 'rounded-lg border bg-card p-4 sm:p-5';
type PageLink = (page: string) => string;
export function AccountsPage({ module }: { module: Module }) {
  const [tab, setTab] = useState<'accounts' | 'roles'>('accounts');
  const [role, setRole] = useState<(typeof ROLES)[number]>('Giám đốc trung tâm');
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" aria-label="Quản lý tài khoản">
        <Button
          variant={tab === 'accounts' ? 'default' : 'outline'}
          onClick={() => setTab('accounts')}
        >
          Danh sách tài khoản
        </Button>
        <Button variant={tab === 'roles' ? 'default' : 'outline'} onClick={() => setTab('roles')}>
          Ma trận {ROLES.length} vai trò
        </Button>
      </div>
      {tab === 'accounts' ? (
        <RecordPage module={module} />
      ) : (
        <section className={panel}>
          <h1 className="mb-2">Vai trò và phạm vi nghiệp vụ</h1>
          <p className="mb-4 text-sm text-muted-foreground">
            Danh mục nghiệp vụ theo vai trò.
          </p>
          <div className="grid gap-4 lg:grid-cols-[minmax(200px,1fr)_2fr]">
            <div className="grid gap-1">
              {ROLES.map((r) => (
                <button
                  key={r}
                  onClick={() => setRole(r)}
                  className={
                    'rounded-md border p-2.5 text-left text-sm ' +
                    (role === r
                      ? 'border-primary bg-primary/10 font-semibold'
                      : 'hover:bg-muted')
                  }
                  aria-pressed={role === r}
                >
                  {r}
                </button>
              ))}
            </div>
            <div className="rounded-md border p-4">
              <h2 className="mb-3 font-semibold">{role}</h2>
              {ROLE_MENU[role].map((item) => (
                <p className="flex gap-2 border-b py-2.5 text-sm" key={item}>
                  <ClipboardCheck size={16} className="shrink-0 text-primary" />
                  {item}
                </p>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
export function QualityPage({ path }: { path: PageLink }) {
  const { records } = useTrainingSnapshot();
  const [courseId, setCourseId] = useState('');
  const [hang, setHang] = useState('');
  const allowed = records.students.filter(
    (s) =>
      (!courseId || s.values.course === courseId) &&
      (!hang || records.courses.find((c) => c.id === s.values.course)?.values.hang === hang),
  );
  const ids = new Set(allowed.map((s) => s.id));
  const scoped = {
    ...records,
    candidates: records.candidates.filter((r) => ids.has(r.values.student)),
    evaluations: records.evaluations.filter((r) => ids.has(r.values.student)),
  };
  const q = qualitySummary(scoped);
  const metrics = [
    {
      title: 'Tỷ lệ đạt sát hạch lần đầu',
      rate: q.passRate,
      n: q.passed,
      total: q.examCount,
      target: 75,
    },
    {
      title: 'Tỷ lệ học viên hài lòng',
      rate: q.satisfactionRate,
      n: q.satisfied,
      total: q.evaluationCount,
      target: 90,
    },
  ];
  return (
    <section className="space-y-4">
      <header className="ops-page-heading">
        <div>
          <h1>Chất lượng đào tạo</h1>
          <p>Chỉ tiêu 75% đạt lần đầu và 90% hài lòng.</p>
        </div>
        <Button asChild variant="outline">
          <Link to={path('evaluations')}>
            Phiếu đánh giá <ArrowRight size={16} />
          </Link>
        </Button>
      </header>
      <div className={panel + ' flex flex-wrap gap-4'}>
        <label className="grid gap-1 text-sm">
          Khoá học
          <select
            className="rounded-md border p-2"
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
          >
            <option value="">Tất cả khoá</option>
            {records.courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.values.name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          Hạng
          <select
            className="rounded-md border p-2"
            value={hang}
            onChange={(e) => setHang(e.target.value)}
          >
            <option value="">Tất cả hạng</option>
            {['B', 'B tự động', 'C1'].map((h) => (
              <option key={h}>{h}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {metrics.map((m) => (
          <article className={panel} key={m.title}>
            <h2 className="font-semibold">{m.title}</h2>
            <p className="my-3 text-3xl font-bold text-primary">
              {m.rate === null ? '—' : m.rate.toFixed(1) + '%'}
            </p>
            <div className="h-2 overflow-hidden rounded bg-muted">
              <div className="h-full bg-primary" style={{ width: (m.rate ?? 0) + '%' }} />
            </div>
            <p className="mt-3 text-sm text-muted-foreground">
              {m.n}/{m.total} kết quả đã ghi nhận · Chỉ tiêu {m.target}%
            </p>
            <p className="mt-2 text-sm font-medium">
              {m.rate === null
                ? 'Chưa có dữ liệu'
                : m.rate >= m.target
                  ? 'Đạt chỉ tiêu mẫu'
                  : 'Dưới chỉ tiêu mẫu'}
            </p>
          </article>
        ))}
      </div>
      <section className={panel}>
        <h2 className="mb-3 font-semibold">Theo giáo viên</h2>
        <div className="overflow-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-muted">
                {['Giáo viên', 'Học viên có kết quả lần đầu', 'Tỷ lệ đạt', 'Tỷ lệ hài lòng'].map(
                  (h) => (
                    <th key={h} className="p-3 whitespace-nowrap">
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {records.teachers.map((t) => {
                const studentIds = new Set(
                  allowed.filter((s) => s.values.teacher === t.id).map((s) => s.id),
                );
                const v = qualitySummary({
                  ...scoped,
                  candidates: scoped.candidates.filter((c) => studentIds.has(c.values.student)),
                  evaluations: scoped.evaluations.filter((e) => e.values.teacher === t.id),
                });
                return (
                  <tr key={t.id} className="border-t">
                    <td className="p-3">{t.values.name}</td>
                    <td className="p-3">{v.examCount}</td>
                    <td className="p-3">
                      {v.passRate === null ? '—' : v.passRate.toFixed(1) + '%'}
                    </td>
                    <td className="p-3">
                      {v.satisfactionRate === null ? '—' : v.satisfactionRate.toFixed(1) + '%'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!records.teachers.length && <EmptyState />}
        </div>
        <p className="mt-4 text-xs text-muted-foreground">
          Số liệu tính từ kết quả nhập trong bản xem thử.
        </p>
      </section>
    </section>
  );
}
export function ReportOnePage({ module }: { module: Module }) {
  const { records } = useTrainingSnapshot();
  const [tab, setTab] = useState<'records' | 'preview'>('records');
  const [courseId, setCourseId] = useState('');
  const [form, setForm] = useState('01');
  const course = records.courses.find((r) => r.id === courseId);
  const students = records.students.filter((s) => s.values.course === courseId);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button
          variant={tab === 'records' ? 'default' : 'outline'}
          onClick={() => setTab('records')}
        >
          Danh sách báo cáo
        </Button>
        <Button
          variant={tab === 'preview' ? 'default' : 'outline'}
          onClick={() => setTab('preview')}
        >
          Xem trước biểu mẫu
        </Button>
      </div>
      {tab === 'records' ? (
        <RecordPage module={module} />
      ) : (
        <section className={panel}>
          <header className="ops-page-heading">
            <div>
              <h1>Biểu mẫu Báo cáo 1</h1>
              <p>Bản xem trước dữ liệu, chưa phải mẫu biểu chính thức gửi Sở.</p>
            </div>
            <FileText className="text-primary" />
          </header>
          <div className="mb-4 flex flex-wrap gap-3">
            <label className="grid gap-1 text-sm">
              Khoá
              <select
                className="rounded-md border p-2"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
              >
                <option value="">Chọn khoá</option>
                {records.courses.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.values.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm">
              Biểu mẫu
              <select
                className="rounded-md border p-2"
                value={form}
                onChange={(e) => setForm(e.target.value)}
              >
                <option value="01">Mẫu số 01 – Đăng ký khoá</option>
                <option value="02">Mẫu số 02 – Danh sách học viên</option>
                <option value="03">Mẫu số 03 – Kế hoạch đào tạo</option>
              </select>
            </label>
          </div>
          {course ? (
            <div className="rounded-md border p-5">
              <p className="mb-3 text-xs font-semibold text-warning">
                BẢN MINH HOẠ · KHÔNG DÙNG NỘP HỒ SƠ
              </p>
              <h2 className="mb-3 text-lg font-bold">
                {form === '01'
                  ? 'Đăng ký khóa đào tạo'
                  : form === '02'
                    ? 'Danh sách học viên'
                    : 'Kế hoạch đào tạo'}
              </h2>
              <p className="mb-3 text-sm">
                {course.values.code} · {course.values.name} · Hạng {course.values.hang}
              </p>
              {form === '01' ? (
                <dl className="grid gap-2 text-sm sm:grid-cols-2">
                  {[
                    ['Khai giảng', course.values.start],
                    ['Bế giảng', course.values.end],
                    ['Số học viên kế hoạch', course.values.capacity],
                    ['Đã tiếp nhận', String(students.length)],
                  ].map(([k, v]) => (
                    <div className="border-b p-2" key={k}>
                      <dt className="text-muted-foreground">{k}</dt>
                      <dd className="font-semibold">{v || '—'}</dd>
                    </div>
                  ))}
                </dl>
              ) : form === '02' ? (
                <div className="space-y-2">
                  {students.map((s, i) => (
                    <p className="flex gap-3 border-b py-2 text-sm" key={s.id}>
                      <span>{i + 1}</span>
                      <strong>{s.values.code}</strong>
                      {s.values.name}
                    </p>
                  ))}
                  {!students.length && <EmptyState title="Chưa có học viên" />}
                </div>
              ) : (
                <div className="grid gap-2 text-sm">
                  {[
                    ['Lý thuyết', course.values.theoryStart, course.values.theoryEnd],
                    ['Sa hình', course.values.yardStart, course.values.yardEnd],
                    ['Đường trường', course.values.roadStart, course.values.roadEnd],
                    ['Tốt nghiệp', course.values.graduationDate, ''],
                  ].map(([k, a, b]) => (
                    <p className="border-b py-2" key={k}>
                      <strong>{k}: </strong>
                      {a || '—'} {b ? '– ' + b : ''}
                    </p>
                  ))}
                </div>
              )}
              <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
                <Printer size={15} /> In / xuất Excel chính thức cần mẫu biểu được duyệt.
              </div>
            </div>
          ) : (
            <EmptyState title="Chọn khoá để xem dữ liệu mẫu" />
          )}
        </section>
      )}
    </div>
  );
}
export function RelatedLinks({
  path,
  items,
}: {
  path: PageLink;
  items: { page: string; title: string }[];
}) {
  return (
    <div className="mb-4 flex flex-wrap gap-2">
      {items.map((item) => (
        <Button key={item.page} asChild variant="outline">
          <Link to={path(item.page)}>
            <Users size={15} />
            {item.title}
            <ArrowRight size={14} />
          </Link>
        </Button>
      ))}
    </div>
  );
}
export function BatchWorkflowPage({ module }: { module: Module }) {
  const { records } = useTrainingSnapshot();
  const mutation = useTrainingActions();
  const [tab, setTab] = useState<'list' | 'batch'>('list');
  const [parent, setParent] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [batch, setBatch] = useState('');
  const [date, setDate] = useState(localDate);
  const isGrad = module.key === 'graduationResults',
    isReport = module.key === 'report2';
  const parents = isGrad ? records.graduationSessions : isReport ? records.courses : records.exams;
  const parentRecord = parents.find((p) => p.id === parent);
  const rows = parentRecord
    ? records.students.filter((student) => {
        const course = records.courses.find((c) => c.id === student.values.course);
        if (isGrad)
          return (
            course?.values.hang === parentRecord.values.hang &&
            trainingReady(student, course) &&
            !records.graduationResults.some(
              (r) => r.values.session === parent && r.values.student === student.id,
            )
          );
        if (isReport)
          return (
            student.values.course === parent &&
            graduatePassed(records, student.id) &&
            !records.report2.some((r) => r.values.student === student.id)
          );
        return (
          records.report2.some(
            (r) => r.values.student === student.id && r.values.status === 'Đã gửi',
          ) &&
          !records.candidates.some(
            (r) => r.values.exam === parent && r.values.student === student.id,
          )
        );
      })
    : [];
  const chosen = rows.filter((r) => selected.includes(r.id));
  function toggle(id: string) {
    setSelected((old) => (old.includes(id) ? old.filter((x) => x !== id) : [...old, id]));
  }
  async function submit() {
    if (!chosen.length || !parentRecord || (isReport && (!batch.trim() || !date))) return;
    const payload: RecordRow[] = chosen.map((student, i): RecordRow => ({
      id: crypto.randomUUID(),
      values: isGrad
        ? {
            session: parent,
            student: student.id,
            fee: '0',
            theory: 'Chưa thi',
            simulation: 'Chưa thi',
            yard: 'Chưa thi',
            road: 'Chưa thi',
            status: 'Chưa kết luận',
          }
        : isReport
          ? {
              batch: batch.trim(),
              code: batch.trim() + '-' + student.values.code,
              student: student.id,
              date,
              status: 'Bản nháp',
            }
          : {
              exam: parent,
              student: student.id,
              number: 'DEMO-' + crypto.randomUUID().slice(0, 8) + '-' + (i + 1),
              fee: '0',
              feeStatus: 'Chưa đóng',
              theory: 'Chưa thi',
              yard: 'Chưa thi',
              road: 'Chưa thi',
            },
    }));
    try {
      await mutation.mutateAsync({ type: 'saveBatch', entity: module.key, rows: payload });
      setSelected([]);
      setTab('list');
      toast.success('Đã tạo ' + payload.length + ' bản ghi mẫu');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không tạo được bản ghi');
    }
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button variant={tab === 'list' ? 'default' : 'outline'} onClick={() => setTab('list')}>
          Danh sách
        </Button>
        <Button variant={tab === 'batch' ? 'default' : 'outline'} onClick={() => setTab('batch')}>
          {isReport ? 'Lập báo cáo từ học viên đã chọn' : 'Thêm học viên đủ điều kiện'}
        </Button>
      </div>
      {tab === 'list' ? (
        <RecordPage module={module} />
      ) : (
        <section className={panel}>
          <header className="ops-page-heading">
            <div>
              <h1>
                {isReport
                  ? 'Lập báo cáo 2'
                  : isGrad
                    ? 'Lấy danh sách xét tốt nghiệp'
                    : 'Thêm thí sinh vào kỳ'}
              </h1>
              <p>Chọn học viên để tạo bản nháp trong bản xem thử.</p>
            </div>
          </header>
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <label className="grid gap-1 text-sm">
              {isReport ? 'Khoá học' : isGrad ? 'Kỳ xét tốt nghiệp' : 'Kỳ sát hạch'}
              <select
                className="h-10 rounded-md border px-3"
                value={parent}
                onChange={(e) => {
                  setParent(e.target.value);
                  setSelected([]);
                }}
              >
                <option value="">Chọn</option>
                {parents.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.values.name}
                  </option>
                ))}
              </select>
            </label>
            {isReport && (
              <>
                <label className="grid gap-1 text-sm">
                  Số đợt báo cáo
                  <Input value={batch} onChange={(e) => setBatch(e.target.value)} />
                </label>
                <label className="grid gap-1 text-sm">
                  Ngày lập
                  <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                </label>
              </>
            )}
          </div>
          <div className="ops-data-table">
            <div className="ops-table-toolbar">
              <span className="text-sm">
                {rows.length} học viên đủ điều kiện · {chosen.length} đã chọn
              </span>
              <Button
                variant="outline"
                disabled={!rows.length}
                onClick={() =>
                  setSelected(chosen.length === rows.length ? [] : rows.map((r) => r.id))
                }
              >
                {rows.length && chosen.length === rows.length ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
              </Button>
            </div>
            <div className="ops-table-scroll">
              <table>
                <thead>
                  <tr>
                    {['Chọn', 'Mã học viên', 'Họ tên', 'Định danh', 'Sức khoẻ', 'Hồ sơ'].map(
                      (h) => (
                        <th key={h}>{h}</th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <input
                          type="checkbox"
                          aria-label={'Chọn ' + r.values.name}
                          checked={selected.includes(r.id)}
                          onChange={() => toggle(r.id)}
                        />
                      </td>
                      <td>{r.values.code}</td>
                      <td>{r.values.name}</td>
                      <td>{r.values.verified === 'Có' ? 'Đã xác thực' : 'Chưa xác thực'}</td>
                      <td>
                        {(daysLeft(addMonths(r.values.healthDate || '', 12)) ?? -1) >= 0
                          ? 'Còn hạn'
                          : 'Cần kiểm tra'}
                      </td>
                      <td>
                        {REQUIRED_DOCS.every((_, i) => r.values['doc' + i] === 'Có')
                          ? 'Đủ'
                          : 'Thiếu'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!rows.length && (
              <EmptyState
                title={parent ? 'Không có học viên phù hợp' : 'Chọn kỳ hoặc khoá để xem danh sách'}
              />
            )}
          </div>
          <div className="mt-4 flex justify-end">
            <Button
              disabled={
                !chosen.length || mutation.isPending || (isReport && (!batch.trim() || !date))
              }
              onClick={() => void submit()}
            >
              {mutation.isPending
                ? 'Đang lập...'
                : isReport
                  ? 'Lập báo cáo mẫu'
                  : 'Thêm ' + chosen.length + ' học viên'}
            </Button>
          </div>
        </section>
      )}
    </div>
  );
}
export function CertificatePage({ module }: { module: Module }) {
  const { records } = useTrainingSnapshot();
  const [selected, setSelected] = useState('');
  const record = records.certificates.find((r) => r.id === selected),
    student = records.students.find((s) => s.id === record?.values.student),
    course = records.courses.find((c) => c.id === student?.values.course);
  return (
    <div className="space-y-5">
      <RecordPage module={module} />
      <section className={panel}>
        <h2 className="mb-3 font-semibold">Xem trước chứng chỉ / thẻ / hồ sơ học</h2>
        <label className="grid max-w-md gap-1 text-sm">
          Chọn bản ghi
          <select
            className="h-10 rounded-md border px-3"
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            <option value="">Chọn</option>
            {records.certificates.map((r) => (
              <option key={r.id} value={r.id}>
                {r.values.code} – {r.values.kind}
              </option>
            ))}
          </select>
        </label>
        {record && student ? (
          <div className="mx-auto mt-5 max-w-xl rounded-md border p-7 text-center">
            <p className="text-xs font-bold tracking-wide text-warning">
              MINH HOẠ · KHÔNG CÓ GIÁ TRỊ PHÁP LÝ
            </p>
            <h3 className="my-4 text-xl font-bold uppercase">{record.values.kind}</h3>
            <p className="text-sm">Mã bản xem thử: {record.values.code}</p>
            <p className="my-4 text-lg font-semibold">{student.values.name}</p>
            <p className="text-sm">
              {student.values.code} · {course?.values.name} · Hạng {course?.values.hang}
            </p>
            {record.values.kind === 'Hồ sơ học' && (
              <p className="mt-3 text-sm">
                Lý thuyết {student.values.lt || 0} giờ · Cabin {student.values.cabin || 0} giờ · DAT{' '}
                {student.values.km || 0} km
              </p>
            )}
            <p className="mt-5 text-xs text-muted-foreground">
              Chưa cấp số chính thức, chưa có chữ ký hoặc dấu xác nhận.
            </p>
          </div>
        ) : (
          <EmptyState title="Chọn bản ghi để xem trước" />
        )}
      </section>
    </div>
  );
}
