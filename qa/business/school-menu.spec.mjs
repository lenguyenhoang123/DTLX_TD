import { test, expect } from '@playwright/test';
import { schoolRoles, referenceLabels } from '../../tests/unit/auth/customer-school-reference.ts';

const origins = new Set(['http://localhost:5174', 'http://localhost:8082', 'http://127.0.0.1:5174', 'http://127.0.0.1:8082']);
const authWrites = new Set(['/api/v1/auth/login', '/api/v1/auth/refresh', '/api/v1/auth/logout']);
const clean = (s) => s.normalize('NFC').replace(/[–—]/g, '-').replace(/oá/g, 'óa').replace(/oà/g, 'òa').trim().toLocaleLowerCase('vi');
test.describe.configure({ mode: 'default' });
test.beforeEach(async ({ context }) => {
  // No requests outside the documented scratch origins. No business mutations.
  await context.route('**/*', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    if (!origins.has(url.origin)) return route.abort();
    const method = request.method();
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method) &&
        !(method === 'POST' && url.port === '8082' && authWrites.has(url.pathname))) {
      return route.abort();
    }
    // Reject redirects to unapproved origins; do not follow them in the proxy.
    const response = await route.fetch({ maxRedirects: 0 });
    if (response.status() >= 300 && response.status() < 400 && response.headers().location) {
      const target = new URL(response.headers().location, url);
      if (!origins.has(target.origin)) return route.abort();
    }
    return route.fulfill({ response });
  });
});
async function loginSchoolRole(page, fixture) {
    const password = process.env['DTLX_QA_PASSWORD_' + fixture.role];
    if (!password) throw new Error('BLOCKED: missing private QA credential for ' + fixture.role);
    await page.goto('/login');
    await page.locator('#username').fill(fixture.account);
    // Never include secrets in exception messages or artifacts.
    try { await page.locator('#password').fill(password); }
    catch { throw new Error('BLOCKED: unable to populate password field'); }
    const metaPromise = page.waitForResponse((r) => {
      const u = new URL(r.url());
      return origins.has(u.origin) && u.port === '8082' && u.pathname === '/api/v1/meta/organization' && r.request().method() === 'GET';
    }, { timeout: 20000 });
    try {
      await page.locator('form button[type=submit]').click();
    } catch {
      await metaPromise.catch(() => undefined);
      throw new Error('BLOCKED: unable to submit QA login');
    }
    const meta = await metaPromise.catch(() => null);
    if (!meta || !meta.ok()) throw new Error('BLOCKED: no successful scratch org metadata; check login, first password change or server readiness');
    const body = await meta.json();
    const model = body.data;
    expect(model?.org_model).toBe('SCHOOL_ATTACHED');
    expect(model?.current_user?.role).toBe(fixture.role);
    expect([...(model?.active_roles ?? [])].sort()).toEqual(schoolRoles.map((x) => x.role).sort());
}

for (const fixture of schoolRoles) {
  test('CN-A04 / BQA-MENU ' + fixture.role, async ({ page }) => {
    await loginSchoolRole(page, fixture);
    const nav = page.locator('.ops-nav-link');
    const expected = fixture.menu.map((id) => clean(referenceLabels[id]));
    await expect.poll(async () => (await nav.evaluateAll((links) => links.map((link) => link.getAttribute('title') ?? ''))).map(clean)).toEqual(expected);
    const links = await nav.evaluateAll((items) => items.map((item) => item.getAttribute('href') ?? ''));
    expect(links.filter((href) => href.includes('pending-'))).toEqual([]);
    const first = links[0];
    expect(first, 'First menu must have a real route').toBeTruthy();
    await expect.poll(() => new URL(page.url()).pathname).toBe(new URL(first, page.url()).pathname);
    if (['BOARD_CHAIRMAN','BOARD_MEMBER'].includes(fixture.role)) {
      await expect(page).toHaveURL(/\/school-council(?:\?|$)/);
      await expect(nav.filter({hasText:'Nghị quyết'})).toHaveCount(0);
    }
  });
}

// Independent structural acceptance anchors from customer HTML and PDF §7.
// Each priority role/menu pair gets its own case. These assertions deliberately
// expose missing screens; they do not establish pixel fidelity or write-flow UAT.
const screenAnchors = {
  hdtruong: ['Chỉ số giám sát Trung tâm Đào tạo lái xe','Chức năng, nhiệm vụ','Thành viên','Nghị quyết và theo dõi thực hiện'],
  cocau: ['Cơ cấu tổ chức','RACI','Nhân sự chủ chốt'],
  hdqt: ['Doanh thu năm','Chi phí năm','Thu hộ đã thu','Ngân sách cần chú ý','Hoạt động (số tổng hợp'],
  bcthisinh: ['Danh sách tổng hợp','Kết quả sát hạch','Tiến độ đào tạo','Thống kê'],
  baocao: ['BÁO CÁO THU CHI','I. Doanh thu','II. Chi phí','III. Chênh lệch thu','IV. Tiền thu hộ đã thu','V. Tiền thu hộ đã nộp lại'],
  luuluong: ['Phân bổ lưu lượng','Giáo viên','Xe','Phần lẻ'],
  ngansach: ['Ngân sách','Dự toán','Thực hiện','Tình trạng'],
  bgh: ['Ban Giám hiệu','Việc chờ Ban Giám hiệu','Thành viên và phân công','Giao việc cho Trung tâm Đào tạo lái xe'],
  trungtam: ['Điều hành Trung tâm Đào tạo lái xe','Ban Giám đốc trung tâm','Bộ phận tuyển sinh','Bộ phận hồ sơ','Bộ phận giáo viên','Bộ phận thi'],
  tongquan: ['Tổng quan','Lưu lượng','Cảnh báo'],
  duyetchi: ['Duyệt chi','Cấp duyệt','Tình trạng'],
  hosoonline: ['Hồ sơ online','Chờ xử lý','Đang xem xét','Chờ thí sinh bổ sung','Đã duyệt','Đã tiếp nhận','Từ chối','PM nghiệp vụ'],
  khoahoc: ['Báo cáo 1','Kế hoạch đào tạo','Tỷ lệ đỗ'],
  lichhoc: ['Thời khoá biểu','Ngày','Tuần','Tháng','Phân công giáo viên'],
  sathach: ['Kỳ sát hạch'],
  xetxe: ['Xét xe','Giấy phép','Đăng kiểm'],
  nhatky: ['Nhật ký','Thời gian','Hành động'],
  vanban: ['Văn bản & giải đáp','Mốc phải chuẩn bị','Văn bản đang áp dụng','Vướng mắc thường gặp'],
  quytrinh: ['Quy trình khoá học','Theo khoá','Việc của từng bước'],
  canhbao: ['Cảnh báo hồ sơ','Hết hạn sức khoẻ','Vi phạm','Vắng thi','Quá hạn bảo lưu'],
  hocvien: ['Học viên','Khoá','Nhà đầu tư','Bước','LT trực tuyến','DAT','Tốt nghiệp','Còn phải thi'],
  giotap: ['Giờ tập sân sát hạch','Giáo viên','Trạng thái'],
  phieunop: ['Phiếu nộp hồ sơ','Nhà đầu tư','Phải thu','Đã thu'],
  ketnoi: ['Nhập và kết nối dữ liệu','Kết nối tự động'],
};
for (const fixture of schoolRoles.filter((r) => r.priority)) {
  for (const id of fixture.menu) {
    test('FIDELITY V3 / ' + fixture.role + ' / #' + id, async ({ page }) => {
      await loginSchoolRole(page, fixture);
      const nav = page.locator('.ops-nav-link');
      const expected = clean(referenceLabels[id]);
      await expect.poll(async () => (await nav.evaluateAll((links) => links.map((link) => link.getAttribute('title') ?? ''))).map(clean)).toContain(expected);
      const labels = await nav.evaluateAll((links) => links.map((link) => link.getAttribute('title') ?? ''));
      await nav.nth(labels.map(clean).indexOf(expected)).click();
      const main = page.locator('main.ops-main');
      await expect(main).toBeVisible();
      const anchors = screenAnchors[id];
      expect(anchors?.length, 'Missing independent customer-screen oracle for #' + id).toBeGreaterThan(0);
      for (const anchor of anchors) {
        await expect.poll(async () => clean(await main.innerText()), { message: 'Missing reference element: ' + anchor }).toContain(clean(anchor));
      }
      if (id === 'bcthisinh' && ['BOARD_CHAIRMAN','BOARD_MEMBER'].includes(fixture.role)) {
        await expect(main.getByRole('tab', { name: 'Phiếu thí sinh' })).toHaveCount(0);
      }
    });
  }
}
