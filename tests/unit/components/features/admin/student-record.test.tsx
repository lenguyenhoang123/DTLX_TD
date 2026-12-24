import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ContactInfo } from '@/components/features/admin/enrollments/ContactInfo';
import { firstTheoryPass, remainingText } from '@/components/features/admin/enrollments/exam-outlook';
import { ratio } from '@/components/features/admin/enrollments/use-enrollment-list-details';
import { domainPercent } from '@/components/features/admin/ProgressDomains';
import { completionFormHtml, examRequestFormHtml, studentProfileFormHtml } from '@/lib/student-forms';

const outlook = (parts_remaining: string[]) => ({ parts_remaining, retained_until: {}, retained_expired: [] });

describe('hồ sơ học viên', () => {
  it('còn phải thi lấy theo máy chủ, gồm cả phần chưa thi', () => {
    expect(remainingText([
      { session_type: 'OFFICIAL_EXAM', result_status: 'FAIL', scores: { LT: { result: 'PASS' }, SH: { result: 'FAIL' } }, outlook: outlook(['DT', 'SH']) },
      { session_type: 'OFFICIAL_EXAM', result_status: 'ABSENT' },
    ])).toBe('Đường trường, Sa hình');
    expect(remainingText([{ session_type: 'OFFICIAL_EXAM', result_status: 'PASS', outlook: outlook([]) }])).toBe('Đã đạt');
    expect(remainingText([{ session_type: 'GRADUATION', result_status: 'PASS' }])).toBe('—');
  });

  it('ngày đạt lý thuyết đầu tiên là kỳ sát hạch sớm nhất, không tính tốt nghiệp', () => {
    const pass = { LT: { result: 'PASS' as const } };
    expect(firstTheoryPass([
      { session_type: 'OFFICIAL_EXAM', exam_date: '2026-09-01', scores: pass },
      { session_type: 'OFFICIAL_EXAM', exam_date: '2026-06-01', scores: pass },
      { session_type: 'GRADUATION', exam_date: '2026-05-01', scores: pass },
    ])).toBe('2026-06-01');
  });

  it('đầu mối có số bấm gọi và Zalo; số bị che thì không tạo liên kết', () => {
    const shown = renderToStaticMarkup(<ContactInfo contact={{ full_name: 'GV Mẫu', phone: '0900 000 000', has_zalo: true }} />);
    expect(shown).toContain('tel:0900000000');
    expect(shown).toContain('https://zalo.me/0900000000');
    const masked = renderToStaticMarkup(<ContactInfo contact={{ full_name: 'GV Mẫu', phone: '090****000', has_zalo: true }} />);
    expect(masked).not.toContain('href');
  });

  it('tỷ số và thanh tiến độ', () => {
    expect(ratio(undefined, undefined)).toBe('—');
    expect(ratio(undefined, 90, ' giờ')).toBe('0 / 90 giờ');
    expect(domainPercent({ actual_km: 900, required_km: 810 })).toBe(100);
    expect(domainPercent({ actual_hours: 45, required_hours: 90 })).toBe(50);
    expect(domainPercent({ actual_hours: 4 })).toBeNull();
  });

  it('ba mẫu mới che căn cước và không chèn được HTML', () => {
    for (const html of [studentProfileFormHtml, examRequestFormHtml, completionFormHtml]) {
      const out = html({ full_name: 'A <img>', cccd_number: '012345678901', course_start_date: '2026-12-01' });
      expect(out).not.toContain('012345678901');
      expect(out).not.toContain('<IMG>');
      expect(out).toContain('&lt;IMG&gt;');
    }
  });
});
