import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/components/features/training/use-training', () => ({
  useTrainingSnapshot: () => ({
    settings: {},
    audit: [],
    allocations: {},
    records: {
      courses: [
        { id: 'c1', values: { code: 'K-B01', name: 'Khoá B 01', hang: 'B', start: '2026-01-05', status: 'Đang học' } },
        { id: 'c2', values: { code: 'K-B02', name: 'Khoá B 02', hang: 'B', start: '2026-02-10', status: 'Đã kết thúc' } },
      ],
      students: [
        { id: 's1', values: { name: 'Học viên 1', code: 'HV-01', course: 'c1', stage: 'Tiếp nhận hồ sơ' } },
        { id: 's2', values: { name: 'Học viên 2', code: 'HV-02', course: 'c1', stage: 'Xét tốt nghiệp' } },
      ],
      report1: [
        { id: 'r1', values: { course: 'c1', status: 'Đã gửi Sở', sentDate: '2026-02-01' } },
      ],
    },
  }),
}));

vi.mock('@/components/shared/Drawer', () => ({
  Drawer: ({ open, children }: { open: boolean; children: React.ReactNode }) =>
    open ? <div>{children}</div> : null,
}));

import { CourseWorkflowView } from '@/components/features/admin/CustomerWorkflowPage';
import { DemoCourseWorkflow } from '@/components/features/training/DemoCourseWorkflow';
import { workflowOverview } from '@/lib/customer-workflow-overview';

const numbersOfRow = (html: string, courseName: string) => {
  const start = html.indexOf(courseName);
  const rowHtml = html.slice(start, html.indexOf('</tr>', start));
  return [...rowHtml.matchAll(/<td class="cw-num">(.*?)<\/td>/g)].map(
    ([, inner]) => inner.replace(/<[^>]+>/g, '') || '·',
  );
};

describe('Quy trình khoá học ở bản xem thử (GD-12 / YC-33)', () => {
  it('bảng theo khoá: khai giảng, Báo cáo 1, số học viên từng bước từ bộ dữ liệu xem thử', () => {
    const html = renderToStaticMarkup(<DemoCourseWorkflow canOpenStudents={false} />);
    expect(html).toContain('Quy trình khoá học');
    expect(html).toContain('Theo khoá');
    // Chỉ khoá đang hoạt động; khoá đã kết thúc không hiện.
    expect(html).toContain('Khoá B 01');
    expect(html).not.toContain('Khoá B 02');
    expect(html).toContain('05/01/2026');
    expect(html).toContain('Đã gửi 01/02/2026');
    expect(numbersOfRow(html, 'Khoá B 01')).toEqual(['1', '·', '·', '·', '1', '·', '·', '·', '·']);
  });

  it('bảng người phụ trách và việc chính của từng bước', () => {
    const html = renderToStaticMarkup(<DemoCourseWorkflow canOpenStudents={false} />);
    expect(html).toContain('Việc của từng bước');
    expect(html).toContain('Người phụ trách');
    expect(html).toContain('Việc chính');
    expect(html.match(/<tr><td><b>\d+\. /g)).toHaveLength(9);
  });

  it('bấm số để mở danh sách khi có quyền xem học viên', () => {
    const html = renderToStaticMarkup(<DemoCourseWorkflow canOpenStudents />);
    expect(html).toContain('aria-label="Xem học viên bước 1: Tiếp nhận hồ sơ"');
    expect(html).toContain('aria-label="Xem học viên bước 1 của khoá Khoá B 01"');
    expect(html).toContain('Bấm vào số để xem danh sách.');
    const noAccess = renderToStaticMarkup(<DemoCourseWorkflow canOpenStudents={false} />);
    expect(noAccess).not.toContain('Xem học viên bước 1 của khoá Khoá B 01');
    expect(noAccess).not.toContain('Bấm vào số để xem danh sách.');
  });

  it('bản thật mở danh sách học viên bằng đường dẫn mang bước và khoá', () => {
    const overview = workflowOverview(
      [{ id: 'c1', code: 'K-B01', name: 'Khoá B 01', license_class: 'B', start_date: '2026-01-05', status: 'OPEN' }],
      [{ course_id: 'c1', enrolled_total: 2, by_workflow_step: { '1': 1, '5': 1 } }],
    );
    const html = renderToStaticMarkup(
      <StaticRouter location="/quy-trinh">
        <CourseWorkflowView
          overview={overview}
          studentPath={(step, courseId) =>
            `/students?tab=enrollments&workflow_step=${step}${courseId ? `&course_id=${courseId}` : ''}`}
        />
      </StaticRouter>,
    );
    expect(html).toContain('href="/students?tab=enrollments&amp;workflow_step=1&amp;course_id=c1"');
    expect(html).toContain('href="/students?tab=enrollments&amp;workflow_step=5&amp;course_id=c1"');
    expect(html).toContain('href="/students?tab=enrollments&amp;workflow_step=1"');
  });
});
