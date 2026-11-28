// @ts-check
import { defineConfig } from 'astro/config';
import vercel from '@astrojs/vercel';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

/**
 * Dev only: serve public/admin/index.html (Sveltia CMS) for /admin and /admin/, as Vercel does in production
 * @type {import('astro').AstroIntegration}
 */
const adminIndex = {
  name: 'admin-index',
  hooks: {
    'astro:server:setup': ({ server }) => {
      server.middlewares.use((/** @type {import('node:http').IncomingMessage} */ req, /** @type {unknown} */ _res, /** @type {() => void} */ next) => {
        const [path, query] = (req.url ?? '').split('?');
        if (path === '/admin' || path === '/admin/') req.url = `/admin/index.html${query ? `?${query}` : ''}`;
        next();
      });
    },
  },
};

export default defineConfig({
  site: 'https://www.teachthepassion.com',
  output: 'static',
  adapter: vercel(),
  integrations: [adminIndex, sitemap({ filter: (page) => !page.includes('/admin') && !page.includes('/apply/thanks') })],
  vite: { plugins: [tailwindcss()] },
});
