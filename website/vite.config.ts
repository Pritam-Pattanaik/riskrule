import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig(({ isSsrBuild, mode }) => ({
  plugins: [
    react(),
    VitePWA({
      disable: Boolean(isSsrBuild),
      registerType: 'autoUpdate',
      injectRegister: 'script-defer',
      manifest: false, // keep existing /public/manifest.webmanifest referenced in index.html
      workbox: {
        // Temporary pass during Vite build; scripts/prerender.mjs regenerates dist/sw.js
        // after writing dist/spa.html and SSR pages so precache revisions match final HTML.
        globPatterns: ['assets/**/*.{js,css}'],
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
    }),
  ],
  esbuild: mode === 'production' && !isSsrBuild ? {
    drop: ['console', 'debugger'],
    legalComments: 'none',
  } : undefined,
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        configure: (proxy) => {
          proxy.on('error', (err, _req, res) => {
            // Gracefully handle backend startup / restart without unhandled error dump
            if ((err as any)?.code === 'ECONNREFUSED') {
              if (res && !res.headersSent && typeof (res as any).writeHead === 'function') {
                (res as any).writeHead(503, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: 'Backend server is booting up, please retry shortly' }));
              }
            }
          });
        },
      }
    }
  },
  build: isSsrBuild ? {
    copyPublicDir: false,
    rollupOptions: {
      output: {
        entryFileNames: '[name].mjs',
        chunkFileNames: 'assets/[name]-[hash].mjs',
        assetFileNames: 'assets/[hash][extname]',
      },
    },
  } : {
    sourcemap: false,
    minify: 'esbuild',
    cssMinify: true,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        entryFileNames: 'assets/[hash].js',
        chunkFileNames: 'assets/[hash].js',
        assetFileNames: 'assets/[hash][extname]',
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'motion-vendor': ['framer-motion'],
          'recharts-vendor': ['recharts'],
          'lightweight-vendor': ['lightweight-charts'],
          'query-vendor': ['@tanstack/react-query', 'zustand'],
          'radix-vendor': ['@radix-ui/react-dialog', '@radix-ui/react-dropdown-menu', '@radix-ui/react-tooltip'],
          'icons-vendor': ['lucide-react'],
          'ui-vendor': ['sonner', 'clsx', 'tailwind-merge'],
        },
      },
    },
  },
}))
