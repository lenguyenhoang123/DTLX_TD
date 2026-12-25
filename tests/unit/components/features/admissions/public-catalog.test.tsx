import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { PUBLIC_ADMISSION_CATALOG_KEY, type ApiPublicAdmissionCatalog } from '@/api/admissions';
import AdmissionsPage from '@/components/features/admissions/AdmissionsPage';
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
});
