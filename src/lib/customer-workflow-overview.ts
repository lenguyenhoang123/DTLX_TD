import type { Course, CourseStats } from '@/api/models';

// CN-C14, index(5).html STAGES 813–822; wording from PDF §4.1.
export const WORKFLOW_RESPONSIBILITIES = [
  ['Bộ phận hồ sơ', 'Nhập hồ sơ vào phần mềm của Cục, đủ giấy tờ, đúng lưu lượng nhà đầu tư'],
  ['Bộ phận hồ sơ, Giám đốc ký', 'Xuất báo cáo 1 kèm kế hoạch đào tạo gửi Sở Xây dựng (trước khai giảng 7 ngày)'],
  ['Phó Giám đốc đào tạo', 'Theo dõi đủ giờ trên phần mềm học trực tuyến, nhập tệp tổng hợp'],
  ['Tổ trưởng giáo viên, Kỹ thuật', 'Chia giờ cabin, theo dõi km, giờ ban đêm, giờ số tự động trên DAT'],
  ['Phó Giám đốc đào tạo, Tổ trưởng', 'Đủ giờ/km → kiểm tra lý thuyết, mô phỏng, sa hình, đường trường'],
  ['Bộ phận hồ sơ', 'Đề nghị sát hạch, danh sách dự sát hạch gửi Phòng CSGT; thu lệ phí'],
  ['Đào tạo, Kế toán', 'Đăng ký giờ tập sân thiết bị sát hạch qua giáo viên; tổ chức đưa học viên đi thi'],
  ['Hỗ trợ hành chính, Kế toán', 'Lập danh sách thi lại, thu phí thi lại, phần đạt được bảo lưu'],
  ['Bộ phận hồ sơ', 'Theo dõi cấp giấy phép lái xe, lưu trữ hồ sơ'],
] as const;

export function workflowOverview(courses: readonly Course[], stats: readonly CourseStats[]) {
  const byId = new Map(stats.map((s) => [s.course_id, s]));
  const totals = Array<number>(9).fill(0);
  const seen = new Set<string>();
  const rows = courses.map((course) => {
    const id = course.id;
    if (!id || seen.has(id)) throw new Error('Danh sách khoá học không hợp lệ.');
    seen.add(id);
    const stat = byId.get(id);
    if (!stat || !stat.by_workflow_step || !Number.isSafeInteger(stat.enrolled_total)) {
      throw new Error('Thiếu dữ liệu thống kê của khoá ' + (course.code ?? id));
    }
    const values = Array<number>(9).fill(0);
    for (const [step, count] of Object.entries(stat.by_workflow_step)) {
      if (!/^[1-9]$/.test(step) || !Number.isSafeInteger(count) || count < 0) {
        throw new Error('Dữ liệu bước học viên không hợp lệ.');
      }
      values[Number(step) - 1] = count;
    }
    if (values.reduce((a, b) => a + b, 0) !== stat.enrolled_total) {
      throw new Error('Tổng số học viên chưa khớp với phân bố 9 bước.');
    }
    values.forEach((count, i) => { totals[i] += count; });
    return { course, values };
  });
  return { totals, rows: rows.filter(({ course }) => course.status !== 'CLOSED') };
}
