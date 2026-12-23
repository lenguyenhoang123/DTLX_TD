import { describe, expect, it } from 'vitest';
import { ifMatchHeader } from './if-match';

describe('if-match', () => {
  it('tạo header từ (bảng, id, version)', () => {
    expect(ifMatchHeader('students', 'abc-123', 7)).toEqual({
      'If-Match': '"students:abc-123:7"',
    });
  });

  it('không có version thì không gửi header', () => {
    expect(ifMatchHeader('students', 'abc-123', undefined)).toBeUndefined();
    expect(ifMatchHeader('students', 'abc-123', null)).toBeUndefined();
    expect(ifMatchHeader('students', 'abc-123', Number.NaN)).toBeUndefined();
  });

  it('không có id cũng không gửi header', () => {
    expect(ifMatchHeader('students', undefined, 3)).toBeUndefined();
    expect(ifMatchHeader('students', '', 3)).toBeUndefined();
  });
});
