import { describe, expect, it } from 'vitest';
import { filterCandidates, groupFees } from '@/components/features/admin/examination/exam-meta';
import { missingText, outcomeText, partScore, percent, ratio } from '@/components/features/admin/reports/candidates/report-rows';
import { YARD_SLOTS, teacherState, yardTime } from '@/components/features/admin/scheduling/yard-bookings/yard-meta';
import { translateBackendMessage } from '@/utils/error';

describe('kỳ sát hạch', () => {
  it('gom công nợ theo giáo viên và nhà đầu tư, chưa gán giáo viên đứng cuối', () => {
    const groups = groupFees([
      { debt: 5, investor_name: 'B' },
      { instructor_id: '1', instructor_name: 'Thầy Sơn', investor_id: 'a', investor_name: 'A', debt: 10 },
      { instructor_id: '1', instructor_name: 'Thầy Sơn', investor_id: 'a', investor_name: 'A', debt: 20 },
    ]);
    expect(groups.map((g) => [g.label, g.debt, g.rows.length])).toEqual([
      ['Thầy Sơn · A', 30, 2],
      ['Chưa gán giáo viên · B', 5, 1],
    ]);
  });

  it('lọc thí sinh theo tên không phân biệt hoa thường, SBD, người phụ trách và nợ phí', () => {
    const rows = [
      { full_name: 'Đỗ An', sbd: '014', instructor_name: 'Thầy Sơn', fee_amount: 10, fee_paid: 10 },
      { full_name: 'Lê Bình', sbd: '015', investor_name: 'Đối tác A', fee_amount: 10, fee_paid: 0 },
    ];
    const none = { text: '', owner: '', debtOnly: false };
    expect(filterCandidates(rows, { ...none, text: 'đỗ' })).toHaveLength(1);
    expect(filterCandidates(rows, { ...none, text: '015' })[0].full_name).toBe('Lê Bình');
    expect(filterCandidates(rows, { ...none, owner: 'Đối tác A' })).toHaveLength(1);
    expect(filterCandidates(rows, { ...none, debtOnly: true })[0].sbd).toBe('015');
  });

  it('lý do không chuyển được hiện tiếng Việt', () => {
    expect(translateBackendMessage('No parts require retake')).toBe('Học viên không có phần thi nào cần đăng ký thi lại.');
  });
});

describe('tập sân', () => {
  it('trạng thái giáo viên nộp: khai báo chưa xác nhận không tính là đã nộp', () => {
    expect(teacherState({ expected: 100, remitted: 0, pending: 100 }).label).toBe('Chờ xác nhận tiền');
    expect(teacherState({ expected: 100, remitted: 40, pending: 0 }).label).toBe('Nộp một phần');
    expect(teacherState({ expected: 100, remitted: 100, pending: 0 })).toEqual({ label: 'Đã nộp', tone: 'good' });
  });

  it('giờ theo múi giờ Việt Nam, sáu ca đúng mẫu', () => {
    expect(yardTime({ start_at: '2027-03-10T07:30:00Z', end_at: '2027-03-10T09:30:00Z' })).toBe('14:30–16:30');
    expect(YARD_SLOTS.map((s) => `${s.start}–${s.end}`)).toEqual([
      '07:00–08:00', '08:00–09:00', '09:00–10:00', '13:30–14:30', '14:30–15:30', '15:30–16:30',
    ]);
  });
});

describe('báo cáo thí sinh', () => {
  const base = { candidate_id: 'c', student_id: 's', session_id: 'x', session_code: 'K', session_type: 'OFFICIAL_EXAM', exam_parts: ['LT', 'SH', 'DT'] };
  it('ô điểm phân biệt đạt, trượt, bảo lưu, không thi tiếp, vắng, chưa thi', () => {
    const row = { ...base, result_status: 'FAIL', scores: { SH: { score: 60, result: 'FAIL' } }, retained: ['LT'], exam_parts: ['SH', 'DT'] };
    expect(partScore(row, 'SH')).toEqual({ text: '60 · Không đạt', tone: 'bad' });
    expect(partScore(row, 'LT').text).toBe('Bảo lưu');
    expect(partScore(row, 'DT').text).toBe('Không thi tiếp');
    expect(partScore({ ...base, result_status: 'ABSENT' }, 'LT').text).toBe('Vắng');
    expect(partScore(base, 'LT').text).toBe('Chưa thi');
  });

  it('kết quả, định mức còn thiếu và tỷ lệ', () => {
    expect(outcomeText({ outcome: 'RETAKE', parts_remaining: ['SH', 'DT'] })).toBe('Thi lại: Sa hình, Đường trường');
    expect(missingText([{ domain: 'theory', hours: 30 }, { domain: 'dat_km', km: 710 }])).toEqual(['Lý thuyết thiếu 30 giờ', 'Đường trường thiếu 710 km']);
    expect(ratio(undefined, 90)).toBe('—');
    expect(ratio(0, 90)).toBe('0 / 90');
    expect(percent(1, 0)).toBe('—');
  });
});
