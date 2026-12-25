import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv, type Plugin, type HtmlTagDescriptor } from 'vite';
import react from '@vitejs/plugin-react';
import {
  normalizeSiteUrl,
  robotsDirective,
  robotsTxt,
  sitemapXml,
  structuredData,
  verificationToken,
  centerImages,
  homeTitle,
  homeDescription,
  PRIVATE_ROBOTS,
} from './src/lib/seo';

const aliases = {
  '@': 'src',
  '@components': 'src/components',
  '@api': 'src/api',
  '@hooks': 'src/hooks',
  '@lib': 'src/lib',
  '@stores': 'src/stores',
  '@configs': 'src/configs',
  '@constants': 'src/constants',
  '@utils': 'src/utils',
};

function seoPlugin(origin: string | null, indexable: boolean, googleToken: string | null, centerName?: string, centerAssets?: string): Plugin {
  const centerTitle = homeTitle(centerName);
  const centerDescription = homeDescription(centerName);
  const images = centerImages(centerAssets);
  const attr = (value: string) =>
    value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return {
    name: 'dtlx360-seo',
    transformIndexHtml(html, context) {
      const pathname = (context.originalUrl || context.path).split('?')[0];
      const home = !context.server || pathname === '/' || pathname === '/index.html';
      const tags: HtmlTagDescriptor[] = [];
      if (home && origin) {
        tags.push(
          { tag: 'link', attrs: { rel: 'canonical', href: origin + '/' }, injectTo: 'head' },
          { tag: 'meta', attrs: { property: 'og:url', content: origin + '/' } },
          ...(images.photo
            ? [
                { tag: 'meta', attrs: { property: 'og:image', content: origin + images.photo } },
                { tag: 'meta', attrs: { property: 'og:image:alt', content: 'Sân tập lái xe' } },
                { tag: 'meta', attrs: { name: 'twitter:image', content: origin + images.photo } },
                { tag: 'meta', attrs: { name: 'twitter:image:alt', content: 'Sân tập lái xe' } },
              ]
            : []),
          {
            tag: 'script',
            attrs: { id: 'dtlx-seo-schema', type: 'application/ld+json' },
            children: JSON.stringify(
              structuredData(origin, centerTitle, centerDescription, images.photo),
            ),
            injectTo: 'head',
          },
        );
      }
      if (home && googleToken && indexable)
        tags.push({
          tag: 'meta',
          attrs: { name: 'google-site-verification', content: googleToken },
        });
      return {
        html: html.replace(
          'content="' + PRIVATE_ROBOTS + '"',
          'content="' + robotsDirective(home ? '/' : pathname, indexable) + '"',
        )
          .replace(/<title>[^<]*<\/title>/, () => '<title>' + attr(centerTitle) + '</title>')
          .replace(
            /((?:property|name)="(?:og|twitter):title"\s+content=")[^"]*/g,
            (_, head: string) => head + attr(centerTitle),
          )
          .replace(
            /((?:property|name)="(?:og:|twitter:)?description"\s+content=")[^"]*/g,
            (_, head: string) => head + attr(centerDescription),
          )
          .replace(
            /(<link rel="icon" type=")[^"]*(" href="[^"]*)logo\.svg"/,
            (_, head: string, href: string) =>
              head + (images.photo ? 'image/jpeg' : 'image/svg+xml') + href + images.logo + '"',
          )
          .replace(
            /(<link rel="apple-touch-icon" href="[^"]*)logo\.svg"/,
            (_, head: string) => head + images.logo + '"',
          ),
        tags,
      };
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0];
        if (path !== '/robots.txt' && path !== '/sitemap.xml') return next();
        if (path === '/sitemap.xml') {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'text/plain; charset=utf-8');
          res.end('Sitemap is available for configured production builds.');
          return;
        }
        res.setHeader('Content-Type', 'text/plain; charset=utf-8');
        res.end(robotsTxt(origin, false));
      });
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: robotsTxt(origin, indexable),
      });
      const sitemap = sitemapXml(origin, indexable);
      if (sitemap) this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap });
    },
  };
}
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const origin = normalizeSiteUrl(env.VITE_SITE_URL);
  const indexable = command === 'build' && mode === 'production' && !!origin;
  return {
    plugins: [
      react(),
      seoPlugin(
        origin,
        indexable,
        verificationToken(env.VITE_GOOGLE_SITE_VERIFICATION),
        env.VITE_CENTER_NAME,
        env.VITE_CENTER_ASSETS,
      ),
    ],
    resolve: {
      alias: Object.fromEntries(
        Object.entries(aliases).map(([key, path]) => [
          key,
          fileURLToPath(new URL('./' + path, import.meta.url)),
        ]),
      ),
    },
    // Only run project tests; local tooling snapshots and caches are not test suites.
    test: {
      include: ['src/**/*.{test,spec}.{ts,tsx,js,jsx}', 'tests/**/*.{test,spec}.{ts,tsx,js,jsx}'],
    },
    server: { port: 5173 },
  };
});
