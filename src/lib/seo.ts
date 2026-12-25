import { isWorkspacePageSlug } from '../configs/app-routes';

export const SITE_NAME = 'DTLX360';
const configuredCenterName = import.meta.env?.VITE_CENTER_NAME?.trim();
export function homeTitle(centerName?: string) {
  const name = centerName?.trim();
  return `Tuyển sinh học lái xe${name ? ` | ${name}` : ''} – DTLX360`;
}
export function homeDescription(centerName?: string) {
  const name = centerName?.trim();
  return `${name ? name + '. ' : ''}Xem thông báo tuyển sinh, học phí, lịch khai giảng, đăng ký và tra cứu hồ sơ trực tuyến.`;
}
export const HOME_TITLE = homeTitle(configuredCenterName);
export const HOME_DESCRIPTION = homeDescription(configuredCenterName);
/** Ảnh riêng của trung tâm (VITE_CENTER_ASSETS); không đặt thì không có ảnh, logo dùng bản chung. */
export function centerImages(assets?: string) {
  const prefix = assets?.trim().replace(/^\/+|\/+$/g, '');
  return {
    photo: prefix ? `/${prefix}/san.jpg` : undefined,
    logo: prefix ? `${prefix}/logo.jpg` : 'logo.svg',
  };
}
export const SOCIAL_IMAGE_PATH = centerImages(import.meta.env?.VITE_CENTER_ASSETS).photo;
export const PRIVATE_ROBOTS = 'noindex, nofollow';
export const PUBLIC_ROBOTS = 'index, follow, max-image-preview:large';

// Only a public HTTPS origin is accepted. Never guess the deployment hostname.
export function normalizeSiteUrl(value: string | undefined): string | null {
  try {
    const url = new URL(value?.trim() || '');
    const host = url.hostname.toLowerCase();
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.port ||
      url.pathname !== '/' ||
      url.search ||
      url.hash ||
      !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z][a-z0-9-]*$/i.test(host) ||
      /\.(?:localhost|local|test|invalid|example|internal|lan)$/.test(host)
    )
      return null;
    return url.origin;
  } catch {
    return null;
  }
}
export function isPublicPage(pathname: string) {
  return pathname === '/';
}
export function robotsDirective(pathname: string, indexable: boolean) {
  return indexable && isPublicPage(pathname) ? PUBLIC_ROBOTS : PRIVATE_ROBOTS;
}
export function pageTitle(pathname: string) {
  if (pathname === '/' || pathname === '/practice') return HOME_TITLE;
  if (pathname === '/tuyen-sinh' || pathname === '/dang-ky' || pathname === '/dangky') {
    return 'Đăng ký tuyển sinh học lái xe trực tuyến | DTLX360';
  }
  if (pathname === '/tuyen-sinh/tra-cuu' || pathname === '/tra-cuu' || pathname === '/tracuu') {
    return 'Tra cứu & bổ sung hồ sơ tuyển sinh | DTLX360';
  }
  if (pathname === '/login' || pathname === '/admin/login') return 'Đăng nhập hệ thống | DTLX360';
  const rootSlug = pathname.replace(/^\//, '').split('/')[0] ?? '';
  if (
    pathname === '/change-password' ||
    isWorkspacePageSlug(rootSlug) ||
    /^\/(demo|role-preview|component-showcase|admin|preview)(\/|$)/.test(pathname)
  ) {
    return 'Quản lý đào tạo lái xe | DTLX360';
  }
  return 'Không tìm thấy trang | DTLX360';
}
export function robotsTxt(origin: string | null, indexable: boolean) {
  if (!origin || !indexable) return 'User-agent: *\nDisallow: /\n';
  // Crawlers must be allowed to retrieve non-indexable routes to see their noindex directive.
  return 'User-agent: *\nAllow: /\nSitemap: ' + origin + '/sitemap.xml\n';
}
export function sitemapXml(origin: string | null, indexable: boolean): string | null {
  if (!origin || !indexable) return null;
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>' +
    origin +
    '/</loc></url>\n</urlset>\n'
  );
}
export function structuredData(
  origin: string,
  title = HOME_TITLE,
  description = HOME_DESCRIPTION,
  image = SOCIAL_IMAGE_PATH,
) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': origin + '/#website',
        url: origin + '/',
        name: SITE_NAME,
        description,
        inLanguage: 'vi',
      },
      {
        '@type': 'WebPage',
        '@id': origin + '/#webpage',
        url: origin + '/',
        name: title,
        description,
        inLanguage: 'vi',
        isPartOf: { '@id': origin + '/#website' },
        ...(image ? { primaryImageOfPage: { '@type': 'ImageObject', url: origin + image } } : {}),
      },
      {
        '@type': 'WebApplication',
        '@id': origin + '/#app',
        name: SITE_NAME,
        url: origin + '/',
        description,
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Web browser',
        inLanguage: 'vi',
        ...(image ? { image: origin + image } : {}),
      },
    ],
  };
}
export function verificationToken(value: string | undefined): string | null {
  const token = value?.trim();
  return token && /^[a-zA-Z0-9_-]+$/.test(token) ? token : null;
}
