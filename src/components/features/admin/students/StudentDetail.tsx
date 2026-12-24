import { StudentRecord } from './StudentRecord';

export function StudentDetail({ studentId }: { studentId: string }) {
  return <StudentRecord studentId={studentId} />;
}
