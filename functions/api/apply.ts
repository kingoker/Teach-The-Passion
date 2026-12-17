/**
 * Cloudflare Pages Function: POST /api/apply
 * Sends the application to Anastasia and a short confirmation to the dancer, through Resend (free up to 3,000 emails a month).
 * Environment variables (Cloudflare → Pages project → Settings → Variables and Secrets):
 *   RESEND_API_KEY   (secret) key from resend.com
 *   APPLY_TO_EMAIL   where applications arrive, default teachthepassion@gmail.com
 *   APPLY_FROM_EMAIL sender from a domain verified in Resend, e.g. "Teach the Passion <hello@teachthepassion.com>"
 *   APPLY_BCC_EMAIL  optional hidden copy of every email the site sends (comma-separated for several addresses)
 *   GOOGLE_*         optional: also save every application as a row in a Google Sheet (see functions/lib/sheets.ts)
 */
import site from '../../src/data/site.json';
import { getCoursePayment, withEmail, newRef } from '../../src/lib/pay';
// Texts of the emails to dancers and studios, edited in the admin (Emails); the same builder draws the admin preview
import course from '../../src/data/emails/course.json';
import workshop from '../../src/data/emails/workshop.json';
import studio from '../../src/data/emails/studio.json';
import signature from '../../src/data/emails/signature.json';
import { renderEmail } from '../../public/admin/emails.js';
import { appendApplication, sheetsReady, stamp, type SheetsEnv } from '../lib/sheets';

interface Env extends SheetsEnv {
  RESEND_API_KEY?: string;
  APPLY_TO_EMAIL?: string;
  APPLY_FROM_EMAIL?: string;
  APPLY_BCC_EMAIL?: string;
  /** Set only by local dev (astro.config.mjs): the application is a test from the computer */
  LOCAL_TEST?: string;
}

const TYPES = { intensive: 'Course application', workshop: 'Workshop booking', studio: 'Studio hosting enquiry' } as const;
type Kind = keyof typeof TYPES;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const clip = (v: FormDataEntryValue | null, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Seconds a person needs at least to fill in the form; bots send it at once */
const MIN_FILL_MS = 3000;

/** Why this looks like a bot, or '' for a real application */
export const spamReason = (form: FormData): string => {
  // Honeypots: hidden fields a person never sees
  if (clip(form.get('company_url')) || clip(form.get('website'))) return 'honeypot';
  // Set by the page's script on sending; bots that post straight to /api/apply don't have it
  const check = clip(form.get('ttp_check'), 20);
  if (!/^\d+$/.test(check)) return 'no-check';
  if (Number(check) < MIN_FILL_MS) return 'too-fast';
  // Link spam: real applications rarely carry more than a couple of links
  const text = [form.get('name'), form.get('city'), form.get('studio'), form.get('message')].map((v) => clip(v, 4000)).join(' ');
  if (/\[url=|<a\s+href/i.test(text)) return 'link-markup';
  if ((text.match(/https?:\/\//gi) || []).length > 2) return 'many-links';
  if (/https?:\/\/|www\./i.test(clip(form.get('name'), 120))) return 'link-in-name';
  return '';
};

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

  // Spam: answer "ok" so the bot doesn't try again, but send nothing and save nothing
  const spam = spamReason(form);
  if (spam) {
    console.log('Spam application dropped:', spam, clip(form.get('name'), 60), clip(form.get('email'), 80));
    return ok();
  }

  const type = (clip(form.get('type')) || 'intensive') as Kind;
  if (!(type in TYPES)) return fail('Unknown request type.');

  const d = {
    name: clip(form.get('name'), 120),
    email: clip(form.get('email'), 200),
    phone: clip(form.get('phone'), 40),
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
  if (d.phone.replace(/\D/g, '').length < 7) return fail('Please add a phone number, with the country code, like +31 6 1234 5678.');
  if (type === 'studio' && !d.studio) return fail('Please add your studio name.');
  if (!d.consent) return fail('Please tick the box so I can reply to you.');

  if (!env.RESEND_API_KEY) {
    console.error('RESEND_API_KEY is not set; application not sent');
    return fail('Online applications are not switched on yet.', 503);
  }
  const to = env.APPLY_TO_EMAIL || site.contact.email;
  const test = env.LOCAL_TEST ? '[Test] ' : '';
  const from = env.APPLY_FROM_EMAIL || 'Teach the Passion <onboarding@resend.dev>';

  const rows: [string, string][] = [
    ['Type', TYPES[type]],
    ['Application', type === 'intensive' ? d.ref : ''],
    ['Name', d.name],
    ['Email', d.email],
    ['Phone', d.phone],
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

  // Course: the same Stripe link the dancer saw after sending the form, with her email and application number
  const coursePay = type === 'intensive' ? getCoursePayment() : null;
  const pay = coursePay
    ? {
        ...coursePay,
        url: withEmail(coursePay.url, d.email, d.ref),
        other: coursePay.other.map((o) => ({ ...o, url: o.url ? withEmail(o.url, d.email, d.ref) : '' })),
      }
    : null;
  const confirmation = renderEmail({
    kind: type === 'intensive' ? 'course' : type,
    emails: { course, workshop, studio, signature },
    vars: { name: d.name, ref: d.ref, workshop: d.workshop, studio: d.studio, instagram: site.contact.instagramHandle },
    pay,
  });

  // Hidden copy of every email (the notification and the dancer's confirmation), if APPLY_BCC_EMAIL is set
  const bcc = (env.APPLY_BCC_EMAIL || '').split(',').map((s) => s.trim()).filter(Boolean);
  const send = (payload: Record<string, unknown>) =>
    fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify(bcc.length ? { ...payload, bcc } : payload),
    });

  // Every application also becomes a row in the Google Sheet (admin → Applications). A sheet problem never loses the email.
  const saveRow = sheetsReady(env)
    ? appendApplication(env, {
        Date: stamp(),
        Ref: d.ref,
        Type: type === 'intensive' ? 'Course' : type === 'workshop' ? 'Workshop' : 'Studio',
        Name: d.name,
        Email: d.email,
        Phone: d.phone,
        Instagram: d.instagram,
        City: d.city,
        Experience: type === 'studio' ? '' : d.experience,
        Workshop: type === 'workshop' ? d.workshop || 'Next one, not chosen yet' : '',
        Studio: type === 'studio' ? d.studio : '',
        Message: d.message,
        Notes: env.LOCAL_TEST ? 'Test from the local site' : '',
      }).catch((err) => console.error('Google Sheets: application not saved', d.ref, err))
    : Promise.resolve();

  try {
    const [admin, applicant] = await Promise.all([
      send({
        from,
        to,
        reply_to: d.email,
        subject: `${test}${TYPES[type]}: ${d.name}${type === 'intensive' ? ` · ${d.ref}` : ''}`,
        html: `<div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;color:#363132"><h2 style="font-weight:400">${TYPES[type]}</h2><table>${table}</table></div>`,
      }),
      send({ from, to: d.email, reply_to: to, subject: test + confirmation.subject, html: confirmation.html }),
    ]);
    await saveRow;
    if (!admin.ok) throw new Error(`Resend ${admin.status}: ${await admin.text()}`);
    if (!applicant.ok) console.error('Confirmation email failed', applicant.status, await applicant.text());
  } catch (err) {
    console.error('Resend error', err);
    await saveRow;
    return fail('Your message couldn’t be sent right now.', 502);
  }

  return ok();
};
