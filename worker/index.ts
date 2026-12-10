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
  APPLY_BCC_EMAIL?: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;
    const isApi = pathname === '/api/apply' || pathname === '/api/apply/';
    // One address for Google and visitors: teachthepassion.com → www.teachthepassion.com.
    // Never for the form: a redirected POST from the page becomes a cross-origin request and fails ("Failed to fetch").
    if (url.hostname === 'teachthepassion.com' && !isApi) {
      url.hostname = 'www.teachthepassion.com';
      return Response.redirect(url.toString(), 301);
    }
    if (isApi) {
      if (request.method === 'POST') return onRequestPost({ request, env });
      return new Response('Method not allowed', { status: 405, headers: { allow: 'POST' } });
    }
    return env.ASSETS.fetch(request);
  },
};
