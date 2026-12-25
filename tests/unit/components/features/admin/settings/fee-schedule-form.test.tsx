import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { feeCells } from '@/components/features/admin/settings/fee-table';
import { submitFeeSchedule } from '@/components/features/admin/settings/forms/FeeScheduleForm';

describe('lưu biểu phí tập sân', () => {
  it('lưu YARD_HOUR đúng một lần mà không ghi exam.config', () => {
    const onSave = vi.fn();
    const setError = vi.fn();
    const preventDefault = vi.fn();
    const source = readFileSync(
      resolve(process.cwd(), 'src/components/features/admin/settings/forms/FeeScheduleForm.tsx'),
      'utf8',
    );
    submitFeeSchedule(
      { preventDefault },
      {},
      feeCells({}, {}, []),
      { YARD: '45000' },
      [],
      onSave,
      setError,
    );
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(setError).toHaveBeenCalledWith('');
    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith({
      YARD_HOUR: { name: 'Tập sân sát hạch / giờ', amount: 45000 },
    });
    expect(source).not.toContain("key: 'exam.config'");
    expect(source).not.toContain('useUpsertSetting');
  });
});
