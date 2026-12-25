import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { SEO_TAG_ATTRIBUTE, pageSeo, siteOrigin, verificationToken } from '@/lib/seo';

const origin = siteOrigin(import.meta.env.VITE_SITE_URL);
const indexable = import.meta.env.PROD && import.meta.env.MODE === 'production';
const googleToken = verificationToken(import.meta.env.VITE_GOOGLE_SITE_VERIFICATION);

export function RouteSeo() {
  const { pathname } = useLocation();
  useEffect(() => {
    const { title, robots, tags } = pageSeo(pathname, origin, indexable, googleToken);
    document.title = title;
    const robotsTag =
      document.head.querySelector<HTMLMetaElement>('meta[name="robots"]') ??
      document.head.appendChild(document.createElement('meta'));
    robotsTag.name = 'robots';
    robotsTag.content = robots;

    // The same tags may already be present in the HTML served for the initial route.
    document.head.querySelectorAll(`[${SEO_TAG_ATTRIBUTE}]`).forEach((node) => node.remove());
    const nextTags = document.createDocumentFragment();
    for (const { tag, attrs, children } of tags) {
      const node = document.createElement(tag);
      node.setAttribute(SEO_TAG_ATTRIBUTE, '');
      for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
      if (children) node.textContent = children;
      nextTags.append(node);
    }
    document.head.append(nextTags);
  }, [pathname]);
  return null;
}
