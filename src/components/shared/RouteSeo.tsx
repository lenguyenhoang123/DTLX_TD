import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import {
  HOME_DESCRIPTION,
  HOME_TITLE,
  SITE_NAME,
  SOCIAL_IMAGE_PATH,
  normalizeSiteUrl,
  isPublicPage,
  pageTitle,
  robotsDirective,
  structuredData,
} from '@/lib/seo';

function setMeta(attribute: 'name' | 'property', key: string, content: string | null) {
  let node = document.head.querySelector<HTMLMetaElement>('meta[' + attribute + '="' + key + '"]');
  if (content === null) {
    node?.remove();
    return;
  }
  if (!node) {
    node = document.createElement('meta');
    node.setAttribute(attribute, key);
    document.head.append(node);
  }
  node.content = content;
}
export function RouteSeo() {
  const { pathname } = useLocation();
  useEffect(() => {
    const origin = normalizeSiteUrl(import.meta.env.VITE_SITE_URL);
    const indexable = import.meta.env.PROD && !!origin;
    const home = isPublicPage(pathname);
    document.title = pageTitle(pathname);
    setMeta('name', 'robots', robotsDirective(pathname, indexable));
    setMeta('name', 'description', home ? HOME_DESCRIPTION : null);
    setMeta('property', 'og:title', home ? HOME_TITLE : null);
    setMeta('property', 'og:description', home ? HOME_DESCRIPTION : null);
    setMeta('property', 'og:type', home ? 'website' : null);
    setMeta('property', 'og:site_name', home ? SITE_NAME : null);
    setMeta('property', 'og:locale', home ? 'vi_VN' : null);
    setMeta('property', 'og:url', home && origin ? origin + '/' : null);
    setMeta('property', 'og:image', home && origin && SOCIAL_IMAGE_PATH ? origin + SOCIAL_IMAGE_PATH : null);
    setMeta('property', 'og:image:alt', home && origin && SOCIAL_IMAGE_PATH ? 'Sân tập lái xe' : null);
    setMeta('name', 'twitter:card', home ? 'summary_large_image' : null);
    setMeta('name', 'twitter:title', home ? HOME_TITLE : null);
    setMeta('name', 'twitter:description', home ? HOME_DESCRIPTION : null);
    setMeta('name', 'twitter:image', home && origin && SOCIAL_IMAGE_PATH ? origin + SOCIAL_IMAGE_PATH : null);
    setMeta('name', 'twitter:image:alt', home && origin && SOCIAL_IMAGE_PATH ? 'Sân tập lái xe' : null);
    // Initial canonical and structured data are provided by the HTML build.
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (home && origin) {
      if (!canonical) {
        canonical = document.createElement('link');
        canonical.rel = 'canonical';
        document.head.append(canonical);
      }
      canonical.href = origin + '/';
    } else canonical?.remove();
    let schema = document.head.querySelector<HTMLScriptElement>('#dtlx-seo-schema');
    if (home && origin) {
      if (!schema) {
        schema = document.createElement('script');
        schema.id = 'dtlx-seo-schema';
        schema.type = 'application/ld+json';
        document.head.append(schema);
      }
      schema.textContent = JSON.stringify(structuredData(origin));
    } else schema?.remove();
  }, [pathname]);
  return null;
}
