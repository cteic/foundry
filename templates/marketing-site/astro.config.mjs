import AstroPWA from '@vite-pwa/astro';
import { defineConfig } from 'astro/config';

function precacheUrl(url) {
  if (url === 'index.html') return '/';
  if (url === '404.html') return '404';
  return url.replace(/\/index\.html$/, '/');
}

// Change `site`, the manifest names and the colours for your product.
export default defineConfig({
  output: 'static',
  site: 'https://example.com',
  build: {
    // One request before first paint: the CSS ships inside each page.
    inlineStylesheets: 'always',
  },
  integrations: [
    AstroPWA({
      registerType: 'autoUpdate',
      injectRegister: 'inline',
      manifest: {
        name: 'Example Product',
        short_name: 'Example',
        start_url: '/',
        display: 'standalone',
        background_color: '#0f2238',
        theme_color: '#0f2238',
        icons: [
          { src: 'img/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'img/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      workbox: {
        // No page fallback. On a multi-page site it answers any page not yet
        // in the cache with that fallback, even online, during the first visit.
        navigateFallback: null,
        // The links use directory URLs with a trailing slash. Keep those exact
        // cache keys and retain the template's existing /404 fallback.
        manifestTransforms: [
          async (entries) => ({
            manifest: entries.map((entry) => ({
              ...entry,
              url: precacheUrl(entry.url),
            })),
            warnings: [],
          }),
        ],
        // Precache the page shell and one font subset, never the media.
        globPatterns: ['**/*.{css,js,html,svg,ico}', '_astro/open-sans-latin-wght-normal.*.woff2'],
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.destination === 'image',
            handler: 'CacheFirst',
            options: {
              cacheName: 'images',
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
        ],
      },
    }),
  ],
});
