import { describe, expect, it } from 'vitest';
import {
  normalizeSiteUrl,
  robotsDirective,
  robotsTxt,
  sitemapXml,
  structuredData,
  centerImages,
  pageTitle,
  verificationToken,
  HOME_TITLE,
  homeTitle,
  homeDescription,
  PRIVATE_ROBOTS,
  PUBLIC_ROBOTS,
} from './seo';
describe('SEO configuration', () => {
  const origin = 'https://dtlx.example.com';
  it('normalizes a valid HTTPS deployment origin', () => {
    expect(normalizeSiteUrl(' https://DTLX.example.com/ ')).toBe(origin);
  });
  it.each([
    '',
    'http://example.com',
    'https://localhost',
    'https://127.0.0.1',
    'https://app.local',
    'https://example.com:5173',
    'https://example.com/admin',
    'https://example.com/?q=1',
    'https://user:pass@example.com',
  ])('rejects invalid or non-public origin %s', (url) => {
    expect(normalizeSiteUrl(url)).toBeNull();
  });
  it('indexes only the real public home route when configured', () => {
    expect(robotsDirective('/', true)).toBe(PUBLIC_ROBOTS);
    expect(robotsDirective('/', false)).toBe(PRIVATE_ROBOTS);
    for (const route of [
      '/admin',
      '/admin/users',
      '/preview',
      '/preview/overview',
      '/login',
      '/practice',
      '/403',
      '/404',
      '/500',
      '/unknown',
    ])
      expect(robotsDirective(route, true)).toBe(PRIVATE_ROBOTS);
  });
  it('creates an absolute sitemap without private routes or invented URLs', () => {
    const xml = sitemapXml(origin, true);
    expect(xml).toContain('<loc>' + origin + '/</loc>');
    expect(xml?.match(/<loc>/g)).toHaveLength(1);
    expect(robotsTxt(origin, true)).toContain(origin + '/sitemap.xml');
    expect(robotsTxt(origin, true)).not.toContain('Disallow: /');
  });
  it('does not publish a sitemap for unconfigured or non-indexable builds', () => {
    expect(sitemapXml(null, true)).toBeNull();
    expect(sitemapXml(origin, false)).toBeNull();
    expect(robotsTxt(null, true)).toContain('Disallow: /');
    expect(robotsTxt(origin, false)).not.toContain('Sitemap:');
  });
  it('uses verified absolute URLs and truthful structured data', () => {
    const data = structuredData(origin);
    expect(data['@graph']).toHaveLength(3);
    expect(data['@graph'][0].url).toBe(origin + '/');
    expect(JSON.stringify(data)).not.toMatch(/aggregateRating|localhost/);
  });
  it('uses admissions branding instead of the legacy practice-site branding', () => {
    const data = structuredData(origin);
    expect(HOME_TITLE).toContain('Tuyển sinh học lái xe');
    expect(homeTitle()).toBe('Tuyển sinh học lái xe – DTLX360');
    expect(homeTitle('Trung tâm Mẫu')).toBe('Tuyển sinh học lái xe | Trung tâm Mẫu – DTLX360');
    expect(homeDescription()).not.toContain('Trung tâm');
    expect(homeDescription('Trung tâm Mẫu')).toContain('Trung tâm Mẫu.');
    expect(data['@graph'][0].description).toContain('đăng ký và tra cứu hồ sơ trực tuyến');
    expect(JSON.stringify(data)).not.toContain('.jpg');
    expect(centerImages('/landing/')).toEqual({ photo: '/landing/san.jpg', logo: 'landing/logo.jpg' });
    expect(centerImages('')).toEqual({ photo: undefined, logo: 'logo.svg' });
    const own = JSON.stringify(structuredData(origin, 'Tên riêng', 'Mô tả riêng', '/landing/san.jpg'));
    expect(own).toContain(origin + '/landing/san.jpg');
    expect(own).toContain('Tên riêng');
    expect(robotsDirective('/tuyen-sinh/tra-cuu', true)).toBe(PRIVATE_ROBOTS);
    expect(robotsDirective('/role-preview', true)).toBe(PRIVATE_ROBOTS);
    expect(robotsDirective('/students', true)).toBe(PRIVATE_ROBOTS);
  });
  it('distinguishes route titles and validates verification tokens', () => {
    expect(pageTitle('/')).toBe(HOME_TITLE);
    expect(pageTitle('/login')).toContain('Đăng nhập');
    expect(verificationToken('abc_123-xyz')).toBe('abc_123-xyz');
    expect(verificationToken('<script>')).toBeNull();
  });
});
