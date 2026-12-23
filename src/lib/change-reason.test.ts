import { afterEach, describe, expect, it } from 'vitest';
import {
  ChangeReasonCancelledError,
  cancelChangeReason,
  encodeChangeReason,
  getChangeReasonPrompt,
  isChangeReasonCancelled,
  pendingChangeReasonCount,
  requestChangeReason,
  submitChangeReason,
} from './change-reason';

// Mỗi test tự xử lý hết promise; afterEach dọn hàng đợi còn sót để không
// ảnh hưởng test sau.
afterEach(() => {
  while (pendingChangeReasonCount() > 0) {
    cancelChangeReason();
  }
});

describe('change-reason (hàng đợi hộp lý do)', () => {
  it('mở hộp khi có yêu cầu và trả lại lý do đã cắt khoảng trắng', async () => {
    const pending = requestChangeReason({ entity_type: 'students', entity_label: 'Nguyễn Văn A' });
    expect(getChangeReasonPrompt()?.details.entity_label).toBe('Nguyễn Văn A');
    expect(submitChangeReason('  Nộp giấy khám mới  ')).toBe(true);
    await expect(pending).resolves.toBe('Nộp giấy khám mới');
    expect(getChangeReasonPrompt()).toBeNull();
  });

  it('lý do chỉ có khoảng trắng thì không cho gửi', async () => {
    const pending = requestChangeReason({});
    expect(submitChangeReason('   ')).toBe(false);
    expect(submitChangeReason('')).toBe(false);
    expect(getChangeReasonPrompt()).not.toBeNull();
    expect(submitChangeReason('đã nhập')).toBe(true);
    await expect(pending).resolves.toBe('đã nhập');
  });

  it('cắt lý do tối đa 500 ký tự', async () => {
    const pending = requestChangeReason({});
    expect(submitChangeReason('x'.repeat(600))).toBe(true);
    await expect(pending).resolves.toHaveLength(500);
  });

  it('nhiều request cùng lúc: hỏi lần lượt từng cái, không mở chồng', async () => {
    const first = requestChangeReason({ entity_label: 'A' });
    const second = requestChangeReason({ entity_label: 'B' });
    expect(getChangeReasonPrompt()?.details.entity_label).toBe('A');
    expect(submitChangeReason('lý do 1')).toBe(true);
    expect(getChangeReasonPrompt()?.details.entity_label).toBe('B');
    expect(submitChangeReason('lý do 2')).toBe(true);
    expect(getChangeReasonPrompt()).toBeNull();
    await expect(first).resolves.toBe('lý do 1');
    await expect(second).resolves.toBe('lý do 2');
  });

  it('huỷ: request bị từ chối bằng lỗi riêng, request kế tiếp vẫn mở', async () => {
    const first = requestChangeReason({});
    const second = requestChangeReason({});
    cancelChangeReason();
    await expect(first).rejects.toBeInstanceOf(ChangeReasonCancelledError);
    expect(isChangeReasonCancelled(await first.catch((error: unknown) => error))).toBe(true);
    expect(getChangeReasonPrompt()).not.toBeNull();
    expect(submitChangeReason('tiếp tục')).toBe(true);
    await expect(second).resolves.toBe('tiếp tục');
  });

  it('mã hoá header tiếng Việt bằng encodeURIComponent', () => {
    expect(encodeChangeReason('  Nộp giấy khám mới  ')).toBe(
      encodeURIComponent('Nộp giấy khám mới'),
    );
  });
});
