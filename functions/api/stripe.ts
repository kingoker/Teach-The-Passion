/**
 * POST /api/stripe: Stripe tells the site that a card payment went through, and the application turns Paid by itself.
 * The payment links carry the application number (client_reference_id = TTP-XXXX), so the right row is found in the
 * Google Sheet; without a number the newest unpaid course application with the same email is used, and a payment
 * nobody applied for becomes a new row. The amount and date go into Notes.
 * Setup (README → Заявки): Stripe → Developers → Webhooks → Add endpoint https://teachthepassion.com/api/stripe,
 * events checkout.session.completed and checkout.session.async_payment_succeeded; its signing secret goes into
 * Cloudflare as STRIPE_WEBHOOK_SECRET.
 */
import { newRef } from '../../src/lib/pay';
import { appendApplication, listApplications, sheetsReady, stamp, updateApplication, type SheetsEnv } from '../lib/sheets';

export interface StripeEnv extends SheetsEnv {
  STRIPE_WEBHOOK_SECRET?: string;
}

const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');

/** Stripe-Signature: t=<time>,v1=<HMAC-SHA256 of "t.body">; older than 5 minutes is refused */
async function verified(secret: string, header: string, body: string) {
  const pairs = header.split(',').map((p) => p.trim().split('='));
  const t = pairs.find(([k]) => k === 't')?.[1];
  const sigs = pairs.filter(([k]) => k === 'v1').map(([, v]) => v);
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const want = hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${body}`)));
  return sigs.includes(want);
}

const money = (cents: number, currency: string) =>
  new Intl.NumberFormat('en-GB', { style: 'currency', currency: currency.toUpperCase(), maximumFractionDigits: 0 }).format(cents / 100);

export async function handleStripe(request: Request, env: StripeEnv) {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { allow: 'POST' } });
  if (!env.STRIPE_WEBHOOK_SECRET || !sheetsReady(env)) return new Response('Not set up', { status: 503 });
  const body = await request.text();
  if (!(await verified(env.STRIPE_WEBHOOK_SECRET, request.headers.get('stripe-signature') || '', body))) {
    return new Response('Bad signature', { status: 400 });
  }
  const event = JSON.parse(body);
  const s = event.data?.object ?? {};
  const done = event.type === 'checkout.session.async_payment_succeeded' || (event.type === 'checkout.session.completed' && s.payment_status === 'paid');
  if (!done) return Response.json({ ok: true, skipped: event.type });

  const ref = typeof s.client_reference_id === 'string' ? s.client_reference_id : '';
  const email = String(s.customer_details?.email || s.customer_email || '').trim();
  const name = String(s.customer_details?.name || '').trim();
  const note = `Paid ${money(s.amount_total ?? 0, s.currency || 'eur')} by card, ${stamp()}`;

  const all = await listApplications(env);
  const match =
    all.find((a) => ref && a.ref === ref) ??
    all.find((a) => email && a.type === 'Course' && a.status !== 'Paid' && a.email.toLowerCase() === email.toLowerCase());
  if (match) {
    await updateApplication(env, match.ref, { status: 'Paid', notes: match.notes ? `${match.notes}\n${note}` : note });
  } else {
    await appendApplication(env, {
      Date: stamp(),
      Ref: /^TTP-[A-Z0-9]{4}$/.test(ref) ? ref : newRef(),
      Type: 'Course',
      Name: name || email,
      Email: email,
      Status: 'Paid',
      Notes: `${note}. Paid through the payment link, no application on the site.`,
    });
  }
  return Response.json({ ok: true });
}
