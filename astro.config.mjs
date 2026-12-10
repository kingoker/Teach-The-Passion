// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

/**
 * Dev only: serve public/admin/index.html (Sveltia CMS) for /admin and /admin/, as Cloudflare Pages does in production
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

// Static site for Cloudflare Pages (free). The application form is handled by functions/api/apply.ts.
export default defineConfig({
  site: 'https://www.teachthepassion.com',
  output: 'static',
  trailingSlash: 'ignore',
  integrations: [adminIndex, sitemap({ filter: (page) => !page.includes('/admin') && !/\/(thanks|pay|paid)\/?$/.test(new URL(page).pathname) })],
  vite: { plugins: [tailwindcss()] },
});
