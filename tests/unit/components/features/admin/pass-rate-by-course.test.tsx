import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { PassRateByCourse } from '@/components/features/admin/reports/candidates/PassRateByCourse';
import type {
  Summary200DataPassByCourseItem,
  Summary200DataPassTotal,
} from '@/api/models';

const course: Summary200DataPassByCourseItem = {
  course_id: '11111111-1111-1111-1111-111111111111',
  code: 'K-B2-01',
  name: 'Khoá B2 tháng 12',
  license_class: 'B2',
  students: 6,
  graduated: 5,
  sat: 4,
  passed: 3,
  first_try_passed: 1,
  theory: { passed: 5, total: 7 },
  yard: { passed: 2, total: 2 },
  road: { passed: 0, total: 0 },
};

const total: Summary200DataPassTotal = {
  students: 10,
  graduated: 8,
  sat: 0,
  passed: 0,
  first_try_passed: 0,
  theory: { passed: 1, total: 3 },
  yard: { passed: 0, total: 0 },
  road: { passed: 0, total: 0 },
};

describe('Tỷ lệ đỗ theo khoá (YC-36/YR-37)', () => {
  it('hiện đủ cột của mẫu, dòng Toàn trung tâm và câu giải thích', () => {
    const html = renderToStaticMarkup(
      <PassRateByCourse rows={[course]} total={total} />,
    );
    for (const header of [
      'Khoá', 'Hạng', 'Học viên', 'Đạt tốt nghiệp', 'Đã dự sát hạch',
      'Tỷ lệ đỗ', 'Đỗ ngay lần đầu', 'Lý thuyết', 'Sa hình', 'Đường trường',
    ]) {
      expect(html).toContain(header);
    }
    expect(html).toContain('K-B2-01');
    expect(html).toContain('Khoá B2 tháng 12');
    expect(html).toContain('Toàn trung tâm');
    expect(html).toContain(
      'Tỷ lệ đỗ = học viên đạt đủ các phần / học viên đã dự sát hạch (không tính lượt vắng).',
    );
  });

  it('tính % từ số đếm; mẫu số 0 hiện —', () => {
    const html = renderToStaticMarkup(
      <PassRateByCourse rows={[course]} total={total} />,
    );
    // đỗ 3/4 = 75%; tốt nghiệp 5/6 = 83,3%; lý thuyết 5/7 = 71,4%.
    expect(html).toContain('75%');
    expect(html).toContain('83,3%');
    expect(html).toContain('71,4%');
    expect(html).toContain('100%');
    // đường trường 0/0 và dòng tổng (0 đã dự) → "—".
    expect(html.match(/<span class="text-muted-foreground">—<\/span>/g)?.length).toBeGreaterThan(1);
  });

  it('không có dữ liệu thì báo trống, dòng tổng vẫn hiện khi có', () => {
    expect(renderToStaticMarkup(<PassRateByCourse />)).toContain('Chưa có dữ liệu');
    const html = renderToStaticMarkup(<PassRateByCourse rows={[]} total={total} />);
    expect(html).toContain('Toàn trung tâm');
  });
});
