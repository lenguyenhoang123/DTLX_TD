import { describe, expect, it } from 'vitest';
import { ApiError } from '@/lib/api-error';
import { ChangeReasonCancelledError } from '@/lib/change-reason';
import { getErrorMessage } from './error';

describe('getErrorMessage', () => {
  it('im lặng khi người dùng huỷ hộp lý do (không toast đỏ)', () => {
    expect(getErrorMessage(new ChangeReasonCancelledError())).toBe('');
  });

  it('im lặng với xung đột phiên bản vì hộp xung đột đã giải thích', () => {
    expect(
      getErrorMessage(
        new ApiError({ status: 409, code: 'VERSION_CONFLICT', message: 'stale version' }),
      ),
    ).toBe('');
  });

  it('409 CONFLICT cũ vẫn có thông báo', () => {
    const message = getErrorMessage(
      new ApiError({ status: 409, code: 'CONFLICT', message: 'CCCD number already registered' }),
    );
    expect(message).not.toBe('');
  });
});
