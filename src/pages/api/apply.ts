import type { APIRoute } from 'astro';
import { getEntry } from 'astro:content';
import { Resend } from 'resend';
import site from '../../data/site.json';

export const prerender = false;

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const clip = (v: FormDataEntryValue | null, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

const TYPES = { intensive: 'Intensive application', workshop: 'Workshop booking', studio: 'Studio hosting enquiry' } as const;
type Kind = keyof typeof TYPES;

export const POST: APIRoute = async ({ request, redirect }) => {
  const wantsJson = (request.headers.get('accept') || '').includes('application/json');
  const fail = (error: string, status = 400) =>
    wantsJson ? Response.json({ error }, { status }) : new Response(error, { status, headers: { 'content-type': 'text/plain; charset=utf-8' } });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail('The form could not be read.');
  }

  // Bots fill in hidden fields. Pretend all is well.
  if (clip(form.get('company_url'))) return wantsJson ? Response.json({ ok: true }) : redirect('/apply/thanks', 303);

  const type = (clip(form.get('type')) || 'intensive') as Kind;
  if (!(type in TYPES)) return fail('Unknown request type.');

  const data = {
    name: clip(form.get('name'), 120),
    email: clip(form.get('email'), 200),
    instagram: clip(form.get('instagram'), 120),
    city: clip(form.get('city'), 120),
    experience: clip(form.get('experience'), 60),
    teaching: clip(form.get('teaching'), 60),
    workshop: clip(form.get('workshop'), 120),
    studio: clip(form.get('studio'), 160),
    website: clip(form.get('website'), 300),
    message: clip(form.get('message'), 4000),
    consent: form.get('consent') === 'on',
  };

  if (!data.name || !/^\S+@\S+\.\S+$/.test(data.email) || !data.city) return fail('Please fill in your name, a valid email and your city.');
  if (type === 'studio' && !data.studio) return fail('Please add your studio name.');
  if (!data.consent) return fail('Please tick the consent box so I can reply to you.');

  const workshop = type === 'workshop' && data.workshop && data.workshop !== 'notify' ? await getEntry('workshops', data.workshop) : undefined;

  const env = (k: string): string | undefined => process.env[k] || import.meta.env[k];
  const apiKey = env('RESEND_API_KEY');
  const to = env('APPLY_TO_EMAIL') || site.contact.email;
  const from = env('APPLY_FROM_EMAIL') || 'Teach the Passion <onboarding@resend.dev>';
  if (!apiKey) {
    console.error('RESEND_API_KEY is not set; application not sent', { type, email: data.email });
    return fail('Online applications are not switched on yet.', 503);
  }
  const resend = new Resend(apiKey);

  /* ---------- Email to Anastasia ---------- */
  const rows: [string, string][] = [
    ['Type', TYPES[type]],
    ['Name', data.name],
    ['Email', data.email],
    ['Instagram', data.instagram],
    ['City', data.city],
    ...(type !== 'studio' ? ([['Experience', data.experience], ['Teaching now', data.teaching]] as [string, string][]) : []),
    ...(type === 'workshop' ? ([['Workshop', workshop ? `${workshop.data.title}, ${workshop.data.city}, ${workshop.data.date.toDateString()}` : 'Notify about the next one']] as [string, string][]) : []),
    ...(type === 'studio' ? ([['Studio', data.studio], ['Website', data.website]] as [string, string][]) : []),
    ['Message', data.message],
  ];
  const table = rows
    .filter(([, v]) => v)
    .map(([k, v]) => `<tr><td style="padding:6px 16px 6px 0;color:#963b49;vertical-align:top;white-space:nowrap">${k}</td><td style="padding:6px 0;white-space:pre-wrap">${esc(v)}</td></tr>`)
    .join('');

  /* ---------- Confirmation to the applicant ---------- */
  const first = esc(data.name.split(' ')[0]);
  let body: string;
  if (type === 'intensive') {
    body = `<p>Hi ${first},</p><p>Thank you for applying to Teach the Passion. I’ve received your application and I’ll read it personally. Within a few days I’ll write to you to set up a short chat, so we can make sure the course is the right fit for you.</p><p>If you have any questions in the meantime, just reply to this email.</p>`;
  } else if (type === 'workshop') {
    const pay = workshop?.data.paymentLink;
    body = workshop
      ? `<p>Hi ${first},</p><p>Thank you for booking <strong>${esc(workshop.data.title)}</strong> in ${esc(workshop.data.city)} on ${workshop.data.date.toDateString()}${workshop.data.time ? ` at ${esc(workshop.data.time)}` : ''}${workshop.data.studio ? `, at ${esc(workshop.data.studio)}` : ''}.</p>${
          pay
            ? `<p>Your spot is held once payment is made. You can pay here:<br><a href="${esc(pay)}" style="color:#963b49">${esc(pay)}</a></p>`
            : '<p>I’ll send you the payment details shortly. Your spot is held once payment is made.</p>'
        }<p>See you in the studio.</p>`
      : `<p>Hi ${first},</p><p>Thank you. I’ll let you know as soon as the next Teaching Basics workshop is announced.</p>`;
  } else {
    body = `<p>Hi ${first},</p><p>Thank you for your interest in hosting Teach the Passion at ${esc(data.studio)}. I’ll reply personally within a few days with details and possible dates.</p>`;
  }
  const confirmation = `<div style="font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:#363132;max-width:560px">${body}<p>Warmly,<br>Anastasia<br>Teach the Passion</p><p style="font-size:13px;color:#ad9195"><a href="https://www.teachthepassion.com" style="color:#963b49">teachthepassion.com</a> · Instagram ${site.contact.instagramHandle}</p></div>`;

  try {
    const [admin, applicant] = await Promise.all([
      resend.emails.send({
        from,
        to,
        replyTo: data.email,
        subject: `${TYPES[type]}: ${data.name}`,
        html: `<div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;color:#363132"><h2 style="font-weight:400">${TYPES[type]}</h2><table>${table}</table></div>`,
      }),
      resend.emails.send({
        from,
        to: data.email,
        replyTo: to,
        subject: type === 'workshop' ? 'Your workshop booking with Teach the Passion' : 'We received your message, Teach the Passion',
        html: confirmation,
      }),
    ]);
    if (admin.error) throw new Error(admin.error.message);
    if (applicant.error) console.error('Confirmation email failed', applicant.error);
  } catch (err) {
    console.error('Resend error', err);
    return fail('Your message could not be sent right now.', 502);
  }

  return wantsJson ? Response.json({ ok: true }) : redirect('/apply/thanks', 303);
};
