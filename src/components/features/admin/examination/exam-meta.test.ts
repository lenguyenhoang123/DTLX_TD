import { describe, it, expect } from 'vitest';
import { parseParts, partLabel, ruleSnapshotView } from './exam-meta';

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
  });

  it('snapshot rỗng/không hợp lệ → null (fallback an toàn)', () => {
    expect(ruleSnapshotView(undefined)).toBeNull();
    const empty = ruleSnapshotView({} as never);
    expect(Object.keys(empty!.maxScore)).toHaveLength(0);
  });
});
