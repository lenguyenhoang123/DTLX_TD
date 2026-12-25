import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const config = vi.hoisted(() => ({ apiBaseUrl: '', adminDemo: false }));

vi.mock('@/configs/base', () => ({ appConfig: config }));
vi.mock('@/api/admissions', () => ({ usePublicAdmissionCatalog: () => ({}) }));
vi.mock('@/configs/center-info', () => ({ publicTrainingCards: () => [] }));
vi.mock('@/hooks/use-auth', () => ({ useLogin: () => ({ isPending: false, isError: false }) }));
vi.mock('@/stores/auth', () => ({ useAuthStore: (select: (state: { sessionEndReason: undefined }) => unknown) => select({ sessionEndReason: undefined }) }));
vi.mock('@/components/shared/v10-landing', () => ({
  V10LacBanner: ({ side }: { side: ReactNode }) => <>{side}</>,
  V10Footer: () => null,
  v10BtnPri: '',
  v10Card: '',
}));

import LoginPage from '@/pages/auth/LoginPage';

function renderLogin() {
  return renderToStaticMarkup(
    <StaticRouter location="/login">
      <LoginPage />
    </StaticRouter>,
  );
}

describe('Liên kết xem thử ở trang đăng nhập', () => {
  beforeEach(() => {
    config.apiBaseUrl = '';
    config.adminDemo = false;
  });

  it('ẩn khu vực xem thử khi API đã cấu hình và demo tắt', () => {
    config.apiBaseUrl = 'https://api.example.test';
    const html = renderLogin();
    expect(html).not.toContain('Xem thử không cần đăng nhập');
    expect(html).not.toContain('Bản dùng thử:');
    expect(html).toContain('Tài khoản do quản trị hệ thống cấp. Quên mật khẩu: liên hệ quản trị để đặt lại.');
  });

  it.each([
    ['', false],
    ['https://api.example.test', true],
  ])('hiện khu vực xem thử khi cấu hình API là %s và demo là %s', (apiBaseUrl, adminDemo) => {
    config.apiBaseUrl = apiBaseUrl;
    config.adminDemo = adminDemo;
    const html = renderLogin();
    expect(html).toContain('Xem thử không cần đăng nhập');
    expect(html).toContain('hoặc');
    expect(html).toContain('Bản dùng thử: dữ liệu là minh hoạ, lưu trong trình duyệt của bạn.');
    expect(html).toContain('Tài khoản do quản trị hệ thống cấp. Quên mật khẩu: liên hệ quản trị để đặt lại.');
  });
});
