// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { existsSync, readFileSync } from 'node:fs';

/** Keys from .dev.vars (KEY=value per line, "quoted" values may contain \n), read on every request so edits apply at once */
function readDevVars() {
  /** @type {Record<string, string>} */
  const env = {};
  if (!existsSync('.dev.vars')) return env;
  for (const line of readFileSync('.dev.vars', 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2];
    if (/^".*"$/.test(v) || /^'.*'$/.test(v)) v = v.slice(1, -1);
    env[m[1]] = v;
  }
  return env;
}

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
      // Dev only: the form (/api/apply) and the Applications API (/api/admin/*) run here with the same code as on
      // Cloudflare and the keys from .dev.vars, so a local application is saved to the real Google Sheet and sends real
      // emails. It is marked as a test ([Test] in the subject, a note in the sheet). DEV_TO_EMAIL in .dev.vars sends
      // the notification there instead of to Anastasia, without the hidden copy.
      server.middlewares.use(async (/** @type {import('node:http').IncomingMessage} */ req, /** @type {import('node:http').ServerResponse} */ res, /** @type {() => void} */ next) => {
        const url = new URL(req.url ?? '/', `http://${req.headers.host}`);
        const isApply = url.pathname === '/api/apply' || url.pathname === '/api/apply/';
        const isStripe = url.pathname === '/api/stripe';
        if (!isApply && !isStripe && !url.pathname.startsWith('/api/admin/')) return next();
        try {
          /** @type {Record<string, string>} */
          const env = { ...readDevVars(), LOCAL_TEST: '1' };
          if (env.DEV_TO_EMAIL) Object.assign(env, { APPLY_TO_EMAIL: env.DEV_TO_EMAIL, APPLY_BCC_EMAIL: '' });
          const chunks = [];
          for await (const c of req) chunks.push(c);
          const request = new Request(url, {
            method: req.method,
            headers: /** @type {Record<string, string>} */ (req.headers),
            body: ['GET', 'HEAD'].includes(req.method ?? 'GET') ? undefined : Buffer.concat(chunks),
          });
          /** @type {Response} */
          let response;
          if (isApply) {
            const { onRequestPost } = await server.ssrLoadModule('/functions/api/apply.ts');
            response = req.method === 'POST' ? await onRequestPost({ request, env }) : new Response('Method not allowed', { status: 405 });
          } else if (isStripe) {
            const { handleStripe } = await server.ssrLoadModule('/functions/api/stripe.ts');
            response = await handleStripe(request, env);
          } else {
            const { handleAdmin } = await server.ssrLoadModule('/functions/api/admin.ts');
            response = await handleAdmin(request, env, url.pathname);
          }
          res.statusCode = response.status;
          response.headers.forEach((v, k) => res.setHeader(k, v));
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch (err) {
          console.error('[api]', err);
          res.statusCode = 500;
          res.setHeader('content-type', 'application/json');
          res.end(JSON.stringify({ error: String(err) }));
        }
      });
    },
  },
};

// Static site for Cloudflare Pages (free). The application form is handled by functions/api/apply.ts.
export default defineConfig({
  site: 'https://teachthepassion.com',
  output: 'static',
  trailingSlash: 'ignore',
  integrations: [adminIndex, sitemap({ filter: (page) => !page.includes('/admin') && !/\/(thanks|pay|paid)\/?$/.test(new URL(page).pathname) })],
  vite: { plugins: [tailwindcss()] },
});
