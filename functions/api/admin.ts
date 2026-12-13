/**
 * Admin API for the Applications page (/admin/applications). Everything here needs the admin password:
 *   ADMIN_PASSWORD   (secret) the password Anastasia types on the Applications page
 *
 *   POST  /api/admin/login               { password }  → sets a signed cookie for 30 days
 *   POST  /api/admin/logout
 *   GET   /api/admin/applications        → { applications, statuses }
 *   PATCH /api/admin/applications/:ref   { status?, notes? }
 *   DELETE /api/admin/applications/:ref  removes the row from the sheet
 */
import { listApplications, updateApplication, deleteApplication, sheetsReady, STATUSES, type SheetsEnv } from '../lib/sheets';

export interface AdminEnv extends SheetsEnv {
  ADMIN_PASSWORD?: string;
}

const COOKIE = 'ttp_admin';
const DAYS = 30;
const enc = new TextEncoder();

const json = (data: unknown, status = 200, headers: HeadersInit = {}) =>
  Response.json(data, { status, headers: { 'cache-control': 'no-store', ...headers } });

async function hmac(secret: string, msg: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(msg));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Compare without leaking how many characters matched */
const same = (a: string, b: string) => {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
};

async function signedIn(request: Request, env: AdminEnv) {
  const raw = (request.headers.get('cookie') || '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`));
  if (!raw || !env.ADMIN_PASSWORD) return false;
  const [until, sig] = decodeURIComponent(raw.slice(COOKIE.length + 1)).split('.');
  if (!until || !sig || Number(until) < Date.now()) return false;
  return same(sig, await hmac(env.ADMIN_PASSWORD, `admin:${until}`));
}

export async function handleAdmin(request: Request, env: AdminEnv, pathname: string): Promise<Response> {
  const path = pathname.replace(/\/+$/, '');
  const method = request.method;
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';

  if (!env.ADMIN_PASSWORD) return json({ error: 'The admin password is not set yet (ADMIN_PASSWORD).', setup: true }, 503);

  if (path === '/api/admin/login' && method === 'POST') {
    const body = (await request.json().catch(() => ({}))) as { password?: string };
    if (!same(String(body.password || ''), env.ADMIN_PASSWORD)) {
      await new Promise((r) => setTimeout(r, 600)); // slows down guessing
      return json({ error: 'Wrong password.' }, 401);
    }
    const until = Date.now() + DAYS * 864e5;
    const value = `${until}.${await hmac(env.ADMIN_PASSWORD, `admin:${until}`)}`;
    return json({ ok: true }, 200, {
      'set-cookie': `${COOKIE}=${encodeURIComponent(value)}; Path=/api/admin; Max-Age=${DAYS * 86400}; HttpOnly; SameSite=Strict${secure}`,
    });
  }

  if (path === '/api/admin/logout' && method === 'POST') {
    return json({ ok: true }, 200, { 'set-cookie': `${COOKIE}=; Path=/api/admin; Max-Age=0; HttpOnly; SameSite=Strict${secure}` });
  }

  if (!(await signedIn(request, env))) return json({ error: 'Please sign in.' }, 401);
  if (!sheetsReady(env)) return json({ error: 'Google Sheets is not connected yet (GOOGLE_SHEET_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY).', setup: true }, 503);

  try {
    if (path === '/api/admin/applications' && method === 'GET') {
      return json({ applications: await listApplications(env), statuses: STATUSES, sheet: `https://docs.google.com/spreadsheets/d/${env.GOOGLE_SHEET_ID}/edit` });
    }
    const m = path.match(/^\/api\/admin\/applications\/(TTP-[A-Z0-9]{4})$/);
    if (m && method === 'PATCH') {
      const body = (await request.json().catch(() => ({}))) as { status?: string; notes?: string };
      const updated = await updateApplication(env, m[1], body);
      return updated ? json({ application: updated }) : json({ error: 'This application is no longer in the sheet.' }, 404);
    }
    if (m && method === 'DELETE') {
      return (await deleteApplication(env, m[1])) ? json({ ok: true }) : json({ error: 'This application is no longer in the sheet.' }, 404);
    }
  } catch (err) {
    console.error('Admin API error', err);
    return json({ error: 'Google Sheets did not answer. Try again in a minute.' }, 502);
  }

  return json({ error: 'Not found.' }, 404);
}
