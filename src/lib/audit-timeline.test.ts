import { describe, expect, it } from 'vitest';
import type { AuditLogEntry } from '@/api/models/auditLogEntry';
import {
  entryChanges,
  entryLines,
  entryMeta,
  timelineGroups,
} from './audit-timeline';

const sample: AuditLogEntry = {
  id: 'a1',
  at: '2026-12-22T07:20:00Z', // 14:20 giờ Việt Nam
  user_name: 'Nguyễn Văn A',
  role: 'DOCUMENT_STAFF',
  action: 'UPDATE',
  entity_type: 'enrollments',
  entity_label: 'HV-01',
  changes: [
    { field: 'health_check_date', old: '2026-08-24', new: '2026-12-10' },
  ],
  reason: 'nộp giấy khám mới',
  source: 'manual',
  important: true,
};

describe('audit-timeline', () => {
  it('đúng mẫu câu: nhãn: cũ → mới · người, vai trò · giờ Việt Nam · lý do', () => {
    expect(entryLines(sample)[0]).toBe(
      'Ngày khám sức khoẻ: 24/08/2026 → 10/12/2026 · Nguyễn Văn A, Bộ phận hồ sơ · 14:20 22/12/2026 · Lý do: nộp giấy khám mới',
    );
    expect(entryMeta(sample)).toContain('14:20 22/12/2026');
  });

  it('ưu tiên old_label/new_label của máy chủ', () => {
    const entry: AuditLogEntry = {
      ...sample,
      changes: [
        {
          field: 'course_id',
          old: 'u1',
          new: 'u2',
          old_label: 'Khoá B cũ',
          new_label: 'Khoá B mới',
        },
      ],
    };
    expect(entryChanges(entry)[0]).toMatchObject({
      label: 'Khoá học',
      old: 'Khoá B cũ',
      new: 'Khoá B mới',
    });
  });

  it('một lần lưu nhiều ô cùng batch nằm dưới một mốc', () => {
    const groups = timelineGroups([
      { ...sample, id: 'a1', batch_id: 'b1' },
      { ...sample, id: 'a2', batch_id: 'b1' },
      { ...sample, id: 'a3', batch_id: 'b2' },
    ]);
    expect(groups.map((group) => group.entries.length)).toEqual([2, 1]);
  });

  it('dòng xoá/khôi phục không có ô thay đổi vẫn có câu', () => {
    const lines = entryLines({
      ...sample,
      action: 'DELETE',
      changes: [],
      reason: undefined,
    });
    expect(lines[0]).toContain('Đã xoá · Ghi danh: HV-01');
  });
});
