import { describe, expect, it } from 'vitest';
import vercelConfig from '../../vercel.json';
import { adminPagePath, adminReturnPath, appRoutes, canPreviewAdmin } from './app-routes';
import { pageTitle, robotsDirective } from '@/lib/seo';

describe('workspace route policy (without /admin prefix)', () => {
  it('uses unified /login and canonical root workspace paths', () => {
    expect(appRoutes.login).toBe('/login');
    expect(adminPagePath()).toBe('/overview');
    expect(adminPagePath('overview')).toBe('/overview');
    expect(adminPagePath('students')).toBe('/students');
    expect(adminPagePath('my-learning')).toBe('/my-learning');
  });
  it('allows isolated demo only without API config or via the demo flag', () => {
    expect(canPreviewAdmin(false, false)).toBe(true);
    expect(canPreviewAdmin(false, true)).toBe(true);
    expect(canPreviewAdmin(true, true)).toBe(true);
    expect(canPreviewAdmin(true, false)).toBe(false);
    expect(adminPagePath('overview', true)).toBe('/demo');
    expect(adminPagePath('students', true)).toBe('/demo/students');
    expect(adminReturnPath('/demo')).toBe('/overview');
    expect(adminReturnPath('/change-password')).toBe('/overview');
    expect(robotsDirective('/demo', true)).toBe('noindex, nofollow');
  });
  it('preserves valid workspace return paths and query strings', () => {
    expect(adminReturnPath('/overview')).toBe('/overview');
    expect(adminReturnPath('/students?search=test')).toBe('/students?search=test');
    expect(adminReturnPath('/my-group')).toBe('/my-group');
  });
  it.each([
    undefined,
    null,
    '/',
    '/login',
    '/login?next=x',
    '/admin/login',
    '//example.com',
    'https://example.com',
    '/../login',
    '/%2e%2e',
    '/\\evil',
    '/LOGIN',
    '/unknown-page',
  ])('rejects unsafe or non-workspace return path %s', (value) => {
    expect(adminReturnPath(value)).toBe('/overview');
  });
  it('excludes login and workspace routes from public indexing', () => {
    expect(pageTitle('/login')).toContain('Đăng nhập');
    expect(pageTitle('/students')).toContain('Quản lý đào tạo');
    expect(robotsDirective('/login', true)).toBe('noindex, nofollow');
    expect(robotsDirective('/students', true)).toBe('noindex, nofollow');
  });
});

describe('Vercel route indexing policy', () => {
  it('omits X-Robots-Tag only for indexable pages and applies it to private SPA routes', () => {
    const robotsRules = vercelConfig.headers.filter(({ headers }) =>
      headers.some(({ key, value }) => key.toLowerCase() === 'x-robots-tag' && value.includes('noindex')),
    );
    // The consolidated Vercel source is a slash followed by a regex capture (no named parameters).
    expect(robotsRules).toHaveLength(1);
    const [rule] = robotsRules;
    expect(rule.source).toMatch(/^\/\(.+\)$/);
    const blocked = new RegExp(`^${rule.source}$`);
    const matches = (url: string) => blocked.test(new URL(url, 'https://training.example.com').pathname);

    for (const url of ['/', '/?utm_source=x', '/tuyen-sinh', '/tuyen-sinh/', '/tuyen-sinh?x=1']) {
      expect(matches(url), url).toBe(false);
    }
    for (const url of ['/login', '/login/', '/tuyen-sinh/tra-cuu', '/tuyen-sinh/tra-cuu?q=x', '/students', '/admin/login']) {
      expect(matches(url), url).toBe(true);
    }
    expect(rule.headers).toContainEqual({ key: 'X-Robots-Tag', value: 'noindex, nofollow' });
  });
});
