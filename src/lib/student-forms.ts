import { escapeHtml, type IntakePrintData } from '@/lib/print';
import { maskStudentIdentity } from '@/lib/mask-student-identity';

/** Dữ liệu thêm cho phiếu học viên, đề nghị sát hạch, xác nhận hoàn thành. */
export interface StudentFormData extends IntakePrintData {
  gender?: string | null;
  cccd_issued_at?: string | null;
  cccd_issued_place?: string | null;
  course_start_date?: string | null;
  course_end_date?: string | null;
  existing_license_no?: string | null;
  existing_license_class?: string | null;
}

const dots = (n: number) => '.'.repeat(n);
const text = (value: string | number | null | undefined, blank = 30) =>
  value ? `<b>${escapeHtml(String(value))}</b>` : dots(blank);
const date = (value?: string | null) => (value ? value.slice(0, 10).split('-').reverse().join('/') : dots(16));
const HEADER = `<div style="text-align:center"><b>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</b><br><b>Độc lập – Tự do – Hạnh phúc</b></div>`;

function page(body: string): string {
  return `<div class="print-page" style="font-family:'Times New Roman',serif;font-size:14px;line-height:1.7">${body}</div>`;
}
const title = (value: string) =>
  `<h3 style="margin:18px 0 10px;text-align:center;font-size:17px;font-weight:700">${value}</h3>`;
function signature(role: string, hint = '(Ký và ghi rõ họ, tên)'): string {
  const now = new Date();
  return `<div style="margin:24px 0 72px auto;width:300px;text-align:center"><i>Ngày ${now.getDate()} tháng ${now.getMonth() + 1} năm ${now.getFullYear()}</i><br><b>${role}</b><br><i>${hint}</i></div>`;
}
const identity = (d: StudentFormData) => (d.cccd_number ? maskStudentIdentity(d.cccd_number) : '');
const name = (d: StudentFormData) => text(d.full_name?.toLocaleUpperCase('vi-VN'), 50);
const course = (d: StudentFormData) => d.course_name || d.course_code;

export function studentProfileFormHtml(d: StudentFormData): string {
  return page(`<div style="display:flex;justify-content:space-between">${text(d.center_name)}<span>Số: ${text(d.student_code, 12)}</span></div>
  ${title('PHIẾU HỌC VIÊN')}
  <p><b>I. Thông tin học viên</b></p>
  <p>1. Họ và tên: ${name(d)} &nbsp; Nam, Nữ: ${text(d.gender, 12)}</p>
  <p>2. Năm sinh: ${text(d.birth_year, 12)} &nbsp; Số CCCD: ${text(identity(d))}</p>
  <p>3. Nơi thường trú: ${text(d.address, 90)}</p>
  <p>4. Nghề nghiệp, nơi làm việc: ${dots(50)} Điện thoại: ${text(d.phone ? maskStudentIdentity(d.phone) : '', 20)}</p>
  <p>5. Khi cần báo tin cho: ${dots(90)}</p>
  <p><b>II. Thông tin khoá học</b></p>
  <p>Đào tạo lái xe hạng: ${text(d.license_class, 10)} &nbsp; Khoá: ${text(course(d))}</p>
  <p>Thời gian: từ ${date(d.course_start_date)} đến dự kiến ${date(d.course_end_date)}</p>
  <p>Địa điểm đào tạo: ${text(d.center_name, 60)}</p>
  ${signature('HỌC VIÊN KHAI')}`);
}

export function examRequestFormHtml(d: StudentFormData): string {
  return page(`${HEADER}${title('ĐỀ NGHỊ SÁT HẠCH ĐỂ CẤP GIẤY PHÉP LÁI XE')}
  <p style="text-align:center">Kính gửi: Phòng Cảnh sát giao thông</p>
  <p>Tôi là: ${name(d)}</p>
  <p>Năm sinh: ${text(d.birth_year, 12)} &nbsp; Quốc tịch: Việt Nam</p>
  <p>Số căn cước công dân hoặc căn cước: ${text(identity(d))} &nbsp; Ngày cấp: ${date(d.cccd_issued_at)} Nơi cấp: ${text(d.cccd_issued_place, 24)}</p>
  <p>Đã có giấy phép lái xe số: ${text(d.existing_license_no)} &nbsp; hạng ${text(d.existing_license_class, 8)}</p>
  <p>Đã hoàn thành nội dung chương trình đào tạo lái xe hạng ${text(d.license_class, 8)} tại ${text(d.center_name, 50)} (khoá ${text(course(d), 16)}).</p>
  <p>Đề nghị cho tôi được dự sát hạch để cấp giấy phép lái xe hạng: ${text(d.license_class, 8)}</p>
  <p>Vi phạm hành chính trong lĩnh vực giao thông đường bộ: có ☐ &nbsp; không ☐</p>
  <p>Tôi xin cam đoan những điều ghi trên là đúng sự thật, nếu sai tôi xin hoàn toàn chịu trách nhiệm.</p>
  ${signature('NGƯỜI ĐỀ NGHỊ')}`);
}

export function completionFormHtml(d: StudentFormData): string {
  return page(`${HEADER}${title('GIẤY XÁC NHẬN HOÀN THÀNH KHOÁ ĐÀO TẠO LÁI XE')}
  <p style="text-align:center">${text(d.center_name, 50)}<br>Số: ${dots(12)}</p>
  <p>Xác nhận ông (bà): ${name(d)} &nbsp; năm sinh: ${text(d.birth_year, 12)}</p>
  <p>Số định danh: ${text(identity(d))}</p>
  <p>Đã hoàn thành chương trình đào tạo lái xe hạng ${text(d.license_class, 8)} (khoá ${text(course(d), 16)})</p>
  <p>Thời gian học: từ ngày ${date(d.course_start_date)} đến ngày ${date(d.course_end_date)}</p>
  <p>Tại: ${text(d.center_name, 60)}</p>
  ${signature('GIÁM ĐỐC TRUNG TÂM', '(Ký tên, đóng dấu)')}`);
}
