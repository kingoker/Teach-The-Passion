/**
 * Cloudflare Pages Function: POST /api/apply
 * Sends the application to Anastasia and a short confirmation to the dancer, through Resend (free up to 3,000 emails a month).
 * Environment variables (Cloudflare → Pages project → Settings → Variables and Secrets):
 *   RESEND_API_KEY   (secret) key from resend.com
 *   APPLY_TO_EMAIL   where applications arrive, default teachthepassion@gmail.com
 *   APPLY_FROM_EMAIL sender from a domain verified in Resend, e.g. "Teach the Passion <hello@teachthepassion.com>"
 *   APPLY_BCC_EMAIL  optional hidden copy of every email the site sends (comma-separated for several addresses)
 */
import site from '../../src/data/site.json';
import { getCoursePayment, withEmail, newRef } from '../../src/lib/pay';

interface Env {
  RESEND_API_KEY?: string;
  APPLY_TO_EMAIL?: string;
  APPLY_FROM_EMAIL?: string;
  APPLY_BCC_EMAIL?: string;
}

const TYPES = { intensive: 'Course application', workshop: 'Workshop booking', studio: 'Studio hosting enquiry' } as const;
type Kind = keyof typeof TYPES;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const clip = (v: FormDataEntryValue | null, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  const wantsJson = (request.headers.get('accept') || '').includes('application/json');
  const ok = () => (wantsJson ? Response.json({ ok: true }) : Response.redirect(new URL('/thanks', request.url).toString(), 303));
  const fail = (error: string, status = 400) =>
    wantsJson ? Response.json({ error }, { status }) : new Response(error, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail('The form could not be read.');
  }

  // Honeypot: bots fill in hidden fields. Pretend all is well.
  if (clip(form.get('company_url'))) return ok();

  const type = (clip(form.get('type')) || 'intensive') as Kind;
  if (!(type in TYPES)) return fail('Unknown request type.');

  const d = {
    name: clip(form.get('name'), 120),
    email: clip(form.get('email'), 200),
    instagram: clip(form.get('instagram'), 120),
    city: clip(form.get('city'), 120),
    experience: clip(form.get('experience'), 60),
    workshop: clip(form.get('workshop'), 200),
    studio: clip(form.get('studio'), 160),
    message: clip(form.get('message'), 4000),
    consent: form.get('consent') === 'on',
    // Application number made in the browser (TTP-XXXX); the server makes one if it's missing
    ref: /^TTP-[A-Z0-9]{4}$/.test(clip(form.get('ref'), 12)) ? clip(form.get('ref'), 12) : newRef(),
  };
  if (!d.name || !/^\S+@\S+\.\S+$/.test(d.email) || !d.city) return fail('Please fill in your name, a valid email and your city.');
  if (type === 'studio' && !d.studio) return fail('Please add your studio name.');
  if (!d.consent) return fail('Please tick the box so I can reply to you.');

  if (!env.RESEND_API_KEY) {
    console.error('RESEND_API_KEY is not set; application not sent');
    return fail('Online applications are not switched on yet.', 503);
  }
  const to = env.APPLY_TO_EMAIL || site.contact.email;
  const from = env.APPLY_FROM_EMAIL || 'Teach the Passion <onboarding@resend.dev>';

  const rows: [string, string][] = [
    ['Type', TYPES[type]],
    ['Application', type === 'intensive' ? d.ref : ''],
    ['Name', d.name],
    ['Email', d.email],
    ['Instagram', d.instagram],
    ['City', d.city],
    ['Experience', type === 'studio' ? '' : d.experience],
    ['Workshop', type === 'workshop' ? d.workshop || 'Next one, not chosen yet' : ''],
    ['Studio', type === 'studio' ? d.studio : ''],
    ['Message', d.message],
  ];
  const table = rows
    .filter(([, v]) => v)
    .map(([k, v]) => `<tr><td style="padding:6px 16px 6px 0;color:#963b49;vertical-align:top;white-space:nowrap">${k}</td><td style="padding:6px 0;white-space:pre-wrap">${esc(v)}</td></tr>`)
    .join('');

  const first = esc(d.name.split(' ')[0]);
  // Course: the same Stripe link the dancer saw after sending the form
  const pay = type === 'intensive' ? getCoursePayment() : null;
  const btn = (href: string, text: string, filled: boolean) =>
    `<a href="${esc(href)}" style="display:inline-block;padding:13px 26px;border-radius:999px;${filled ? 'background:#963b49;color:#fff' : 'border:1px solid #963b49;color:#963b49'};text-decoration:none;font-weight:600">${text}</a>`;
  const parts = pay?.other.filter((o) => o.url) ?? [];
  const payBlock = pay
    ? `<p>If you already know you’re in, you can hold your spot right away (${pay.early ? 'early bird, ' : ''}€${pay.amount}):</p>` +
      `<p style="margin:24px 0 12px">${btn(withEmail(pay.url, d.email, d.ref), `Pay €${pay.amount} by card`, true)}</p>` +
      parts.map((o) => `<p style="margin:0 0 12px">${btn(withEmail(o.url, d.email, d.ref), `${esc(o.button)} (${esc(o.label.toLowerCase())})`, false)}</p>`).join('') +
      `<p>It opens Stripe’s secure payment page. Your spot is held as soon as the payment comes in.${parts.length < pay.other.length ? ' Prefer to pay in parts or start with a deposit? Just reply and I’ll send you that link.' : ''} No rush either: you can also pay after we’ve talked.</p>`
    : '';
  const body =
    type === 'intensive'
      ? `<p>Hi ${first},</p><p>Thank you for applying to Teach the Passion. I’ll read your application personally and write to you within a few days to set up a short chat, so we can get to know each other before the course.</p>${payBlock}<p>If you have questions in the meantime, just reply to this email.</p>`
      : type === 'workshop'
        ? `<p>Hi ${first},</p><p>Thank you for your interest in the Teaching Basics workshop${d.workshop ? ` (${esc(d.workshop)})` : ''}. I’ll write to you shortly with the details and how to pay. Your spot is held once payment is made.</p>`
        : `<p>Hi ${first},</p><p>Thank you for your interest in hosting Teach the Passion at ${esc(d.studio)}. I’ll reply personally within a few days with details and possible dates.</p>`;
  const confirmation = `<div style="font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:#363132;max-width:560px">${body}<p>Warmly,<br>Anastasia<br>Teach the Passion</p><p style="font-size:13px;color:#ad9195"><a href="https://www.teachthepassion.com" style="color:#963b49">teachthepassion.com</a> · Instagram ${site.contact.instagramHandle}</p></div>`;

  // Hidden copy of every email (the notification and the dancer's confirmation), if APPLY_BCC_EMAIL is set
  const bcc = (env.APPLY_BCC_EMAIL || '').split(',').map((s) => s.trim()).filter(Boolean);
  const send = (payload: Record<string, unknown>) =>
    fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify(bcc.length ? { ...payload, bcc } : payload),
    });

  try {
    const [admin, applicant] = await Promise.all([
      send({
        from,
        to,
        reply_to: d.email,
        subject: `${TYPES[type]}: ${d.name}${type === 'intensive' ? ` · ${d.ref}` : ''}`,
        html: `<div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;color:#363132"><h2 style="font-weight:400">${TYPES[type]}</h2><table>${table}</table></div>`,
      }),
      send({ from, to: d.email, reply_to: to, subject: type === 'intensive' ? `Your application to Teach the Passion · ${d.ref}` : 'Your message to Teach the Passion', html: confirmation }),
    ]);
    if (!admin.ok) throw new Error(`Resend ${admin.status}: ${await admin.text()}`);
    if (!applicant.ok) console.error('Confirmation email failed', applicant.status, await applicant.text());
  } catch (err) {
    console.error('Resend error', err);
    return fail('Your message couldn’t be sent right now.', 502);
  }

  return ok();
};
