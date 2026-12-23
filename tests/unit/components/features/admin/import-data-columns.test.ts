import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// Canonical headers of the resource and student import templates on the server.
const expected = {
  vehicles: 'plate_number license_class ownership_type investor_code brand permit_no permit_expires_at inspection_expires_at insurance_expires_at dat_imei dat_status',
  instructors: 'code full_name instructor_type license_class plate_number cert_expires_at phone has_zalo employment_type hired_at status',
  theory: 'student_code course_code content total_hours result recorded_at session_date',
  cabin: 'student_code course_code hours session_date machine_no content result',
  dat: 'student_code course_code instructor_code plate_number session_date start_time hours km night_hours auto_hours',
  c08: 'student_code violation_code description decision_no violated_at returned_at',
};

describe('hướng dẫn đặt tên cột nhập dữ liệu', () => {
  it('hiện đúng tên cột máy chủ nhận và phân biệt dấu bắt buộc', () => {
    const source = readFileSync(resolve('src/components/features/admin/ImportDataDialog.tsx'), 'utf8');
    const hints = [...source.matchAll(/kind: '(\w+)',[\s\S]*?columnsHint:\s*'([^']+)'/g)];
    expect(hints.map(([, kind]) => kind)).toEqual(Object.keys(expected));
    for (const [, kind, hint] of hints) {
      const headers = hint.split(', ').map((column) => column.match(/ \(([a-z_]+)\)\*?$/)?.[1]);
      expect(headers).toEqual(expected[kind as keyof typeof expected].split(' '));
    }
  });
});
