import { describe, expect, it } from 'vitest';
import { BRAND } from '../configs/brand';
import {
  normalizeSiteUrl,
  pageSeo,
  robotsDirective,
  robotsTxt,
  siteOrigin,
  sitemapXml,
  structuredData,
  pageTitle,
  verificationToken,
  PRIVATE_ROBOTS,
  PUBLIC_ROBOTS,
} from './seo';

function metaContent(seo: ReturnType<typeof pageSeo>, key: string) {
  return seo.tags.find(({ attrs }) => attrs.name === key || attrs.property === key)?.attrs.content;
}

describe('SEO configuration', () => {
  const origin = 'https://dtlx.example.com';
  it('falls back to the official origin and lets VITE_SITE_URL override or disable it', () => {
    expect(siteOrigin(undefined)).toBe(BRAND.siteUrl);
    expect(siteOrigin('  ')).toBe(BRAND.siteUrl);
    expect(siteOrigin(origin)).toBe(origin);
    expect(siteOrigin('off')).toBeNull();
  });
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
  it.each(['/', '/tuyen-sinh', '/tuyen-sinh/'])('indexes the public route %s when configured', (route) => {
    expect(robotsDirective(route, true)).toBe(PUBLIC_ROBOTS);
    expect(robotsDirective(route, false)).toBe(PRIVATE_ROBOTS);
  });
  it('keeps all other routes noindex', () => {
    for (const route of [
      '/admin',
      '/admin/users',
      '/preview',
      '/preview/overview',
      '/login',
      '/index.html',
      '/tuyen-sinh/tra-cuu',
      '/tuyen-sinh/tra-cuu/',
      '/dang-ky',
      '/practice',
      '/role-preview',
      '/students',
      '/403',
      '/404',
      '/500',
      '/unknown',
    ]) {
      expect(robotsDirective(route, true)).toBe(PRIVATE_ROBOTS);
      expect(pageSeo(route, origin, true)).toMatchObject({ robots: PRIVATE_ROBOTS, tags: [] });
    }
  });
  it('creates an absolute sitemap without private routes or invented URLs', () => {
    const xml = sitemapXml(origin, true);
    const urls = [...(xml ?? '').matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
    expect(urls).toEqual([origin + '/', origin + '/tuyen-sinh']);
    expect(xml).not.toContain('<lastmod>');
    expect(robotsTxt(origin, true)).toContain(origin + '/sitemap.xml');
    expect(robotsTxt(origin, true)).not.toContain('Disallow: /');
  });
  it('does not publish a sitemap for unconfigured or non-indexable builds', () => {
    expect(sitemapXml(null, true)).toBeNull();
    expect(sitemapXml(origin, false)).toBeNull();
    expect(robotsTxt(null, true)).toContain('Disallow: /');
    expect(robotsTxt(origin, false)).not.toContain('Sitemap:');
  });
  it('uses distinct branded titles and descriptions for the home and admissions pages', () => {
    const home = pageSeo('/', origin, true);
    const admissions = pageSeo('/tuyen-sinh', origin, true);
    expect(home.title).toContain(BRAND.name);
    expect(home.title).toContain('Đào tạo lái xe');
    expect(admissions.title).toContain(BRAND.shortName);
    expect(admissions.title).toContain('Đăng ký tuyển sinh');
    expect(home.title).not.toBe(admissions.title);
    expect(metaContent(home, 'description')).not.toBe(metaContent(admissions, 'description'));
    expect(metaContent(admissions, 'description')).toContain('Nộp hồ sơ đăng ký học lái xe trực tuyến');
    for (const seo of [home, admissions]) {
      const description = metaContent(seo, 'description');
      expect(seo.title).toMatch(/^.{50,70}$/);
      expect(description).toMatch(/^.{120,160}$/);
      expect(metaContent(seo, 'og:site_name')).toBe(BRAND.name);
      expect(metaContent(seo, 'og:title')).toBe(seo.title);
      expect(metaContent(seo, 'og:description')).toBe(description);
      expect(metaContent(seo, 'twitter:title')).toBe(seo.title);
      expect(metaContent(seo, 'twitter:description')).toBe(description);
      expect(JSON.stringify(seo)).not.toMatch(/Long An|DTLX360/i);
    }
  });
  it.each([
    ['/', '/'],
    ['/tuyen-sinh/', '/tuyen-sinh'],
  ])('uses absolute canonical and social URLs for %s', (route, canonicalPath) => {
    const seo = pageSeo(route, origin, true);
    expect(seo.tags.filter(({ attrs }) => attrs.rel === 'canonical')).toEqual([
      { tag: 'link', attrs: { rel: 'canonical', href: origin + canonicalPath } },
    ]);
    expect(metaContent(seo, 'og:url')).toBe(origin + canonicalPath);
    expect(metaContent(seo, 'og:image')).toBe(origin + '/landing/san.jpg');
    expect(metaContent(seo, 'og:image:width')).toBe('1000');
    expect(metaContent(seo, 'og:image:height')).toBe('523');
    expect(metaContent(seo, 'twitter:image')).toBe(origin + '/landing/san.jpg');
    expect(metaContent(seo, 'twitter:image:alt')).toBe('Sân tập lái xe');

    for (const unindexed of [pageSeo(route, null, true), pageSeo(route, origin, false)]) {
      expect(unindexed.robots).toBe(PRIVATE_ROBOTS);
      expect(unindexed.tags).toEqual(seo.tags.filter(({ attrs }) => attrs.name === 'description'));
    }
  });
  it('uses verified absolute URLs and truthful structured data on both pages', () => {
    const homeUrl = origin + '/';
    const admissionsUrl = origin + '/tuyen-sinh';
    const organization = { '@id': homeUrl + '#organization' };
    const home = structuredData(origin, '/');
    const admissions = structuredData(origin, '/tuyen-sinh');
    expect(home['@graph']).toMatchObject([
      { '@type': 'WebSite', url: homeUrl, name: BRAND.name, publisher: organization },
      {
        ...organization,
        '@type': 'EducationalOrganization',
        url: homeUrl,
        name: BRAND.name,
        logo: origin + '/landing/logo.jpg',
      },
      {
        '@type': 'WebPage',
        url: homeUrl,
        primaryImageOfPage: { url: origin + '/landing/san.jpg' },
      },
    ]);
    expect(admissions['@graph']).toMatchObject([
      {
        '@type': 'WebPage',
        url: admissionsUrl,
        publisher: organization,
        breadcrumb: { '@id': admissionsUrl + '#breadcrumb' },
      },
      {
        '@id': admissionsUrl + '#breadcrumb',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { position: 1, item: homeUrl },
          { position: 2, item: admissionsUrl },
        ],
      },
    ]);
    expect(JSON.stringify([home, admissions])).not.toMatch(/WebApplication|aggregateRating|localhost|"address"|"telephone"/);
  });
  it('distinguishes route titles and validates verification tokens', () => {
    expect(pageTitle('/')).toBe(pageSeo('/', origin, true).title);
    expect(pageTitle('/tuyen-sinh/')).toBe(pageTitle('/tuyen-sinh'));
    expect(pageTitle('/login')).toContain('Đăng nhập');
    expect(pageTitle('/login')).toMatch(new RegExp(`${BRAND.shortName}$`));
    expect(verificationToken('abc_123-xyz')).toBe('abc_123-xyz');
    expect(verificationToken('<script>')).toBeNull();
  });
});
