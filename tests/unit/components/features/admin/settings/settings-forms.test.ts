import { describe, expect, it } from 'vitest';
import { applyScores, parseScore, readScores } from '@/components/features/admin/settings/exam-scores';
import { buildFees, COMBOS, feeCells, otherFees, readFees } from '@/components/features/admin/settings/fee-table';
import { buildLimits, thresholdText } from '@/components/features/admin/settings/spending-threshold';
import { slipItems, slipOptions } from '@/components/features/admin/finance/submissions/submission-display';

type Parts = Record<string, { code: string; max_score?: number; pass_score?: number }[]>;
const ok = <T,>(r: { value: T } | { error: string }): T => {
  if ('error' in r) throw new Error(r.error);
  return r.value;
};

describe('Điểm tối đa / điểm đạt', () => {
  it('đọc đúng dạng 30/27, chặn sai dạng và điểm đạt vượt tối đa', () => {
    expect(parseScore('30/27')).toEqual({ max_score: 30, pass_score: 27 });
    expect(parseScore('')).toEqual({});
    expect(parseScore('30')).toBeNull();
    expect(parseScore('27/30')).toBeNull();
    expect(applyScores({}, ['B'], { 'LT:B': '30-27' })).toHaveProperty('error');
  });

  it('điểm từ 01/3/2027 ghi vào mốc ngày, kèm điểm sa hình và đường trường, không đổi điểm hiện hành', () => {
    const value = ok(applyScores({}, ['B', 'A1'], { 'LT:B': '30/27', 'LT27:B': '50/45', SH: '100/80', DT: '100/80', CC: '10/5' }));
    const parts = value.parts as Parts;
    expect(parts['OFFICIAL_EXAM:B'].map((p) => `${p.code} ${p.max_score}/${p.pass_score}`)).toEqual(['LT 30/27', 'SH 100/80', 'DT 100/80']);
    expect(parts['GRADUATION:B'].map((p) => p.code)).toEqual(['LT', 'MP', 'SH', 'CC', 'DT']);
    const next = (value.parts_by_date as Record<string, Parts>)['2027-03-01'];
    expect(next['OFFICIAL_EXAM:B'].map((p) => `${p.code} ${p.max_score}/${p.pass_score}`)).toEqual(['LT 50/45', 'SH 100/80', 'DT 100/80']);
    // Xe máy không bị gán sa hình, đường trường của ô tô.
    expect(Object.keys(parts).filter((k) => k.endsWith(':A1') || !k.includes(':'))).toEqual([]);
    expect(readScores(value, ['B'])).toMatchObject({ 'LT:B': '30/27', 'LT27:B': '50/45', SH: '100/80', CC: '10/5', MP: '' });
    // Xoá ô 2027 thì bỏ mốc, quay về điểm hiện hành.
    expect(ok(applyScores(value, ['B'], { 'LT27:B': '' }))).not.toHaveProperty('parts_by_date');
  });

  it('giữ nguyên phần thi, mã phí và nhóm không hiện trên form', () => {
    const config = {
      passing_scores: { LT: 27 },
      fee_codes: { yard: 'SAN' },
      parts: {
        OFFICIAL_EXAM: [{ code: 'LT', label: 'Lý thuyết', fee_code: 'L' }, { code: 'X', label: 'Riêng', fee_code: 'X', max_score: 9 }],
        'OFFICIAL_EXAM:A1': [{ code: 'LT', label: 'Lý thuyết', fee_code: 'L' }, { code: 'TH', label: 'Thực hành', fee_code: 'H' }],
      },
    };
    expect(ok(applyScores(config, ['B'], {}))).toEqual(config);
    const value = ok(applyScores(config, ['B', 'A1'], { 'LT:B': '30/27', SH: '100/80' }));
    const parts = value.parts as Parts;
    expect(parts['OFFICIAL_EXAM:B'].find((p) => p.code === 'X')?.max_score).toBe(9);
    expect(parts['OFFICIAL_EXAM:A1']).toEqual(config.parts['OFFICIAL_EXAM:A1']);
    expect(value).toMatchObject({ passing_scores: { LT: 27 }, fee_codes: { yard: 'SAN' } });
  });
});

describe('Biểu phí', () => {
  it('đủ 4 phí chính, 21 ô tổ hợp và 6 khoản mỗi hạng', () => {
    const cells = feeCells({}, {}, ['B', 'C1']);
    expect(cells).toHaveLength(4 + 21 + 12);
    expect(new Set(cells.map((c) => c.code)).size).toBe(cells.length);
    expect(cells.filter((c) => c.key.startsWith('RETAKE:')).map((c) => c.code)).toEqual(COMBOS.map((c) => `EXAM_RETAKE_${c}`));
  });

  it('chỉ ghi ô có số, giữ mã lạ, xoá ô thì bỏ mã', () => {
    const schedule = { SUBMISSION_FEE: { name: 'Phí nộp hồ sơ', amount: 150000, ghi_chu: 'x' }, GRADUATION_FEE: { name: 'Lệ phí TN', amount: 5 } };
    const cells = feeCells(schedule, {}, ['B']);
    const others = otherFees(schedule, cells);
    const value = ok(buildFees(schedule, cells, { FIRST: '645000', GRADUATION: '', 'RETAKE:L+D': '600000', 'THUE:B': '300000', TRANSFER: ' ' }, others));
    expect(value).toEqual({
      SUBMISSION_FEE: schedule.SUBMISSION_FEE,
      EXAM_FEE: { name: 'Lệ phí sát hạch lần đầu', amount: 645000 },
      'EXAM_RETAKE_L+D': { name: 'Phí thi lại L+Đ', amount: 600000 },
      PHIEU_THUE_B: { name: 'Tạm ứng thuế TNDN (giữ hộ) – hạng B', amount: 300000 },
    });
    expect(buildFees(schedule, cells, { FIRST: '-1' }, others)).toHaveProperty('error');
    expect(readFees(value, feeCells(value, {}, ['B'])).FIRST).toBe('645000');
  });

  it('mã đã trỏ riêng hoặc mã cũ đang có hiệu lực thì sửa đúng mã đó', () => {
    const schedule = { EXAM_L: { name: 'a', amount: 1 }, 'EXAM_L+H+D': { name: 'b', amount: 2 }, SAN: { name: 'c', amount: 3 } };
    const code = Object.fromEntries(feeCells(schedule, { yard: 'SAN' }, []).map((c) => [c.key, c.code]));
    expect(code).toMatchObject({ 'RETAKE:L': 'EXAM_L', FIRST: 'EXAM_L+H+D', 'RETAKE:L+H+D': 'EXAM_RETAKE_L+H+D', YARD: 'SAN' });
  });

  it('phiếu nộp điền sẵn khoản của đúng hạng', () => {
    const catalog = ['PHIEU_HOCPHI_B', 'PHIEU_HOCPHI_C1', 'EXAM_RETAKE_L', 'SUBMISSION_FEE'].map((code) => ({ code }));
    expect(slipItems(catalog, 'B')).toEqual([{ fee_code: 'PHIEU_HOCPHI_B', quantity: 0 }]);
    expect(slipOptions(catalog, 'B').map((f) => f.code)).toEqual(['PHIEU_HOCPHI_B', 'SUBMISSION_FEE']);
  });
});

describe('Hạn mức duyệt chi', () => {
  it('khoản đúng ngưỡng phải trình: lưu ngưỡng trừ 1 đồng, đọc lại ra đúng số đã nhập', () => {
    const value = ok(buildLimits({}, { director: '20000000', top: '100000000' }, {}, 'PRINCIPAL'));
    expect(value).toEqual({ ACCOUNTANT: 19_999_999, DIRECTOR: 99_999_999 });
    expect(thresholdText(value, 'DIRECTOR')).toBe('100000000');
  });

  it('không sửa thì không đổi số đang lưu; ngưỡng ngược hoặc trống hết thì báo lỗi', () => {
    const limits = { DIRECTOR: 20_000_000, PRINCIPAL: 100_000_000, OWNER: 5 };
    const text = { director: '', top: thresholdText(limits, 'DIRECTOR') };
    expect(ok(buildLimits(limits, text, { PRINCIPAL: '100000000' }, 'PRINCIPAL'))).toEqual(limits);
    expect(buildLimits({}, { director: '200', top: '100' }, {}, 'OWNER')).toHaveProperty('error');
    expect(buildLimits({}, { director: '', top: '' }, {}, 'OWNER')).toHaveProperty('error');
  });
});
