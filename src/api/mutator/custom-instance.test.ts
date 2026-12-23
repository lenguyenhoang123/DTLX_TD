import { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  request: vi.fn(),
  requestChangeReason: vi.fn(),
  notifyVersionConflict: vi.fn(),
  beginActionProgress: vi.fn(() => 1),
  endActionProgress: vi.fn(),
}));

vi.mock('@/lib/axios', () => ({ apiClient: { request: mocks.request } }));
vi.mock('@/lib/action-progress', () => ({
  beginActionProgress: mocks.beginActionProgress,
  endActionProgress: mocks.endActionProgress,
}));
vi.mock('@/lib/version-conflict', () => ({
  notifyVersionConflict: mocks.notifyVersionConflict,
}));
vi.mock('@/lib/change-reason', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/change-reason')>();
  return { ...actual, requestChangeReason: mocks.requestChangeReason };
});

import { customInstance } from './custom-instance';
import { ChangeReasonCancelledError } from '@/lib/change-reason';

function httpError(status: number, body?: unknown) {
  const err = new AxiosError(`Request failed with status code ${status}`);
  err.config = { headers: {} } as InternalAxiosRequestConfig;
  err.response = { status, data: body, headers: {}, statusText: '', config: err.config };
  return err;
}

function reasonRequired(details?: unknown) {
  return httpError(428, {
    error: { code: 'REASON_REQUIRED', message: 'Change reason required', details },
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('customInstance — lý do thay đổi (428)', () => {
  it('mở hộp lý do, gửi lại đúng thân cũ + header lý do tiếng Việt', async () => {
    mocks.request
      .mockRejectedValueOnce(
        reasonRequired({
          entity_type: 'students',
          entity_id: 's1',
          entity_label: 'Nguyễn Văn A',
          action: 'UPDATE',
          changes: [{ field: 'full_name', old: 'A', new: 'B' }],
        }),
      )
      .mockResolvedValueOnce({ data: { ok: true } });
    mocks.requestChangeReason.mockResolvedValue('Nộp giấy khám mới');

    const result = await customInstance({
      url: '/api/v1/students/s1',
      method: 'PATCH',
      data: { full_name: 'B' },
    });

    expect(result).toEqual({ ok: true });
    expect(mocks.requestChangeReason).toHaveBeenCalledTimes(1);
    expect(mocks.requestChangeReason).toHaveBeenCalledWith(
      expect.objectContaining({ entity_type: 'students', action: 'UPDATE' }),
    );
    expect(mocks.request).toHaveBeenCalledTimes(2);
    const retry = mocks.request.mock.calls[1][0];
    expect(retry.url).toBe('/api/v1/students/s1');
    expect(retry.method).toBe('PATCH');
    expect(retry.data).toEqual({ full_name: 'B' });
    expect(decodeURIComponent(retry.headers['X-Change-Reason'])).toBe('Nộp giấy khám mới');
  });

  it('Huỷ: không gửi lại, từ chối bằng lỗi riêng', async () => {
    mocks.request.mockRejectedValueOnce(reasonRequired());
    mocks.requestChangeReason.mockRejectedValue(new ChangeReasonCancelledError());

    const pending = customInstance({ url: '/x', method: 'PATCH', data: {} });

    await expect(pending).rejects.toBeInstanceOf(ChangeReasonCancelledError);
    expect(mocks.request).toHaveBeenCalledTimes(1);
  });

  it('lớp phủ đang xử lý tắt trong lúc hộp lý do mở', async () => {
    mocks.request.mockRejectedValueOnce(reasonRequired()).mockResolvedValueOnce({ data: 1 });
    let progressEndedBeforePrompt = false;
    mocks.requestChangeReason.mockImplementation(() => {
      progressEndedBeforePrompt = mocks.endActionProgress.mock.calls.length > 0;
      return Promise.resolve('lý do');
    });

    await customInstance({ url: '/x', method: 'PATCH', data: {} });

    expect(mocks.beginActionProgress).toHaveBeenCalledTimes(1);
    expect(progressEndedBeforePrompt).toBe(true);
  });

  it('gửi lại vẫn 428: báo lỗi, không lặp vô hạn', async () => {
    mocks.request.mockRejectedValueOnce(reasonRequired()).mockRejectedValueOnce(reasonRequired());
    mocks.requestChangeReason.mockResolvedValue('lý do');

    const pending = customInstance({ url: '/x', method: 'PATCH', data: {} });

    await expect(pending).rejects.toMatchObject({ code: 'REASON_REQUIRED' });
    expect(mocks.request).toHaveBeenCalledTimes(2);
    expect(mocks.requestChangeReason).toHaveBeenCalledTimes(1);
  });

  it('428 không kèm mã lỗi vẫn nhận ra cần lý do', async () => {
    mocks.request.mockRejectedValueOnce(httpError(428)).mockResolvedValueOnce({ data: 'ok' });
    mocks.requestChangeReason.mockResolvedValue('lý do');

    await expect(customInstance({ url: '/x', method: 'DELETE' })).resolves.toBe('ok');
    expect(mocks.requestChangeReason).toHaveBeenCalledTimes(1);
  });
});

describe('customInstance — xung đột phiên bản (409)', () => {
  it('VERSION_CONFLICT báo xung đột, giữ nguyên mã lỗi', async () => {
    mocks.request.mockRejectedValueOnce(
      httpError(409, { error: { code: 'VERSION_CONFLICT', message: 'stale version' } }),
    );

    await expect(customInstance({ url: '/x', method: 'PATCH', data: {} })).rejects.toMatchObject({
      code: 'VERSION_CONFLICT',
    });
    expect(mocks.notifyVersionConflict).toHaveBeenCalledTimes(1);
  });

  it('CONFLICT cũ (trùng mã/CCCD) không bị nhầm là xung đột phiên bản', async () => {
    mocks.request.mockRejectedValueOnce(
      httpError(409, { error: { code: 'CONFLICT', message: 'duplicate cccd' } }),
    );

    await expect(customInstance({ url: '/x', method: 'POST', data: {} })).rejects.toMatchObject({
      code: 'CONFLICT',
    });
    expect(mocks.notifyVersionConflict).not.toHaveBeenCalled();
  });
});
