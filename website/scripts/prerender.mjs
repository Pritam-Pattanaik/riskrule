import { access, copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { constants as fsConstants } from 'node:fs';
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
const renderedHtmlFiles = ['spa.html'];
await writeFile(new URL('spa.html', dist), withMetadata('/app'));

for (const path of publicPaths) {
  const file =
    path === '/'
      ? 'index.html'
      : path === '/blog' || path.startsWith('/blog/')
        ? `${path.slice(1)}/index.html`
        : `${path.slice(1)}.html`;
  const app = await renderPage(path);
  const html = withMetadata(path).replace(rootSlot, () => `<div id="root" data-prerender-path="${path}">${app}</div>`);
  await mkdir(new URL('.', new URL(file, dist)), { recursive: true });
  await writeFile(new URL(file, dist), html);
  renderedHtmlFiles.push(file);
}

// Verify every /assets/... reference in prerendered HTML exists in dist/assets/
for (const file of renderedHtmlFiles) {
  const html = await readFile(new URL(file, dist), 'utf8');
  const assetRefs = [...html.matchAll(/(?:src|href)="\/assets\/([^"?#]+)"/g)].map(m => m[1]);
  for (const assetName of new Set(assetRefs)) {
    try {
      await access(new URL(`assets/${assetName}`, dist), fsConstants.F_OK);
    } catch {
      throw new Error(`Prerendered ${file} references missing /assets/${assetName} in dist/assets/`);
    }
  }
}

const staticSitemap = new URL('../public/sitemap.xml', import.meta.url);
let hasStaticSitemap = false;
try {
  await access(staticSitemap, fsConstants.F_OK);
  hasStaticSitemap = true;
} catch {
  // No static public/sitemap.xml present; fall back to generating from publicUrls.
}

if (hasStaticSitemap) {
  await copyFile(staticSitemap, new URL('sitemap.xml', dist));
} else {
  const urls = publicUrls.map(url => `  <url><loc>${url}</loc></url>`).join('\n');
  await writeFile(new URL('sitemap.xml', dist),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
}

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
    'assets/**/*.{js,css,png,svg}',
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
        /^\/(?:|workspace|features|ai-coach|prop-traders|pricing|faq|blog(?:\/[^/]+)?\/?|changelog|about|privacy|cookie-policy|terms)$/.test(url.pathname),
      handler: 'NetworkFirst',
      options: {
        cacheName: 'riskrule-public-pages',
        networkTimeoutSeconds: 3,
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
console.log(`Prerendered ${publicPaths.length} public pages, ${hasStaticSitemap ? 'preserved public/sitemap.xml' : 'generated sitemap.xml'}, and built sw.js (${count} precached files, ${(size / 1024).toFixed(1)} KB)`);
