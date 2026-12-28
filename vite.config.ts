import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { loadRawContent } from './src/content/load-node.ts';
import { checkReceipt } from './src/content/receipt.ts';
import { validateContent } from './src/content/validate.ts';

/** Oprește build-ul dacă un fișier din content/ nu respectă schema. */
const checkContent = (): Plugin => ({
  name: 'rewake-check-content',
  buildStart() {
    const errors = validateContent(loadRawContent(import.meta.dirname));
    if (errors.length) this.error(`Conținut invalid:\n- ${errors.join('\n- ')}`);
  },
});

/** Citatele nu se pot verifica pe Vercel (sources-cache/ nu se publică), deci build-ul cere dovada verificării locale. */
const requireVerified = (): Plugin => ({
  name: 'rewake-require-verified',
  apply: 'build',
  buildStart() {
    const problem = checkReceipt(import.meta.dirname);
    if (problem) this.error(problem);
  },
});

export default defineConfig({
  plugins: [
    checkContent(),
    requireVerified(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      workbox: { globPatterns: ['**/*.{js,css,html,svg,woff2,png,csv}'] },
      manifest: {
        id: '/',
        start_url: '/',
        scope: '/',
        name: 'Rewake',
        short_name: 'Rewake',
        description: 'Electronică și testare de producție, de la zero, bazate pe documentație verificată.',
        lang: 'ro',
        display: 'standalone',
        theme_color: '#0a5c46',
        background_color: '#e9edea',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  test: { include: ['tests/**/*.test.ts'] },
});
