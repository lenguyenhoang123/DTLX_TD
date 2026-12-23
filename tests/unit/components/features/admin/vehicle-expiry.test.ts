import { describe, expect, it } from 'vitest';
import {
  daysRemaining,
  EXPIRY_TONE_CLASS,
  expiryTone,
  fmtVnDate,
  remainingLabel,
  vnToday,
} from '@/components/features/admin/vehicles/vehicle-meta';

describe('vehicle expiry helpers', () => {
  it('lấy ngày hôm nay theo giờ Việt Nam, không theo UTC', () => {
    // 17:30 UTC ngày 31/12 = 00:30 ngày 01/01 giờ Việt Nam.
    expect(vnToday(new Date('2025-12-31T17:30:00Z'))).toBe('2026-01-01');
    expect(vnToday(new Date('2025-12-31T16:30:00Z'))).toBe('2025-12-31');
  });

  it('đếm số ngày còn lại theo ngày lịch', () => {
    expect(daysRemaining('2026-01-31', '2026-01-01')).toBe(30);
    expect(daysRemaining('2026-01-01', '2026-01-01')).toBe(0);
    expect(daysRemaining('2025-12-30', '2026-01-01')).toBe(-2);
    // Có phần giờ vẫn chỉ so theo ngày.
    expect(daysRemaining('2026-01-02T23:59:59Z', '2026-01-01')).toBe(1);
  });

  it('trả null khi thiếu hoặc sai định dạng', () => {
    expect(daysRemaining(undefined, '2026-01-01')).toBeNull();
    expect(daysRemaining(null, '2026-01-01')).toBeNull();
    expect(daysRemaining('', '2026-01-01')).toBeNull();
    expect(daysRemaining('31/01/2026', '2026-01-01')).toBeNull();
  });

  it('chọn màu theo ngưỡng cảnh báo', () => {
    expect(expiryTone(-1, 30)).toBe('expired');
    expect(expiryTone(0, 30)).toBe('soon');
    expect(expiryTone(30, 30)).toBe('soon');
    expect(expiryTone(31, 30)).toBe('valid');
    expect(expiryTone(null, 30)).toBeNull();
    // Ngưỡng đổi từ cài đặt thì màu đổi theo, không hardcode.
    expect(expiryTone(20, 10)).toBe('valid');
    expect(expiryTone(20, 60)).toBe('soon');
  });

  it('dùng biến màu giao diện chung', () => {
    expect(EXPIRY_TONE_CLASS.expired).toBe('text-destructive');
    expect(EXPIRY_TONE_CLASS.soon).toBe('text-warning');
    expect(EXPIRY_TONE_CLASS.valid).toBe('text-success');
  });

  it('nhãn cột Còn lại', () => {
    expect(remainingLabel(null)).toBe('—');
    expect(remainingLabel(0)).toBe('0 ngày');
    expect(remainingLabel(12)).toBe('12 ngày');
    expect(remainingLabel(-3)).toBe('Quá hạn 3 ngày');
  });

  it('hiển thị ngày theo lịch Việt Nam, không đổi ngày vì múi giờ', () => {
    expect(fmtVnDate('2026-01-05')).toBe('05/01/2026');
    expect(fmtVnDate('2026-01-05T23:30:00Z')).toBe('05/01/2026');
    expect(fmtVnDate(null)).toBe('—');
    expect(fmtVnDate('không phải ngày')).toBe('không phải ngày');
  });
});
