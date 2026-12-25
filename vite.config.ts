import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { appRoutes } from './src/configs/app-routes';
import {
  SEO_TAG_ATTRIBUTE,
  pageSeo,
  robotsTxt,
  siteOrigin,
  sitemapXml,
  verificationToken,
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

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function renderSeoHtml(html: string, { title, robots, tags }: ReturnType<typeof pageSeo>) {
  const headTags = tags.map(({ tag, attrs, children }) => {
    const attributes = Object.entries(attrs)
      .map(([name, value]) => `${name}="${escapeHtml(value)}"`)
      .join(' ');
    const openingTag = `    <${tag} ${attributes} ${SEO_TAG_ATTRIBUTE}>`;
    return tag === 'script' ? `${openingTag}${children}</script>` : openingTag;
  });

  return html
    .replace(/<title>[^<]*<\/title>/, () => `<title>${escapeHtml(title)}</title>`)
    .replace(/<meta name="robots" content="[^"]*"\s*\/?>/, `<meta name="robots" content="${robots}" />`)
    .replace(/^[ \t]*<\/head>/m, () => [...headTags, '  </head>'].join('\n'));
}

function seoPlugin(origin: string | null, googleToken: string | null): Plugin {
  let indexable = false;
  return {
    name: 'dtlx360-seo',
    configResolved(config) {
      indexable = config.command === 'build' && config.mode === 'production' && config.isProduction;
    },
    transformIndexHtml(html, context) {
      if (!context.server) return;
      const pathname = (context.originalUrl || context.path).split('?')[0];
      return renderSeoHtml(html, pageSeo(pathname, origin, indexable, googleToken));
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
    generateBundle: {
      order: 'post',
      handler(_options, bundle) {
        const index = bundle['index.html'];
        if (index?.type !== 'asset' || typeof index.source !== 'string') {
          this.error('SEO requires the final Vite index.html asset.');
        }
        // Reuse the final HTML so all entry points load the same hashed assets.
        const template = index.source;
        index.source = renderSeoHtml(template, pageSeo(appRoutes.home, origin, indexable, googleToken));
        this.emitFile({
          type: 'asset',
          fileName: 'tuyen-sinh.html',
          source: renderSeoHtml(template, pageSeo(appRoutes.admissions, origin, indexable)),
        });
        this.emitFile({ type: 'asset', fileName: 'app.html', source: template });
        this.emitFile({
          type: 'asset',
          fileName: 'robots.txt',
          source: robotsTxt(origin, indexable),
        });
        const sitemap = sitemapXml(origin, indexable);
        if (sitemap) this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap });
      },
    },
  };
}
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const origin = siteOrigin(env.VITE_SITE_URL);
  return {
    plugins: [
      react(),
      seoPlugin(origin, verificationToken(env.VITE_GOOGLE_SITE_VERIFICATION)),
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
