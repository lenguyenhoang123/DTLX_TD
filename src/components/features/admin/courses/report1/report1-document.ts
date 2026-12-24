import type { Report1Preview } from '@/api/models';
import { fmtDate } from '@/components/features/admin/format';
import { INSTRUCTOR_TYPE_LABELS } from '@/components/features/admin/instructors/instructor-meta';
import { escapeHtml } from '@/lib/print';
import { maskStudentIdentity } from '@/lib/mask-student-identity';
import { missingLabels } from '../course-meta';
import { planLines } from '../course-progress';

const text = (value: unknown) => escapeHtml(value == null ? '' : String(value));
const CELL = 'border:1px solid #999;padding:4px 6px;text-align:left;vertical-align:top';

function table(headers: string[], rows: unknown[][], empty: string): string {
  const body = rows.length
    ? rows
        .map((row) => `<tr>${row.map((cell) => `<td style="${CELL}">${text(cell)}</td>`).join('')}</tr>`)
        .join('')
    : `<tr><td style="${CELL}" colspan="${headers.length}">${text(empty)}</td></tr>`;
  return `<table style="border-collapse:collapse;width:100%;font-size:12px"><thead><tr>${headers
    .map((header) => `<th style="${CELL};background:#eee">${text(header)}</th>`)
    .join('')}</tr></thead><tbody>${body}</tbody></table>`;
}

/**
 * Văn bản Báo cáo 1, dùng chung cho xem trước và in. Bản xem trước
 * (full=false) che số căn cước và nơi cư trú; bản in lấy từ đường xuất có
 * ghi nhật ký. Mọi giá trị đều được escape.
 */
export function report1DocumentHtml(data: Report1Preview, { full }: { full: boolean }): string {
  const center = (data.center ?? {}) as Record<string, unknown>;
  const students = data.students ?? [];
  const instructors = data.instructors ?? [];
  const plan = planLines(data.training_plan?.stages);
  return `<div class="print-page" style="color:#111;font-size:13px;line-height:1.5">
  <div style="display:flex;justify-content:space-between;gap:24px">
    <div>${center.authority ? `<b>${text(center.authority)}</b><br>` : ''}<b>${text(center.name)}</b><br>Số: ……</div>
    <div style="text-align:center"><b>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</b><br>Độc lập – Tự do – Hạnh phúc</div>
  </div>
  <h3 style="margin:20px 0 4px;text-align:center;font-size:16px;font-weight:700">BÁO CÁO ĐĂNG KÝ KHOÁ ĐÀO TẠO – DANH SÁCH HỌC VIÊN (BÁO CÁO 1)</h3>
  <p style="margin:0 0 12px;text-align:center">Kính gửi: Sở Xây dựng</p>
  <p style="margin:0 0 8px">Hạng đào tạo: <b>${text(data.course?.license_class)}</b> · Khoá: <b>${text(data.course?.name || data.course_code)}</b> · Khai giảng: ${text(fmtDate(data.course?.start_date))} · Bế giảng: ${text(fmtDate(data.course?.end_date))} · Số học viên: ${students.length}</p>
  <p style="margin:0 0 12px"><b>Kế hoạch đào tạo:</b> ${plan.length ? text(plan.join('; ')) : 'chưa lập'}.</p>
  ${table(
    ['STT', 'Họ và tên', 'Năm sinh', 'Số căn cước', 'Nơi cư trú', 'Giấy khám sức khoẻ', 'GPLX đã có', 'Ghi chú'],
    students.map((s, index) => [
      index + 1,
      s.full_name,
      s.birth_year,
      full ? s.cccd_number : maskStudentIdentity(s.cccd_number),
      full ? s.address : '●●●',
      s.health_check_date ? fmtDate(s.health_check_date) : 'Thiếu',
      s.existing_license_class,
      s.missing?.length ? `Thiếu: ${missingLabels(s.missing)}` : '',
    ]),
    'Khoá chưa có học viên.',
  )}
  <p style="margin:16px 0 8px"><b>Danh sách giáo viên tham gia khoá (${instructors.length})</b></p>
  ${table(
    ['STT', 'Giáo viên', 'Loại', 'Hạng', 'Xe tập lái', 'Hạn giấy chứng nhận'],
    instructors.map((i, index) => [
      index + 1,
      i.full_name,
      INSTRUCTOR_TYPE_LABELS[i.instructor_type ?? ''] ?? '—',
      i.license_class,
      i.vehicle_plate,
      i.cert_expires_at ? fmtDate(i.cert_expires_at) : '',
    ]),
    'Chưa phân công giáo viên.',
  )}
  <div style="margin:24px 0 72px auto;width:240px;text-align:center"><b>GIÁM ĐỐC</b><br><i>(Ký tên, đóng dấu)</i></div>
</div>`;
}
