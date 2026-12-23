import { maskStudentIdentity } from '@/lib/mask-student-identity';
/**
 * Shared print layout — HDSD "In" trên các trang danh sách/biểu mẫu.
 * Render HTML vào #dtlx-print-host ẩn, chờ ảnh tải xong rồi gọi
 * window.print() — sidebar/header ẩn nhờ body>*:not(#host).
 * Print preview = hộp thoại in của trình duyệt.
 */

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function preloadImages(host: HTMLElement) {
  const imgs = Array.from(host.querySelectorAll('img'));
  await Promise.all(
    imgs.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete) {
            resolve();
            return;
          }
          img.onload = () => resolve();
          img.onerror = () => resolve();
        }),
    ),
  );
}

/** In 1+ trang `.print-page` (page-break giữa các trang, trang cuối không break). */
export async function printPages(html: string) {
  const host = document.createElement('div');
  host.id = 'dtlx-print-host';
  host.innerHTML = html;
  const style = document.createElement('style');
  style.textContent = [
    '#dtlx-print-host{display:none}',
    '@media print{body>*:not(#dtlx-print-host){display:none!important}',
    '#dtlx-print-host{display:block!important}}',
    '.print-page{page-break-after:always;padding:24px;font-family:sans-serif}',
    '.print-page:last-child{page-break-after:auto}',
    '.print-table{border-collapse:collapse;width:100%;font-size:12px}',
    '.print-table th,.print-table td{border:1px solid #999;padding:4px 8px;text-align:left;vertical-align:top}',
    '.print-table th{background:#eee}',
    '.print-meta{color:#555;font-size:12px;margin:0 0 12px}',
  ].join('\n');
  document.body.appendChild(style);
  document.body.appendChild(host);
  await preloadImages(host);
  window.print();
  document.body.removeChild(host);
  document.body.removeChild(style);
}

export interface PrintTableOptions {
  /** Tiêu đề đầu trang. */
  title: string;
  /** Dòng phụ (đơn vị, ngày lọc, phạm vi dữ liệu…). */
  subtitle?: string;
  headers: readonly string[];
  rows: readonly (string | number | null | undefined)[][];
  /** Nhãn "bản in nội bộ" — chỉ nhét khi phôi chưa xác nhận. */
  draftNote?: string;
}

/**
 * In danh sách dạng bảng — một trang in, bảng tự ngắt trang theo
 * trình duyệt (thead lặp lại trên mỗi trang in).
 */
export function printTableHtml(o: PrintTableOptions): string {
  const head = o.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('');
  const body = o.rows
    .map(
      (r) =>
        '<tr>' +
        r
          .map((c) => `<td>${escapeHtml(c === null || c === undefined ? '' : String(c))}</td>`)
          .join('') +
        '</tr>',
    )
    .join('');
  const draft = o.draftNote
    ? `<p class="print-meta"><i>${escapeHtml(o.draftNote)}</i></p>`
    : '';
  const sub = o.subtitle ? `<p class="print-meta">${escapeHtml(o.subtitle)}</p>` : '';
  return `<div class="print-page">
  <h2 style="margin:0 0 4px;font-size:18px">${escapeHtml(o.title)}</h2>
  ${sub}${draft}
  <table class="print-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>
</div>`;
}

/** Dữ liệu thẻ học viên đi đường trường — map từ CertPrintView. */
export interface StudentCardData {
  full_name?: string;
  student_code?: string;
  license_class?: string;
  cccd_number?: string | null;
}

/**
 * Thẻ học viên (HDSD §16 — "in thẻ học viên đi đường trường").
 * Luôn kèm nhãn bản in nội bộ — không giả lập mẫu thẻ chính thức,
 * không cấp số/dấu/chữ ký.
 */
export function studentCardPageHtml(d: StudentCardData, photoUrl?: string): string {
  const img = photoUrl
    ? `<img src="${escapeHtml(photoUrl)}" style="width:90px;height:120px;object-fit:cover;border:1px solid #ccc" alt=""/>`
    : `<div style="width:90px;height:120px;border:1px dashed #999;display:flex;align-items:center;justify-content:center;color:#999;font-size:10px">Chưa có ảnh</div>`;
  return `<div class="print-page">
  <p style="margin:0 0 12px;color:#666">Bản in nội bộ — chưa phải mẫu thẻ học viên chính thức</p>
  <div style="display:flex;gap:16px;border:1px solid #999;padding:16px;width:340px">
    ${img}
    <div style="font-size:14px;line-height:1.7">
      <div><b>${escapeHtml(d.full_name ?? '')}</b></div>
      <div>Mã HV: ${escapeHtml(d.student_code ?? '')}</div>
      <div>Hạng: ${escapeHtml(d.license_class ?? '—')}</div>
      <div>CCCD: ${escapeHtml(maskStudentIdentity(d.cccd_number))}</div>
    </div>
  </div>
</div>`;
}

/** Xuất thẻ học viên đi đường trường thành file ảnh PNG (680x420) — V4 II.6 / II.11. */
export async function downloadStudentCardPng(
  d: StudentCardData & { center_name?: string; course_code?: string },
  photoUrl?: string,
): Promise<void> {
  const canvas = document.createElement('canvas');
  canvas.width = 680;
  canvas.height = 420;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Trình duyệt không hỗ trợ vẽ thẻ PNG');

  // Nền thẻ & khung viền
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 680, 420);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 660, 400);

  // Thanh tiêu đề trên cùng
  ctx.fillStyle = '#0f4c81';
  ctx.fillRect(12, 12, 656, 74);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText((d.center_name || 'TRUNG TÂM ĐÀO TẠO & SÁT HẠCH LÁI XE').toUpperCase(), 28, 42);
  ctx.font = 'bold 16px sans-serif';
  ctx.fillStyle = '#bae6fd';
  ctx.fillText('THẺ HỌC VIÊN THỰC HÀNH LÁI XE (BẢN LƯU NỘI BỘ)', 28, 68);

  // Khung ảnh 3x4
  const px = 32;
  const py = 110;
  const pw = 165;
  const ph = 220;
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.strokeRect(px, py, pw, ph);

  let drewPhoto = false;
  if (photoUrl) {
    try {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.crossOrigin = 'anonymous';
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('img load error'));
        el.src = photoUrl;
      });
      ctx.drawImage(img, px + 2, py + 2, pw - 4, ph - 4);
      drewPhoto = true;
    } catch {
      drewPhoto = false;
    }
  }
  if (!drewPhoto) {
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(px + 2, py + 2, pw - 4, ph - 4);
    ctx.fillStyle = '#64748b';
    ctx.font = '14px sans-serif';
    ctx.fillText('Ảnh 3x4', px + 54, py + 114);
  }

  // Thông tin học viên
  const tx = 224;
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText((d.full_name || '—').slice(0, 28), tx, 145);

  const lines: [string, string][] = [
    ['Mã học viên:', d.student_code || '—'],
    ['Hạng đào tạo:', d.license_class || '—'],
    ['Khóa học:', d.course_code || '—'],
    ['Số CCCD:', maskStudentIdentity(d.cccd_number)],
  ];
  let y = 192;
  for (const [label, val] of lines) {
    ctx.fillStyle = '#475569';
    ctx.font = '18px sans-serif';
    ctx.fillText(label, tx, y);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 19px sans-serif';
    ctx.fillText(val, tx + 135, y);
    y += 40;
  }

  ctx.fillStyle = '#64748b';
  ctx.font = 'italic 13px sans-serif';
  ctx.fillText(
    'Xuất trình thẻ khi học thực hành trên sân tập và đường trường.',
    32,
    382,
  );

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png'),
  );
  if (!blob) throw new Error('Không xuất được tệp PNG');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `the-hoc-vien-${(d.student_code || 'hv').replace(/[^a-zA-Z0-9_-]/g, '_')}.png`;
  a.click();
  URL.revokeObjectURL(url);
}

// ==================== Biểu mẫu tiếp nhận hồ sơ (V4 II.6 / IV.2) ====================

export interface IntakePrintData {
  student_code?: string;
  full_name?: string;
  cccd_number?: string | null;
  birth_year?: number | null;
  phone?: string | null;
  address?: string | null;
  course_code?: string;
  course_name?: string;
  license_class?: string;
  health_check_date?: string | null;
  center_name?: string;
  center_address?: string;
  center_phone?: string;
}

function legalHeaderHtml(centerName?: string): string {
  return `<div style="display:flex;justify-content:space-between;margin-bottom:16px;font-size:13px;line-height:1.5">
    <div style="text-align:center">
      <b>${escapeHtml(centerName || 'TRUNG TÂM ĐÀO TẠO LÁI XE')}</b><br/>
      <span>PHÒNG ĐÀO TẠO &amp; HỒ SƠ</span>
      <hr style="width:90px;border:0;border-top:1px solid #333;margin:4px auto"/>
    </div>
    <div style="text-align:center">
      <b>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</b><br/>
      <b>Độc lập - Tự do - Hạnh phúc</b>
      <hr style="width:140px;border:0;border-top:1px solid #333;margin:4px auto"/>
    </div>
  </div>`;
}

/** 1. Đơn đề nghị học, sát hạch để cấp giấy phép lái xe. */
export function applicationFormHtml(d: IntakePrintData): string {
  const today = new Date();
  const dateLine = `Ngày ${today.getDate()} tháng ${today.getMonth() + 1} năm ${today.getFullYear()}`;
  return `<div class="print-page" style="font-family:'Times New Roman',serif;font-size:14px;line-height:1.65">
    <p class="print-meta"><i>Bản in nội bộ từ hồ sơ ĐTLX 360 — Mã HV: ${escapeHtml(d.student_code ?? '—')}</i></p>
    ${legalHeaderHtml(d.center_name)}
    <div style="display:flex;justify-content:space-between;align-items:flex-start;margin:12px 0 16px">
      <div style="width:90px;height:120px;border:1px dashed #666;display:flex;align-items:center;justify-content:center;font-size:11px;color:#666;text-align:center">Ảnh<br/>3x4 cm</div>
      <div style="flex:1;text-align:center;padding:0 16px">
        <h2 style="margin:8px 0 4px;font-size:17px">ĐƠN ĐỀ NGHỊ HỌC, SÁT HẠCH ĐỂ CẤP GIẤY PHÉP LÁI XE</h2>
        <div>Kính gửi: <b>${escapeHtml(d.center_name || 'Trung tâm Đào tạo và Sát hạch Lái xe')}</b></div>
      </div>
      <div style="width:90px"></div>
    </div>
    <p>Tôi tên là: <b>${escapeHtml(d.full_name ?? '................................................')}</b> &nbsp;&nbsp; Năm sinh: <b>${escapeHtml(d.birth_year ? String(d.birth_year) : '............')}</b></p>
    <p>Nơi đăng ký cư trú: ${escapeHtml(d.address || '...........................................................................................')}</p>
    <p>Số CCCD / Định danh cá nhân: <b>${escapeHtml(d.cccd_number ? maskStudentIdentity(d.cccd_number) : '..............................')}</b> &nbsp;&nbsp; Điện thoại: <b>${escapeHtml(d.phone ? maskStudentIdentity(d.phone) : '......................')}</b></p>
    <p>Giấy khám sức khỏe của người lái xe ngày: <b>${escapeHtml(d.health_check_date ? d.health_check_date.slice(0, 10) : '..../..../20....')}</b></p>
    <p>Đề nghị cho tôi được học và dự sát hạch để cấp giấy phép lái xe hạng: <b>${escapeHtml(d.license_class || '......')}</b> (Khóa: <b>${escapeHtml(d.course_code || '............')}</b>).</p>
    <p>Hình thức đăng ký nhận kết quả: [ &nbsp; ] Trực tiếp tại Trung tâm &nbsp;&nbsp;&nbsp; [ &nbsp; ] Qua dịch vụ bưu chính.</p>
    <p>Tôi xin cam đoan những điều ghi trên là đúng sự thật, nếu sai tôi xin hoàn toàn chịu trách nhiệm trước pháp luật.</p>
    <div style="display:flex;justify-content:space-between;margin-top:28px;text-align:center">
      <div style="width:45%">
        <b>CÁN BỘ TIẾP NHẬN HỒ SƠ</b><br/>
        <i>(Ký, ghi rõ họ tên)</i>
      </div>
      <div style="width:45%">
        <i>${escapeHtml(dateLine)}</i><br/>
        <b>NGƯỜI LÀM ĐƠN</b><br/>
        <i>(Ký, ghi rõ họ tên)</i><br/><br/><br/><br/>
        <b>${escapeHtml(d.full_name ?? '')}</b>
      </div>
    </div>
  </div>`;
}

/** 2. Bản cam kết học viên đào tạo lái xe. */
export function commitmentFormHtml(d: IntakePrintData): string {
  const today = new Date();
  const dateLine = `Ngày ${today.getDate()} tháng ${today.getMonth() + 1} năm ${today.getFullYear()}`;
  return `<div class="print-page" style="font-family:'Times New Roman',serif;font-size:14px;line-height:1.65">
    <p class="print-meta"><i>Bản in nội bộ từ hồ sơ ĐTLX 360 — Mã HV: ${escapeHtml(d.student_code ?? '—')}</i></p>
    ${legalHeaderHtml(d.center_name)}
    <h2 style="text-align:center;margin:16px 0 12px;font-size:17px">BẢN CAM KẾT CỦA HỌC VIÊN HỌC LÁI XE</h2>
    <p>Họ và tên học viên: <b>${escapeHtml(d.full_name ?? '................................................')}</b> &nbsp;&nbsp; Mã HV: <b>${escapeHtml(d.student_code ?? '............')}</b></p>
    <p>Số CCCD: <b>${escapeHtml(d.cccd_number ? maskStudentIdentity(d.cccd_number) : '..............................')}</b> &nbsp;&nbsp; Điện thoại: <b>${escapeHtml(d.phone ? maskStudentIdentity(d.phone) : '......................')}</b></p>
    <p>Địa chỉ: ${escapeHtml(d.address || '...................................................................................................')}</p>
    <p>Đăng ký theo học khóa: <b>${escapeHtml(d.course_code || '............')}</b> — Hạng GPLX: <b>${escapeHtml(d.license_class || '......')}</b> tại <b>${escapeHtml(d.center_name || 'Trung tâm Đào tạo Lái xe')}</b>.</p>
    <p><b>Tôi xin cam kết thực hiện nghiêm túc các nội dung sau:</b></p>
    <ol style="margin:6px 0 12px 20px;padding:0">
      <li>Cung cấp trung thực hồ sơ cá nhân, giấy khám sức khỏe và thông tin giấy phép lái xe hiện có (nếu có); không đang trong thời gian bị tước quyền sử dụng GPLX.</li>
      <li>Tham dự đầy đủ chương trình học Lý thuyết, Cabin mô phỏng, thực hành sân tập và đường trường có thiết bị giám sát thời gian và quãng đường (DAT) đúng định mức quy định.</li>
      <li>Tuyệt đối chấp hành hướng dẫn an toàn của giáo viên bảo trợ tay lái, không tự ý điều khiển xe tập lái khi không có giáo viên ngồi bảo trợ và không sử dụng rượu, bia, chất kích thích khi học lái xe.</li>
      <li>Hoàn thành nghĩa vụ học phí và lệ phí thi tốt nghiệp, lệ phí sát hạch đúng thời hạn thông báo.</li>
    </ol>
    <p>Nếu vi phạm các nội dung cam kết trên, tôi xin hoàn toàn chịu trách nhiệm theo nội quy của Trung tâm và quy định của pháp luật.</p>
    <div style="display:flex;justify-content:flex-end;margin-top:28px;text-align:center">
      <div style="width:50%">
        <i>${escapeHtml(dateLine)}</i><br/>
        <b>HỌC VIÊN CAM KẾT</b><br/>
        <i>(Ký, ghi rõ họ tên)</i><br/><br/><br/><br/>
        <b>${escapeHtml(d.full_name ?? '')}</b>
      </div>
    </div>
  </div>`;
}

/** 3. Hợp đồng đào tạo lái xe cơ giới đường bộ. */
export function trainingContractHtml(d: IntakePrintData): string {
  const today = new Date();
  const dateLine = `Ngày ${today.getDate()} tháng ${today.getMonth() + 1} năm ${today.getFullYear()}`;
  return `<div class="print-page" style="font-family:'Times New Roman',serif;font-size:13.5px;line-height:1.6">
    <p class="print-meta"><i>Bản in nội bộ từ hồ sơ ĐTLX 360 — Số tham chiếu: HĐ-${escapeHtml(d.student_code ?? '000')}</i></p>
    ${legalHeaderHtml(d.center_name)}
    <h2 style="text-align:center;margin:12px 0 4px;font-size:17px">HỢP ĐỒNG ĐÀO TẠO LÁI XE CƠ GIỚI ĐƯỜNG BỘ</h2>
    <p style="text-align:center;margin:0 0 14px"><i>Số: ${escapeHtml(d.student_code ?? '......')}/HĐĐT-${today.getFullYear()}</i></p>
    <p><i>Hôm nay, ${escapeHtml(dateLine.toLowerCase())}, chúng tôi gồm có:</i></p>
    <p><b>BÊN A (CƠ SỞ ĐÀO TẠO): ${escapeHtml(d.center_name || 'TRUNG TÂM ĐÀO TẠO VÀ SÁT HẠCH LÁI XE')}</b><br/>
    Địa chỉ: ${escapeHtml(d.center_address || '..........................................................................................')}<br/>
    Điện thoại: ${escapeHtml(d.center_phone || '....................................')}</p>
    <p><b>BÊN B (NGƯỜI HỌC LÁI XE): ${escapeHtml(d.full_name ?? '................................................')}</b><br/>
    Năm sinh: ${escapeHtml(d.birth_year ? String(d.birth_year) : '............')} &nbsp;&nbsp; Số CCCD: <b>${escapeHtml(d.cccd_number ? maskStudentIdentity(d.cccd_number) : '..............................')}</b> &nbsp;&nbsp; Điện thoại: ${escapeHtml(d.phone ? maskStudentIdentity(d.phone) : '......................')}<br/>
    Địa chỉ cư trú: ${escapeHtml(d.address || '..........................................................................................')}</p>
    <p><b>Điều 1. Nội dung đào tạo:</b> Bên A nhận đào tạo lái xe cơ giới đường bộ hạng <b>${escapeHtml(d.license_class || '......')}</b> thuộc khóa <b>${escapeHtml(d.course_code || '............')}</b> (${escapeHtml(d.course_name || '')}) cho Bên B theo đúng chương trình, định mức giờ lý thuyết, mô phỏng Cabin và quãng đường thực hành DAT hiện hành.</p>
    <p><b>Điều 2. Quyền và nghĩa vụ của Bên A:</b> Bố trí giáo viên, xe tập lái có giấy phép hợp lệ, thiết bị Cabin và DAT hoạt động ổn định; tổ chức kiểm tra cấp chứng chỉ sơ cấp/tốt nghiệp khi Bên B hoàn thành đủ điều kiện chương trình học.</p>
    <p><b>Điều 3. Quyền và nghĩa vụ của Bên B:</b> Nộp đủ hồ sơ hợp lệ và học phí theo quy định; tham gia học đúng lịch, tuân thủ tuyệt đối quy tắc an toàn giao thông và hướng dẫn của giáo viên thực hành.</p>
    <p><b>Điều 4. Điều khoản chung:</b> Hợp đồng có hiệu lực kể từ ngày ký và tự động thanh lý sau khi Bên B hoàn thành khóa đào tạo và nhận chứng chỉ tốt nghiệp. Hợp đồng được lập thành 02 bản có giá trị như nhau, mỗi bên giữ 01 bản.</p>
    <div style="display:flex;justify-content:space-between;margin-top:24px;text-align:center">
      <div style="width:45%">
        <b>ĐẠI DIỆN BÊN A</b><br/>
        <i>(Ký, đóng dấu và ghi rõ họ tên)</i>
      </div>
      <div style="width:45%">
        <b>ĐẠI DIỆN BÊN B</b><br/>
        <i>(Ký, ghi rõ họ tên)</i><br/><br/><br/><br/>
        <b>${escapeHtml(d.full_name ?? '')}</b>
      </div>
    </div>
  </div>`;
}
