import { useState } from 'react';
import { CourseWorkflowView } from '@/components/features/admin/CustomerWorkflowPage';
import { Drawer } from '@/components/shared/Drawer';
import { WORKFLOW_STEP_LABELS } from '@/lib/workflow-steps';
import { useTrainingSnapshot } from './use-training';

export function DemoCourseWorkflow({ canOpenStudents }: { canOpenStudents: boolean }) {
  const { records } = useTrainingSnapshot();
  const [selected, setSelected] = useState<{ step: number; courseId?: string } | null>(null);
  const counts = new Map<string, number[]>();
  const totals = WORKFLOW_STEP_LABELS.map(() => 0);
  for (const student of records.students) {
    const step = WORKFLOW_STEP_LABELS.findIndex((label) => label === student.values.stage);
    if (step < 0) continue;
    totals[step]++;
    const courseId = String(student.values.course ?? '');
    const values = counts.get(courseId) ?? WORKFLOW_STEP_LABELS.map(() => 0);
    values[step]++;
    counts.set(courseId, values);
  }
  const reports = new Map(records.report1
    .filter((record) => record.values.status === 'Đã gửi Sở')
    .map((record) => [record.values.course, record]));
  const rows = records.courses.filter(({ values }) => values.status !== 'Đã kết thúc').map(({ id, values }) => {
    const report = reports.get(id);
    return {
      course: {
        id,
        name: String(values.name || values.code || id),
        license_class: String(values.hang || '—'),
        start_date: String(values.start || ''),
        report1_status: report ? 'FILED' as const : undefined,
        report1_submitted_at: report?.values.sentDate ? String(report.values.sentDate) : undefined,
      },
      values: counts.get(id) ?? WORKFLOW_STEP_LABELS.map(() => 0),
    };
  });
  const students = selected ? records.students.filter(({ values }) =>
    values.stage === WORKFLOW_STEP_LABELS[selected.step - 1] &&
    (!selected.courseId || values.course === selected.courseId),
  ) : [];

  return <>
    <CourseWorkflowView overview={{ totals, rows }}
      onOpenStudents={canOpenStudents ? (step, courseId) => setSelected({ step, courseId }) : undefined} />
    {canOpenStudents && <Drawer open={!!selected}
      onOpenChange={(open) => { if (!open) setSelected(null); }}
      title={selected ? `Học viên bước ${selected.step} · ${WORKFLOW_STEP_LABELS[selected.step - 1]}` : 'Học viên'}>
      {students.length ? <ul className="divide-y">
        {students.map((student) => <li key={student.id} className="py-2">
          <strong>{student.values.name}</strong> · {student.values.code}
        </li>)}
      </ul> : <p>Chưa có học viên ở bước này.</p>}
    </Drawer>}
  </>;
}
