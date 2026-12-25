import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { courseDurationLimit, learnersPerVehicleLimit } from '@/configs/legal-limits';
import { HolidaysForm } from '@/components/features/admin/settings/forms/HolidaysForm';
import { QuotaConfigForm } from '@/components/features/admin/settings/forms/QuotaConfigForm';
import { TrainingProgramsForm } from '@/components/features/admin/settings/forms/TrainingProgramsForm';
import { buildHolidays } from '@/components/features/admin/settings/holidays';
import { quotaCoefficientError } from '@/components/features/admin/settings/quota-coefficients';
import { programHourChecks } from '@/components/features/admin/settings/training-program-hours';

vi.mock('@/api/admissions', () => ({
  useListAdmissionCampuses: () => ({ data: { data: [] } }),
  useListTrainingClasses: () => ({ data: { data: [] } }),
}));

const editable = { canManage: true, pending: false, onSave: vi.fn() };

describe('Giới hạn theo hạng', () => {
  it.each([
    [['B', 'BE', '  b2 ', 'B.01', 'B.02', 'B.03', 'B.04', 'B.05', 'B01', 'B1', 'B11', 'BSTĐ', 'BTĐ', 'B tự động'], 5],
    [['C1', 'C', 'C1E', 'CE', 'Cm', 'B-C1', 'C1 - Cm'], 8],
    [['D1', 'D2', 'D', 'D1E', 'D2E', 'DE', 'Dm', 'Cm - Dm'], 10],
    [['A1', 'A', 'F', 'B-', '-B', 'B-X'], undefined],
  ] as const)('kiểm tra giới hạn học viên cho %j', (classes, expected) => {
    for (const cls of classes) expect(learnersPerVehicleLimit(cls), cls).toBe(expected);
  });

  it.each([
    [['A', ' a1 '], 10],
    [['B', 'B.04', 'B tự động', 'C1'], 90],
    [['B - C1', 'Cm-Dm', 'D2-DE'], 60],
    [['BE', 'C', 'D', 'F', 'B-', '-C1', ''], undefined],
  ] as const)('kiểm tra số ngày đào tạo tối đa cho %j', (classes, expected) => {
    for (const cls of classes) expect(courseDurationLimit(cls), cls).toBe(expected);
  });
});

describe('Đối chiếu giờ đào tạo', () => {
  const hours = {
    theory_hours: '12.5', practice_hours: 7.5, total_hours: 20,
    yard_hours: 4, road_hours: '3.5', cabin_hours: 0,
  };

  it('cộng hai nhóm độc lập và tính cả ô có giá trị 0', () => {
    expect(programHourChecks(hours)).toMatchObject([
      { difference: 0, matches: true },
      { difference: 0, matches: true },
    ]);
    expect(programHourChecks({ ...hours, total_hours: 20.5, cabin_hours: 1 })).toMatchObject([
      { difference: 0.5, matches: false },
      { difference: 1, matches: false },
    ]);
  });

  it('chấp nhận sai số 0,01 giờ; nhóm còn ô trống chỉ báo khi đã vượt tổng', () => {
    expect(programHourChecks({ ...hours, theory_hours: 0, practice_hours: 0, total_hours: 0.01, yard_hours: '', road_hours: 0 })).toMatchObject([
      { difference: 0.01, matches: true },
    ]);
    expect(programHourChecks({ ...hours, theory_hours: '' })).toMatchObject([
      { label: 'Sân + đường + cabin so với thực hành', matches: true },
    ]);
    expect(programHourChecks({ ...hours, theory_hours: Number(hours.total_hours) + 1, practice_hours: '' })).toMatchObject([
      { label: 'Lý thuyết + thực hành so với tổng', matches: false },
    ]);
    expect(programHourChecks({ ...hours, practice_hours: '' })).toEqual([]);
  });

  it('hiện chênh lệch theo định dạng Việt Nam và mặc định 10 ngày cho hai hạng mô tô mới', () => {
    const markup = renderToStaticMarkup(
      <TrainingProgramsForm
        {...editable}
        initial={{ B: { theory_hours: 12.5, practice_hours: 7.5, total_hours: 20.5 } }}
      />,
    );
    expect(markup).toContain('lệch 0,5 giờ');
    expect(markup).not.toContain('Sân + đường + cabin so với thực hành');
    expect(markup.match(/value="10"/g)).toHaveLength(2);
    expect(markup.match(/Thời lượng \(tháng\)/g)).toHaveLength(1);
  });
});

describe('Hệ số lưu lượng', () => {
  it('chấp nhận giá trị bằng trần và giữ khoảng hệ số với hạng chưa có trần', () => {
    const limit = learnersPerVehicleLimit(' B.01 ');
    expect(quotaCoefficientError(5, limit)).toBeUndefined();
    expect(quotaCoefficientError('5.01', limit)).toContain('Tối đa theo quy định: 5');
    expect(quotaCoefficientError(0.01)).toBeUndefined();
    expect(quotaCoefficientError(1000)).toBeUndefined();
    expect(quotaCoefficientError(1000.01)).toBe('Hệ số phải từ 0,01 đến 1000.');
    expect(quotaCoefficientError(0)).toBe('Hệ số phải từ 0,01 đến 1000.');
  });

  it('hiện giới hạn và lỗi ngay cạnh hệ số vượt trần', () => {
    const markup = renderToStaticMarkup(
      <QuotaConfigForm {...editable} initial={{ coefficients: { 'B.01': 5.01, D: 10 } }} />,
    );
    expect(markup).toContain('Tối đa theo quy định: 5');
    expect(markup).toContain('Tối đa theo quy định: 10');
    expect(markup).toMatch(/<input[^>]+aria-invalid="true"[^>]*>/);
  });
});

describe('Ngày nghỉ lễ', () => {
  const newYear = { date: '2027-01-01', name: 'Tết Dương lịch' };
  const nationalDay = { date: '2027-09-02', name: 'Quốc khánh' };

  it('bỏ dòng rỗng và gửi ngày theo thứ tự tăng dần', () => {
    const rows = [nationalDay, { date: '', name: ' ' }, { ...newYear, name: ' Tết Dương lịch ' }];
    expect(buildHolidays(rows)).toEqual({ days: [newYear, nationalDay] });
    expect(buildHolidays([])).toEqual({ days: [] });
    expect(rows[0]).toEqual(nationalDay);
  });

  it('báo ngày trùng, ngày không hợp lệ và thiếu tên', () => {
    expect(buildHolidays([newYear, { ...newYear, name: 'Ngày nghỉ' }])).toEqual({
      error: 'Ngày nghỉ 01/01/2027 bị trùng.',
    });
    expect(buildHolidays([{ ...newYear, date: '2027-02-29' }])).toEqual({
      error: 'Mỗi ngày nghỉ cần có ngày hợp lệ.',
    });
    expect(buildHolidays([{ ...newYear, name: ' ' }])).toEqual({
      error: 'Thiếu tên ngày nghỉ 01/01/2027.',
    });
  });

  it('giới hạn độ dài tên và số ngày nghỉ theo hợp đồng API', () => {
    expect(buildHolidays([{ ...newYear, name: 'ễ'.repeat(100) }])).toHaveProperty('days');
    expect(buildHolidays([{ ...newYear, name: 'ễ'.repeat(101) }])).toHaveProperty('error');
    expect(buildHolidays(Array.from({ length: 401 }, () => newYear))).toEqual({
      error: 'Tối đa 400 ngày nghỉ.',
    });
  });

  it('dùng lịch để chọn ngày và hiển thị dữ liệu đã lưu', () => {
    const markup = renderToStaticMarkup(<HolidaysForm {...editable} initial={{ days: [newYear] }} />);
    expect(markup).toContain('type="date"');
    expect(markup).toContain('Mở lịch: Ngày nghỉ, dòng 1');
    expect(markup).toContain('value="2027-01-01"');
    expect(markup).toContain('value="Tết Dương lịch"');
  });
});
