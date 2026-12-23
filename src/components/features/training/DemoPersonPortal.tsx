import { EmptyState } from '@/components/shared/Feedback';
import { HTML_PAGES } from '@/configs/html-fidelity';
import { demoPersonPage } from '../role-preview/role-picker-model';
import type { Records } from './domain';
import type { DemoPerson, DemoPersonRole } from './preview-store';

type Section = { title: string; rows: { id: string; text: string }[] };

export function demoPortalSections(role: DemoPersonRole, id: string, records: Records): Section[] {
  const studentRows = (students: Records['students']) => students.map(({ id, values }) => ({
    id,
    text: [values.name, values.stage].filter(Boolean).join(' · '),
  }));
  if (role === 'INVESTOR') {
    const vehicles = records.vehicles.filter(({ values }) => values.investor === id);
    const vehicleIds = new Set(vehicles.map((vehicle) => vehicle.id));
    return [
      { title: 'Xe tập lái', rows: vehicles.map(({ id, values }) => ({ id, text: values.plate })) },
      { title: 'Giáo viên', rows: records.teachers
        .filter(({ values }) => vehicleIds.has(values.vehicle))
        .map(({ id, values }) => ({ id, text: values.name })) },
      { title: 'Học viên', rows: studentRows(records.students.filter(({ values }) => values.investor === id)) },
      { title: 'Phiếu nộp hồ sơ', rows: records.submissions
        .filter(({ values }) => values.investor === id)
        .map(({ id, values }) => ({ id, text: [values.code, values.date, values.amount && `${values.amount} đ`].filter(Boolean).join(' · ') })) },
    ];
  }
  if (role === 'TEACHER') {
    return [
      { title: 'Học viên được phân công', rows: studentRows(records.students.filter(({ values }) => values.teacher === id)) },
      { title: 'Giờ tập sân sát hạch', rows: records.yardBookings
        .filter(({ values }) => values.teacher === id)
        .map(({ id, values }) => ({ id, text: [values.date, values.time, records.students.find((student) => student.id === values.student)?.values.name].filter(Boolean).join(' · ') })) },
    ];
  }
  const student = records.students.find((row) => row.id === id);
  return [
    { title: 'Tiến độ đào tạo', rows: student ? studentRows([student]) : [] },
    { title: 'Lịch sát hạch và lệ phí', rows: records.candidates
      .filter(({ values }) => values.student === id)
      .map(({ id, values }) => {
        const exam = records.exams.find((row) => row.id === values.exam);
        return { id, text: [exam?.values.name, exam?.values.date, values.feeStatus].filter(Boolean).join(' · ') };
      }) },
  ];
}

export function DemoPersonPortal({ person, records }: { person: DemoPerson; records: Records }) {
  return (
    <section className="space-y-4">
      <header>
        <h2 className="text-xl font-bold">{HTML_PAGES[demoPersonPage(person.role)].label}</h2>
        <p>{person.name}</p>
      </header>
      <div className="grid gap-3 md:grid-cols-2">
        {demoPortalSections(person.role, person.id, records).map(({ title, rows }) => (
          <section key={title} className="min-w-0 break-words rounded-lg border bg-card p-4">
            <h3 className="font-semibold">{title}</h3>
            {rows.length ? (
              <ul className="mt-2 space-y-1">
                {rows.map(({ id, text }) => <li key={id}>{text}</li>)}
              </ul>
            ) : <EmptyState title="Chưa có dữ liệu" />}
          </section>
        ))}
      </div>
    </section>
  );
}
