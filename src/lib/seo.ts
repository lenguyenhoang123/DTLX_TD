import { appRoutes, isWorkspacePageSlug } from '../configs/app-routes';
import { BRAND } from '../configs/brand';

export const PRIVATE_ROBOTS = 'noindex, nofollow';
export const PUBLIC_ROBOTS = 'index, follow, max-image-preview:large';
export const SEO_TAG_ATTRIBUTE = 'data-route-seo';

const socialImage = { path: '/landing/san.jpg', alt: 'Sân tập lái xe', width: 1000, height: 523 };
const admissionsTitle = `Đăng ký tuyển sinh học lái xe trực tuyến | ${BRAND.shortName}`;
const publicPages = {
  [appRoutes.home]: {
    title: `${BRAND.name} | Đào tạo lái xe B, C1`,
    description: `Tìm hiểu ${BRAND.name}, các chương trình học lái xe ô tô hạng B, C1 và thông tin đăng ký học tại trung tâm.`,
    image: socialImage,
  },
  [appRoutes.admissions]: {
    title: admissionsTitle,
    description: `Nộp hồ sơ đăng ký học lái xe trực tuyến tại ${BRAND.name}. Điền thông tin, chọn hạng đào tạo và gửi hồ sơ ngay trên trang tuyển sinh.`,
    image: socialImage,
  },
};
type PublicPath = keyof typeof publicPages;

type SeoTag = {
  tag: 'meta' | 'link' | 'script';
  attrs: Record<string, string>;
  children?: string;
};

// Only a public HTTPS origin is accepted.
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

/** Configured origin, or the official one when unset. An invalid value (e.g. "off") disables indexing. */
export function siteOrigin(value: string | undefined): string | null {
  return normalizeSiteUrl(value?.trim() || BRAND.siteUrl);
}

function normalizePathname(pathname: string) {
  return pathname.replace(/\/+$/, '') || '/';
}

function publicPath(pathname: string): PublicPath | null {
  const path = normalizePathname(pathname);
  return Object.hasOwn(publicPages, path) ? (path as PublicPath) : null;
}

export function robotsDirective(pathname: string, indexable: boolean) {
  return indexable && publicPath(pathname) ? PUBLIC_ROBOTS : PRIVATE_ROBOTS;
}

export function pageTitle(pathname: string) {
  const path = normalizePathname(pathname);
  const publicRoute = publicPath(path);
  if (publicRoute) return publicPages[publicRoute].title;
  if (path === '/practice') return `Tuyển sinh học lái xe | ${BRAND.shortName}`;
  if (path === '/dang-ky' || path === '/dangky') return admissionsTitle;
  if (path === appRoutes.admissionsLookup || path === '/tra-cuu' || path === '/tracuu') {
    return `Tra cứu & bổ sung hồ sơ tuyển sinh | ${BRAND.shortName}`;
  }
  if (path === appRoutes.login || path === '/admin/login') {
    return `Đăng nhập hệ thống | ${BRAND.shortName}`;
  }
  const rootSlug = path.replace(/^\//, '').split('/')[0] ?? '';
  if (
    path === appRoutes.changePassword ||
    isWorkspacePageSlug(rootSlug) ||
    /^\/(demo|role-preview|component-showcase|admin|preview)(\/|$)/.test(path)
  ) {
    return `Quản lý đào tạo lái xe | ${BRAND.shortName}`;
  }
  return `Không tìm thấy trang | ${BRAND.shortName}`;
}

export function robotsTxt(origin: string | null, indexable: boolean) {
  if (!origin || !indexable) return 'User-agent: *\nDisallow: /\n';
  // Crawlers must be allowed to retrieve non-indexable routes to see their noindex directive.
  return 'User-agent: *\nAllow: /\nSitemap: ' + origin + '/sitemap.xml\n';
}

export function sitemapXml(origin: string | null, indexable: boolean): string | null {
  if (!origin || !indexable) return null;
  const urls = Object.keys(publicPages).map((path) => `  <url><loc>${origin}${path}</loc></url>`);
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
    urls.join('\n') +
    '\n</urlset>\n'
  );
}

export function structuredData(origin: string, path: PublicPath = appRoutes.home) {
  const homeUrl = origin + appRoutes.home;
  const url = origin + path;
  const website = { '@id': homeUrl + '#website' };
  const organization = { '@id': homeUrl + '#organization' };
  const breadcrumb = { '@id': url + '#breadcrumb' };
  const page = publicPages[path];
  const webPage = {
    '@type': 'WebPage',
    '@id': url + '#webpage',
    url,
    name: page.title,
    description: page.description,
    inLanguage: 'vi',
    isPartOf: website,
    publisher: organization,
    primaryImageOfPage: { '@type': 'ImageObject', url: origin + page.image.path },
  };

  return {
    '@context': 'https://schema.org',
    '@graph':
      path === appRoutes.home
        ? [
            {
              ...website,
              '@type': 'WebSite',
              url: homeUrl,
              name: BRAND.name,
              description: page.description,
              inLanguage: 'vi',
              publisher: organization,
            },
            {
              ...organization,
              '@type': 'EducationalOrganization',
              url: homeUrl,
              name: BRAND.name,
              logo: origin + '/landing/logo.jpg',
            },
            webPage,
          ]
        : [
            { ...webPage, breadcrumb },
            {
              ...breadcrumb,
              '@type': 'BreadcrumbList',
              itemListElement: [
                { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: homeUrl },
                { '@type': 'ListItem', position: 2, name: 'Tuyển sinh', item: url },
              ],
            },
          ],
  };
}

export function pageSeo(
  pathname: string,
  origin: string | null,
  indexable: boolean,
  googleToken: string | null = null,
) {
  const path = publicPath(pathname);
  const title = pageTitle(pathname);
  const robots = robotsDirective(pathname, indexable && !!origin);
  const tags: SeoTag[] = [];
  const seo = { title, robots, tags };
  if (!path) return seo;

  const { description, image } = publicPages[path];
  tags.push({ tag: 'meta', attrs: { name: 'description', content: description } });
  if (!origin || !indexable) return seo;

  const canonical = origin + path;
  const imageUrl = origin + image.path;
  const openGraph = {
    type: 'website',
    locale: 'vi_VN',
    site_name: BRAND.name,
    title,
    description,
    url: canonical,
    image: imageUrl,
    'image:alt': image.alt,
    'image:width': String(image.width),
    'image:height': String(image.height),
  };
  const twitter = {
    card: 'summary_large_image',
    title,
    description,
    image: imageUrl,
    'image:alt': image.alt,
  };
  tags.push(
    { tag: 'link', attrs: { rel: 'canonical', href: canonical } },
    ...Object.entries(openGraph).map(([key, content]): SeoTag => ({
      tag: 'meta',
      attrs: { property: `og:${key}`, content },
    })),
    ...Object.entries(twitter).map(([key, content]): SeoTag => ({
      tag: 'meta',
      attrs: { name: `twitter:${key}`, content },
    })),
    {
      tag: 'script',
      attrs: { id: 'dtlx-seo-schema', type: 'application/ld+json' },
      children: JSON.stringify(structuredData(origin, path)).replaceAll('<', '\\u003c'),
    },
  );
  if (path === appRoutes.home && googleToken) {
    tags.push({ tag: 'meta', attrs: { name: 'google-site-verification', content: googleToken } });
  }
  return seo;
}

export function verificationToken(value: string | undefined): string | null {
  const token = value?.trim();
  return token && /^[a-zA-Z0-9_-]+$/.test(token) ? token : null;
}
