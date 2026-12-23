import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { EnrollmentExamHistory } from '@/components/features/admin/enrollments/EnrollmentExamHistory';

const mock = vi.hoisted(() => ({
  rows: [] as Array<Record<string, unknown>>,
}));

vi.mock('@/api/endpoints/examination/examination', () => ({
  useExamHistory: () => ({ isPending: false, isError: false, data: { data: mock.rows } }),
  useListExamSessions: () => ({ data: { data: [] } }),
}));

describe('EnrollmentExamHistory', () => {
  it('hiện kết quả chung và từng phần bằng tiếng Việt, không in PASS/FAIL', () => {
    mock.rows = [
      {
        id: 'row-1',
        session_type: 'OFFICIAL_EXAM',
        result_status: 'FAIL',
        exam_parts: 'LT,SH',
        scores: {
          LT: { score: 28, result: 'FAIL' },
          SH: { score: 0, result: 'ABSENT' },
        },
        fee_amount: 200000,
        fee_paid: 0,
      },
    ];
    const html = renderToStaticMarkup(<EnrollmentExamHistory enrollmentId="e1" />);
    expect(html).toContain('Không đạt');
    expect(html).toContain('Vắng');
    expect(html).not.toContain('>FAIL<');
    expect(html).not.toContain('>ABSENT<');
  });
});
