import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { generateSW } from 'workbox-build';

process.env.NODE_ENV = 'production';
const { renderMetadata, renderPage, publicPaths, publicUrls } = await import(
  '../node_modules/.cache/riskrule-ssr/entry-prerender.mjs'
);

const dist = new URL('../dist/', import.meta.url);
const template = await readFile(new URL('index.html', dist), 'utf8');
const metadataSlot = /<title>RiskRule<\/title>\s*<!-- page-metadata -->/;
const rootSlot = '<div id="root"></div>';

if (!metadataSlot.test(template) || !template.includes(rootSlot)) {
  throw new Error('The built HTML is missing a prerender slot.');
}

const withMetadata = path => template.replace(metadataSlot, () => renderMetadata(path));
await writeFile(new URL('spa.html', dist), withMetadata('/app'));

for (const path of publicPaths) {
  const file = path === '/' ? 'index.html' : `${path.slice(1)}.html`;
  const app = await renderPage(path);
  const html = withMetadata(path).replace(rootSlot, () => `<div id="root" data-prerender-path="${path}">${app}</div>`);
  await writeFile(new URL(file, dist), html);
}

const urls = publicUrls.map(url => `  <url><loc>${url}</loc></url>`).join('\n');
await writeFile(new URL('sitemap.xml', dist),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);

const { count, size, warnings } = await generateSW({
  globDirectory: fileURLToPath(dist),
  swDest: fileURLToPath(new URL('sw.js', dist)),
  mode: 'production',
  clientsClaim: true,
  skipWaiting: true,
  cleanupOutdatedCaches: true,
  maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
  dontCacheBustURLsMatching: /^assets\/[A-Za-z0-9_-]{8,}\./,
  globPatterns: [
    'spa.html',
    'assets/**/*.{js,css}',
    'manifest.webmanifest',
    'favicon.png',
    'icon-192x192.png',
    'icon-512x512.png',
    'apple-touch-icon.png',
  ],
  navigateFallback: '/spa.html',
  navigateFallbackAllowlist: [
    /^\/app(?:\/|$)/,
    /^\/(?:login|signin|signup|register|force-password|forgot-password|reset-password|affiliate)$/,
    /^\/org\/(?:login|signup|force-password)$/,
    /^\/r\/[^/]+$/,
  ],
  navigateFallbackDenylist: [/^\/api\//],
  runtimeCaching: [
    {
      urlPattern: /\/api\//,
      handler: 'NetworkOnly',
    },
    {
      urlPattern: ({ request, url }) =>
        request.mode === 'navigate' &&
        url.origin === self.location.origin &&
        /^\/(?:|workspace|features|ai-coach|prop-traders|pricing|faq|changelog|about|privacy|cookie-policy|terms)$/.test(url.pathname),
      handler: 'StaleWhileRevalidate',
      options: {
        cacheName: 'riskrule-public-pages',
        expiration: {
          maxEntries: 24,
          maxAgeSeconds: 24 * 60 * 60,
        },
      },
    },
    {
      urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\//i,
      handler: 'CacheFirst',
      options: {
        cacheName: 'riskrule-google-fonts',
        expiration: {
          maxEntries: 30,
          maxAgeSeconds: 30 * 24 * 60 * 60,
        },
        cacheableResponse: {
          statuses: [0, 200],
        },
      },
    },
  ],
});

if (warnings.length > 0) {
  console.warn('Service worker warnings:', warnings);
}
console.log(`Prerendered ${publicPaths.length} public pages, generated sitemap.xml, and built sw.js (${count} precached files, ${(size / 1024).toFixed(1)} KB)`);
