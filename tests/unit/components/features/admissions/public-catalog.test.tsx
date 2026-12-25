import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { PUBLIC_ADMISSION_CATALOG_KEY, type ApiPublicAdmissionCatalog } from '@/api/admissions';
import AdmissionsPage from '@/components/features/admissions/AdmissionsPage';
import { BRAND } from '@/configs/brand';
import { publicPhoneLink, splitPublicPhones } from '@/lib/public-center';
import LoginPage from '@/pages/auth/LoginPage';

const catalog = {
  center: {},
  campuses: [],
  classes: [],
  doc_slots: [],
  max_upload_mb: 100,
  programs: [],
  courses: [
    { id: 'past', name: 'Khoá trước', code: 'B-TRUOC', license_class: 'B', start_date: '2000-01-01', enrolled_count: 1, is_open: false },
    { id: 'next', name: 'Khoá sau', code: 'B-SAU', license_class: 'B', start_date: '2099-01-01', enrolled_count: 0, is_open: true },
  ],
} satisfies ApiPublicAdmissionCatalog;

function render(path: '/login' | '/tuyen-sinh', data?: ApiPublicAdmissionCatalog) {
  const client = new QueryClient();
  if (data) client.setQueryData(PUBLIC_ADMISSION_CATALOG_KEY, { data });
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <StaticRouter location={path}>
        {path === '/login' ? <LoginPage /> : <AdmissionsPage />}
      </StaticRouter>
    </QueryClientProvider>,
  );
}

const sampleCenterCatalog = {
  ...catalog,
  center: {
    name: '',
    center_name: 'Trung tâm Đào tạo và Sát hạch lái xe – Trường Cao đẳng Long An',
    parent_org: 'Trường Cao đẳng Long An',
    slogan: 'Tận tâm – Tin tưởng – Thực tài',
    admission_phones: '02723 641 313 · 02723 871 242',
    hotline_primary: '0393 121 280',
    address: 'Số 740 đường Đỗ Trình Thoại, Phường Long An, tỉnh Tây Ninh',
  },
} satisfies ApiPublicAdmissionCatalog;

const configuredCenterCatalog = {
  ...catalog,
  center: {
    name: 'Trung tâm dạy nghề Bình Minh',
    center_name: 'Trung tâm dạy nghề Bình Minh',
    parent_org: 'Công ty Bình Minh',
    slogan: 'Học thật, lái vững',
    admission_phones: '0901 234 567 · +84 901 234 568',
    hotline_primary: '0901 234 567',
    address: 'Số 1 đường Bình Minh, phường An Lạc',
  },
} satisfies ApiPublicAdmissionCatalog;

function bannerAndFooter(html: string, path: '/login' | '/tuyen-sinh') {
  const bannerStart = html.indexOf('bg-primary-dark');
  const contentMarker = path === '/login'
    ? 'max-w-[1180px] px-5 pb-7'
    : 'max-w-[1100px] px-4 py-[18px]';
  const bannerEnd = html.indexOf(contentMarker, bannerStart);
  const footerStart = html.indexOf('<footer');
  return html.slice(bannerStart, bannerEnd) + html.slice(footerStart);
}

function h1Count(html: string) {
  return (html.match(/<h1(?:\s|>)/g) || []).length;
}

describe('Danh mục tuyển sinh công khai', () => {
  it('hiện năm chương trình và áp dụng định mức đã lưu', () => {
    const html = render('/login', catalog);
    for (const name of ['B số sàn', 'B số tự động', 'C1', 'Mô tô A1', 'Mô tô A']) {
      expect(html).toContain(`>${name}</b>`);
    }
    expect(html).toContain('Không quá 10 ngày · 12 giờ');
    expect(html).toContain('Không quá 10 ngày · 32 giờ');
    const configured = render('/login', {
      ...catalog,
      training_programs: { '': { A1: { total_hours: 15, theory_hours: 10, practice_hours: 5 } } },
    });
    expect(configured).toContain('Không quá 10 ngày · 15 giờ');
    expect(configured).toContain('Lý thuyết 10 giờ · thực hành 5 giờ');
  });

  it('dùng chung danh sách trên hai trang và khoá lựa chọn đã khai giảng', () => {
    for (const path of ['/login', '/tuyen-sinh'] as const) {
      const pending = render(path);
      expect(pending).toContain('Đang tải khoá tuyển sinh');
      expect(pending).not.toContain('BK48-TA');
      const loaded = render(path, catalog);
      expect(loaded).toContain('>B-TRUOC</b>');
      expect(loaded).toContain('>B-SAU</b>');
      expect(loaded).toContain('Đã khai giảng');
    }
    const admissions = render('/tuyen-sinh', catalog);
    expect(admissions).toMatch(/<option(?=[^>]*value="B-TRUOC")(?=[^>]*disabled)[^>]*>/);
    expect(admissions).toMatch(/<option(?![^>]*disabled)[^>]*value="B-SAU"[^>]*>/);
  });

  it('ẩn dữ liệu mẫu Long An ở banner và chân trang khi trung tâm chưa cấu hình', () => {
    for (const path of ['/login', '/tuyen-sinh'] as const) {
      const html = render(path, sampleCenterCatalog);
      const shell = bannerAndFooter(html, path);
      expect(html).not.toContain('Long An');
      expect(html).not.toMatch(/[\d.]+đ/);
      expect(shell).toContain(BRAND.name);
      expect(h1Count(html)).toBe(1);
    }
  });

  it('không hiện dữ liệu mẫu khi chưa tải được danh mục', () => {
    for (const path of ['/login', '/tuyen-sinh'] as const) {
      const html = render(path);
      expect(html).not.toContain('Long An');
      expect(html).not.toMatch(/[\d.]+đ/);
    }
  });

  it.each(['·', ',', ';', '/', ' - ', ' – '])('tách số điện thoại ngăn bằng "%s"', (separator) => {
    const phones = splitPublicPhones(`0901-234 567${separator}+84 901 234 568`);
    expect(phones.map(publicPhoneLink)).toEqual(['0901234567', '+84901234568']);
  });

  it('hiện tên, số điện thoại và địa chỉ trung tâm đã cấu hình', () => {
    for (const path of ['/login', '/tuyen-sinh'] as const) {
      const html = render(path, configuredCenterCatalog);
      const shell = bannerAndFooter(html, path);
      expect(shell).toContain('Trung tâm dạy nghề Bình Minh');
      expect(shell).toContain('0901 234 567');
      expect(shell).toContain('Số 1 đường Bình Minh, phường An Lạc');
      expect(shell).toContain('tel:0901234567');
      expect(shell).toContain('tel:+84901234568');
      expect(h1Count(html)).toBe(1);
    }
  });
});
