/**
 * Cloudflare Worker (deployed with `npx wrangler deploy`, see wrangler.jsonc).
 * Serves the static site from dist/, the application form (POST /api/apply), the admin's Applications (/api/admin/*)
 * and Stripe's payment notices (POST /api/stripe).
 */
import { onRequestPost } from '../functions/api/apply';
import { handleAdmin } from '../functions/api/admin';
import { handleStripe } from '../functions/api/stripe';

interface Env {
  ASSETS: { fetch: (request: Request) => Promise<Response> };
  RESEND_API_KEY?: string;
  APPLY_TO_EMAIL?: string;
  APPLY_FROM_EMAIL?: string;
  APPLY_BCC_EMAIL?: string;
  ADMIN_PASSWORD?: string;
  GOOGLE_SHEET_ID?: string;
  GOOGLE_SERVICE_ACCOUNT_EMAIL?: string;
  GOOGLE_PRIVATE_KEY?: string;
  GOOGLE_SHEET_TAB?: string;
  STRIPE_WEBHOOK_SECRET?: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;
    const isApi = pathname === '/api/apply' || pathname === '/api/apply/';
    if (isApi) {
      if (request.method === 'POST') return onRequestPost({ request, env });
      return new Response('Method not allowed', { status: 405, headers: { allow: 'POST' } });
    }
    if (pathname.startsWith('/api/admin/')) return handleAdmin(request, env, pathname);
    if (pathname === '/api/stripe') return handleStripe(request, env);
    return env.ASSETS.fetch(request);
  },
};
