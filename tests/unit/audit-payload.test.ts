import { describe, expect, it } from 'vitest';
import { auditDisplayText, auditPayloadRows, visibleChanges } from '@/lib/audit-payload';

describe('danh sách nhãn và giá trị của payload nhật ký', () => {
  it('dịch mục cài đặt và các ô con, không in mã khoá', () => {
    const rows = auditPayloadRows({
      key: 'quota.config',
      value: { dept_max_quota: 25, coefficients: { b: 2.5 } },
    });
    expect(rows).toEqual([
      { label: 'Lưu lượng tối đa theo Sở', value: '25' },
      { label: 'Hạng B', value: '2,5' },
    ]);
    expect(JSON.stringify(rows)).not.toContain('quota.config');
  });

  it('giữ nhãn mục cài đặt khi giá trị con không có nhãn', () => {
    const rows = auditPayloadRows({ key: 'quota.config', value: { a: 1 } });
    expect(rows).toEqual([{ label: 'Hệ số lưu lượng', value: '1 mục' }]);
  });

  it('che CCCD, điện thoại và bỏ khoá, token, đường dẫn tệp', () => {
    const rows = auditPayloadRows({
      cccd_number: '079090000001',
      student_phone: '0900000009',
      access_token: 'abc',
      file_path: '/tmp/x',
      title: 'Thông tư 14',
    });
    const text = rows.map((r) => `${r.label}=${r.value}`).join(' ');
    expect(text).not.toContain('079090000001');
    expect(text).not.toContain('0900000009');
    expect(text).not.toContain('abc');
    expect(text).not.toContain('/tmp');
    expect(rows).toContainEqual({ label: 'Tiêu đề', value: 'Thông tư 14' });
  });

  it('không lấy chuỗi tự do từ danh sách, khoá lạ hoặc nhánh cấu hình lạ', () => {
    expect(auditPayloadRows({
      title: [{ name: 'sample-key' }, { phone: '0900000009' }],
      description: 'C:\\private\\test.xlsx',
      api_key: 'sample-key',
      enrollment_phones: [900000009],
    })).toEqual([
      { label: 'Tiêu đề', value: '2 mục' },
      { label: 'Mô tả', value: '(đã che)' },
      { label: 'Điện thoại tuyển sinh', value: '(đã che)' },
    ]);
    expect(auditPayloadRows({ key: 'unknown', value: { title: 'sample-key' } })).toEqual([]);
  });

  it('không in JSON khi payload là mảng hay chuỗi', () => {
    expect(auditPayloadRows([{ a: 1 }])).toEqual([]);
    expect(auditPayloadRows('raw')).toEqual([]);
  });
});

describe('che chữ tự do trong nhật ký', () => {
  it.each([
    '23/12/2026', '10/12/2026 08:00', '2026-12-23', '1.500.000.000 đ', '150.000.000',
    'Quyết định 12/QĐ-TT', 'B-K01/2026', '49A-000.01', 'sai số', 'đổi password',
  ])('giữ nguyên dữ liệu thường: %s', (text) => {
    expect(auditDisplayText(text)).toBe(text);
  });

  it.each([
    '0900000009', 'gọi 0900 000 009 nhé', '+84 900 000 009', '079090000001',
    'C:\\private\\a.xlsx', '/tmp/x', 'uploads/hv/anh.jpg', 'https://mau.vn/a',
    'token=abc123', 'Bearer abc.def', 'abcdefghijklmnopqrstuvwxyz', '{"a":1}',
  ])('che dữ liệu riêng tư: %s', (text) => {
    expect(auditDisplayText(text)).toBe('(đã che)');
  });
});

describe('Xem đủ trên trang Nhật ký', () => {
  const entry = { id: '1', changes: [{ field: 'phone', old: '0900000001', new: '0900000002' }] };
  it('mặc định che, bấm Xem đủ thì hiện số thật', () => {
    expect(JSON.stringify(visibleChanges(entry))).not.toContain('0900000001');
    expect(visibleChanges(entry, true)[0]).toMatchObject({ old: '0900000001', new: '0900000002' });
  });
});
