import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { QuotaRow } from '@/api/models';
import { ScopedSubmissionButton } from '@/components/features/admin/PortalScopedLists';
import { investorSubmissionAvailability } from '@/components/features/admin/portal-scope';

const auth = vi.hoisted(() => ({ permissions: new Set(['finance:write']) }));
vi.mock('@/stores/auth', () => ({ useAuthStore: (select: (state: typeof auth) => unknown) => select(auth) }));

const quota = {
  investor_id: 'investor',
  course_id: 'course',
  allocated_slots: 2,
  submitted_slots: 2,
  filed_count: 0,
};

function render(rows: QuotaRow[], state: 'loading' | 'error' | 'ready' = 'ready') {
  return renderToStaticMarkup(
    <ScopedSubmissionButton
      availability={investorSubmissionAvailability(rows, 'investor', state)}
      label="Nộp hồ sơ học viên"
    />,
  );
}

describe('Nút nộp hồ sơ học viên', () => {
  it('chỉ đưa các khóa còn suất được phân bổ cho đúng nhà đầu tư vào danh sách', () => {
    const availability = investorSubmissionAvailability([
      quota,
      { ...quota, course_id: 'other-course' },
      { ...quota, investor_id: 'other-investor', course_id: 'foreign-course' },
    ], 'investor', 'ready');
    expect(availability.courses).toEqual([
      { id: 'course', label: 'course' },
      { id: 'other-course', label: 'other-course' },
    ]);
  });

  it('bật khi đã ghi danh đủ người nhưng chưa lập phiếu', () => {
    const html = render([quota]);
    expect(html).toContain('Nộp hồ sơ học viên');
    expect(html).not.toMatch(/<button[^>]*\sdisabled=""/);
  });

  it.each([
    [[{ ...quota, filed_count: 2 }], 'ready', 'Đã hết số hồ sơ được nộp.'],
    [[], 'ready', 'Chưa được phân bổ số hồ sơ được nộp.'],
    [[], 'loading', 'Đang kiểm tra số hồ sơ được nộp.'],
    [[], 'error', 'Không tải được số hồ sơ được nộp.'],
  ] as const)('tắt nút và hiển thị lý do %j %s', (rows, state, reason) => {
    const html = render([...rows], state);
    expect(html).toMatch(/<button[^>]*\sdisabled=""/);
    const describedBy = html.match(/aria-describedby="([^"]+)"/)?.[1];
    expect(describedBy).toBeTruthy();
    expect(html).toContain(`id="${describedBy}"`);
    expect(html).toContain(reason);
  });
});
