/**
 * Cloudflare Worker (deployed with `npx wrangler deploy`, see wrangler.jsonc).
 * Serves the static site from dist/ and handles the application form at POST /api/apply.
 */
import { onRequestPost } from '../functions/api/apply';

interface Env {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  RESEND_API_KEY?: string;
  APPLY_TO_EMAIL?: string;
  APPLY_FROM_EMAIL?: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/apply' || pathname === '/api/apply/') {
      if (request.method === 'POST') return onRequestPost({ request, env });
      return new Response('Method not allowed', { status: 405, headers: { allow: 'POST' } });
    }
    return env.ASSETS.fetch(request);
  },
};
