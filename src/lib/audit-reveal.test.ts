import { describe, expect, it } from 'vitest';
import { queryClient } from './query-client';
import { rememberRevealed } from './audit-reveal';

describe('audit-reveal', () => {
  it('giữ giá trị đầy đủ trong state cục bộ, KHÔNG ghi vào query cache', () => {
    const before = queryClient.getQueryCache().getAll().length;
    const next = rememberRevealed({}, 'a1', {
      id: 'a1',
      changes: [{ field: 'cccd_number', old: '…6789', new: '079123456789' }],
    });
    expect(next.a1.changes?.[0].new).toBe('079123456789');
    expect(queryClient.getQueryCache().getAll().length).toBe(before);
    // Bản đồ cũ không bị sửa tại chỗ.
    const old = {};
    rememberRevealed(old, 'a2', { id: 'a2' });
    expect(old).toEqual({});
  });
});
