import { describe, expect, it } from 'vitest';
import {
  actionLabel,
  auditChangeLine,
  fieldLabel,
  flattenAuditChanges,
  formatAuditValue,
  recordLabel,
  statusLabel,
  tableLabel,
} from './audit-labels';

describe('audit-labels', () => {
  it('nhãn bảng/cột/hành động có tiếng Việt, mã lạ giữ nguyên', () => {
    expect(tableLabel('students')).toBe('Học viên');
    expect(tableLabel('bang_moi')).toBe('bang_moi');
    expect(fieldLabel('full_name')).toBe('Họ tên');
    expect(fieldLabel('cot_chua_co_nhan')).toBe('cot_chua_co_nhan');
    expect(actionLabel('UPDATE')).toBe('Sửa');
    expect(actionLabel('DELETE')).toBe('Xoá');
    expect(actionLabel('CUSTOM')).toBe('CUSTOM');
    expect(statusLabel('ACTIVE')).toBe('Đang hoạt động');
  });

  it('tên bản ghi ưu tiên nhãn BE, thiếu thì lấy tên bảng', () => {
    expect(recordLabel('students', 'Nguyễn Văn A')).toBe('Nguyễn Văn A');
    expect(recordLabel('students')).toBe('Học viên');
  });

  it('định dạng ngày, tiền, trạng thái và che CCCD/điện thoại', () => {
    expect(formatAuditValue('health_check_date', '2026-08-24')).toBe('24/08/2026');
    expect(formatAuditValue('amount', 1500000)).toBe('1.500.000 đ');
    expect(formatAuditValue('status', 'ACTIVE')).toBe('Đang hoạt động');
    expect(formatAuditValue('cccd_number', '079123456789')).toBe('…6789');
    expect(formatAuditValue('phone', '0901234567')).toBe('…4567');
    expect(formatAuditValue('full_name', null)).toBe('—');
  });

  it('tách ô con của progress: Giờ lý thuyết 10 → 15 thay vì JSON', () => {
    const rows = flattenAuditChanges([
      {
        field: 'progress',
        old: { theory: { hours: 10 }, dat: { km: 100 } },
        new: { theory: { hours: 15 }, dat: { km: 100 } },
      },
    ]);
    expect(rows).toHaveLength(1);
    expect(rows[0].label).toBe('Giờ lý thuyết');
    expect(rows[0].old).toBe('10');
    expect(rows[0].new).toBe('15');
    expect(auditChangeLine(rows[0])).toBe('Giờ lý thuyết: 10 → 15');
  });

  it('tách ô con của scores: điểm từng phần', () => {
    const rows = flattenAuditChanges([
      { field: 'scores', old: { thuc_hanh: { score: 8 } }, new: { thuc_hanh: { score: 9 } } },
    ]);
    expect(rows).toEqual([
      { field: 'scores.thuc_hanh.score', label: 'Điểm', old: '8', new: '9' },
    ]);
  });

  it('không vỡ khi changes rỗng hoặc giá trị lạ', () => {
    expect(flattenAuditChanges(undefined)).toEqual([]);
    expect(flattenAuditChanges([])).toEqual([]);
    const rows = flattenAuditChanges([{ field: 'meta', old: { a: 1 }, new: { a: 2 } }]);
    expect(rows[0].field).toBe('meta.a');
    expect(rows[0].label).toBe('Thông tin kèm theo');
  });
});
