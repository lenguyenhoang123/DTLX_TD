import { describe, it, expect } from 'vitest';
import {
  parseParts,
  partLabel,
  orderParts,
  ruleSnapshotView,
  sessionTabs,
  candidateColumns,
  partLockReason,
  candidateWarnings,
  resultOverview,
} from './exam-meta';

// V5.6-A2 — ResultDialog/SessionDetail render động theo exam_parts +
// rule_snapshot của candidate. Synthetic rule 5 phần (LT/MP/SH/CC/DT)
// phải hiển thị đủ 5 dòng, nhãn CC đã khai báo.
describe('exam-meta — 5-part graduation rule', () => {
  const snap = {
    rule_version_id: 'rv-1',
    rule_version_code: 'SYNTH-5P-B2',
    effective_from: '2026-12-26',
    legal_ref: 'Synthetic E2E',
    payload: {
      parts: [
        { code: 'LT', label: 'Lý thuyết', fee_code: 'L', max_score: 25, pass_score: 21 },
        { code: 'MP', label: 'Mô phỏng', fee_code: 'MP', max_score: 10, pass_score: 8 },
        { code: 'SH', label: 'Sa hình', fee_code: 'H', max_score: 100, pass_score: 80 },
        { code: 'CC', label: 'Chữ chi', fee_code: 'CC', max_score: 100, pass_score: 80 },
        { code: 'DT', label: 'Đường trường', fee_code: 'D', max_score: 100, pass_score: 80 },
      ],
      retention: { deferment_months: 24 },
    },
  };

  it('parseParts giữ nguyên thứ tự 5 phần', () => {
    expect(parseParts('LT,MP,SH,CC,DT')).toEqual(['LT', 'MP', 'SH', 'CC', 'DT']);
  });

  it('partLabel có nhãn CC', () => {
    expect(partLabel('CC')).toBe('Chữ chi');
    for (const p of parseParts('LT,MP,SH,CC,DT')) {
      expect(partLabel(p)).not.toBe('');
    }
  });

  it('ruleSnapshotView đọc đủ max/pass/retention của 5 phần', () => {
    const v = ruleSnapshotView(snap as never);
    expect(v).not.toBeNull();
    expect(v?.versionCode).toBe('SYNTH-5P-B2');
    expect(v?.legalRef).toBe('Synthetic E2E');
    expect(v?.retentionMonths).toBe(24);
    expect(Object.keys(v!.maxScore)).toHaveLength(5);
    expect(v?.passScore.CC).toBe(80);
    expect(v?.maxScore.CC).toBe(100);
    expect(v?.passScore.MP).toBe(8);
    // Catalog giữ đúng thứ tự khai báo trong quy tắc (không theo exam_parts).
    expect(v?.partOrder).toEqual(['LT', 'MP', 'SH', 'CC', 'DT']);
  });

  it('snapshot rỗng/không hợp lệ → null (fallback an toàn)', () => {
    expect(ruleSnapshotView(undefined)).toBeNull();
    const empty = ruleSnapshotView({} as never);
    expect(Object.keys(empty!.maxScore)).toHaveLength(0);
  });
});

// GD-13 / YC-38 — Kỳ sát hạch theo mẫu vSathach.
describe('GD-13 / YC-38 — kỳ sát hạch', () => {
  it('đúng 5 tab: Thí sinh · Công nợ · Kết quả · Danh sách thi lại · Lịch sử', () => {
    expect(sessionTabs(false).map((t) => t.label)).toEqual([
      'Thí sinh',
      'Công nợ',
      'Kết quả',
      'Danh sách thi lại',
      'Lịch sử',
    ]);
  });

  it('bảng thí sinh có cột Hạng, GV/NĐT, Cảnh báo và SBD đứng đầu', () => {
    const cols = candidateColumns(false);
    expect(cols[0]).toBe('SBD');
    expect(cols).toEqual(expect.arrayContaining(['Hạng', 'GV / nhà đầu tư', 'Cảnh báo']));
  });

  it('tiêu đề khớp thứ tự ô thân bảng ở cả hai loại kỳ', () => {
    // Thân bảng SessionDetail.tsx kỳ sát hạch: SBD · Học viên · Khoá ·
    // Hạng · Nội dung · GV/NĐT · Cảnh báo · Lệ phí · Định danh · Kết quả · Thao tác.
    expect(candidateColumns(false)).toEqual([
      'SBD',
      'Học viên',
      'Khoá',
      'Hạng',
      'Nội dung',
      'GV / nhà đầu tư',
      'Cảnh báo',
      'Lệ phí',
      'Định danh',
      'Kết quả',
      'Thao tác',
    ]);
    // Kỳ xét tốt nghiệp chèn ô Điều kiện sau Khoá:
    // Học viên · Khoá · Điều kiện · Hạng · Nội dung · GV/NĐT · ...
    expect(candidateColumns(true)).toEqual([
      'Học viên',
      'Khoá',
      'Điều kiện',
      'Hạng',
      'Nội dung',
      'GV / nhà đầu tư',
      'Cảnh báo',
      'Lệ phí',
      'Kết quả',
      'Thao tác',
    ]);
  });

  it('exam_parts lệch thứ tự vẫn khoá theo đúng thứ tự catalog của quy tắc', () => {
    const catalog = parseParts('LT,MP,SH,DT');
    const shuffled = parseParts('SH,LT,DT');
    expect(orderParts(shuffled, catalog)).toEqual(['LT', 'SH', 'DT']);
    // Thứ tự exam_parts cũ mở nhầm SH; thứ tự catalog khoá đúng.
    expect(partLockReason(shuffled, {}, {}, 'SH')).toBe('');
    const ordered = orderParts(shuffled, catalog);
    expect(partLockReason(ordered, {}, {}, 'SH')).toContain('Lý thuyết');
    expect(partLockReason(ordered, { LT: { result: 'PASS' } }, {}, 'SH')).toBe('');
    // Không có catalog → giữ nguyên thứ tự khai báo.
    expect(orderParts(shuffled)).toEqual(shuffled);
  });

  it('khoá ô kết quả khi phần trước chưa đạt (đúng thứ tự LT → SH → DT)', () => {
    const parts = ['LT', 'SH', 'DT'];
    expect(partLockReason(parts, {}, {}, 'LT')).toBe('');
    expect(partLockReason(parts, {}, {}, 'SH')).toContain('Lý thuyết');
    expect(partLockReason(parts, { LT: { result: 'PASS' } }, {}, 'SH')).toBe('');
    expect(
      partLockReason(parts, { LT: { result: 'PASS' }, SH: { result: 'PASS' } }, {}, 'DT'),
    ).toBe('');
    // Nhập sai thứ tự: có SH nhưng LT chưa đạt → SH vẫn bị khoá.
    expect(partLockReason(parts, { SH: { result: 'PASS' } }, {}, 'SH')).toContain('Lý thuyết');
    // Bảo lưu lý thuyết hợp lệ cũng mở khoá sa hình.
    expect(partLockReason(parts, {}, { LT: { result: 'PASS' } }, 'SH')).toBe('');
  });

  it('cảnh báo chỉ suy từ dữ liệu thật của thí sinh', () => {
    expect(
      candidateWarnings({ sbd: '', fee_amount: 100, fee_paid: 0 }, { official: true }).map(
        (w) => w.label,
      ),
    ).toEqual(['Thiếu SBD', 'Nợ phí']);
    expect(candidateWarnings({ sbd: 'A1', result_status: 'ABSENT' }).map((w) => w.key)).toEqual([
      'absent',
    ]);
    expect(candidateWarnings({ sbd: 'A1', fee_amount: 100, fee_paid: 100 })).toEqual([]);
  });

  it('tổng hợp kết quả: đếm theo phần thực sự dự thi', () => {
    const o = resultOverview([
      { exam_parts: 'LT,SH', scores: { LT: { result: 'PASS' } }, result_status: 'FAIL' },
      {
        exam_parts: 'LT,SH',
        scores: { LT: { result: 'PASS' }, SH: { result: 'PASS' } },
        result_status: 'PASS',
      },
    ]);
    expect(o.total).toBe(2);
    expect(o.entered).toBe(2);
    expect(o.rates).toEqual([
      { part: 'LT', taken: 2, passed: 2 },
      { part: 'SH', taken: 1, passed: 1 },
    ]);
    expect(o.passedAll).toBe(1);
  });
});
