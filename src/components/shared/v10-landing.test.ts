import { describe, expect, it } from 'vitest';
import { admissionHeadline } from './v10-landing';

describe('admissionHeadline', () => {
  it('removes class prefixes and lists unique upgrade destinations', () => {
    expect(admissionHeadline([
      { label: 'Hạng A1' },
      { label: 'A' },
      { label: 'B.01 tự động' },
      { label: 'C1' },
      { label: 'C' },
      { label: 'Nâng hạng D', upgrade: true },
      { label: 'D', upgrade: true },
    ])).toBe('Học lái xe hạng A1, A, B.01 tự động, C1, C · nâng hạng D');
  });

  it('summarizes more than four upgrade destinations', () => {
    expect(admissionHeadline([
      { label: 'A', upgrade: true },
      { label: 'B', upgrade: true },
      { label: 'C', upgrade: true },
      { label: 'D', upgrade: true },
      { label: 'E', upgrade: true },
    ])).toBe('Nhận nâng hạng');
  });
});
