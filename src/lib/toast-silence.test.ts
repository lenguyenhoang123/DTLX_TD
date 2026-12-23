import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  error: vi.fn(() => 'toast-id'),
}));

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { error: mocks.error, success: vi.fn() }),
}));

import '@/lib/toast-silence';
import { toast } from 'sonner';

describe('toast-silence', () => {
  it('bỏ qua toast lỗi rỗng (lý do bị huỷ / xung đột đã có hộp riêng)', () => {
    toast.error('');
    expect(mocks.error).not.toHaveBeenCalled();
  });

  it('vẫn hiện toast lỗi có nội dung', () => {
    toast.error('Không lưu được');
    expect(mocks.error).toHaveBeenCalledWith('Không lưu được', undefined);
  });
});
