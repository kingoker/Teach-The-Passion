/**
 * Builds the emails the site sends to dancers and studios after they use the form.
 * The texts live in src/data/emails/*.json and are edited in the admin (Emails).
 * One file serves both places, so the admin preview is exactly what people receive:
 *   - functions/api/apply.ts imports it to send the real email;
 *   - /admin loads it to draw the preview.
 *
 * Text rules, the same in every field:
 *   an empty line starts a new paragraph, a single line break stays a line break,
 *   {name}, {ref}, {price}, {workshop}, {studio} are replaced with the real values.
 */

const WINE = '#963b49';

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Replace {placeholders}; values are escaped, unknown placeholders are left as they are. */
export const fill = (text, vars) =>
  esc(text).replace(/\{(\w+)\}/g, (m, key) => (vars[key] != null && vars[key] !== '' ? esc(vars[key]) : m));

/** Plain text to <p> paragraphs: an empty line separates paragraphs, a single line break stays. */
export const paragraphs = (text, vars, style = '') =>
  String(text ?? '')
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p${style ? ` style="${style}"` : ''}>${fill(p, vars).replace(/\n/g, '<br>')}</p>`)
    .join('');

const button = (href, text, filled) =>
  `<a href="${esc(href)}" style="display:inline-block;padding:13px 26px;border-radius:999px;${
    filled ? `background:${WINE};color:#fff` : `border:1px solid ${WINE};color:${WINE}`
  };text-decoration:none;font-weight:600">${esc(text)}</a>`;

/**
 * @param {object} o
 * @param {'course'|'workshop'|'studio'} o.kind
 * @param {{course:object, workshop:object, studio:object, signature:object}} o.emails  texts from src/data/emails
 * @param {{name?:string, ref?:string, workshop?:string, studio?:string, instagram?:string}} o.vars
 * @param {null|{amount:number, early:boolean, url:string, other:{url:string, button:string, label:string}[]}} [o.pay]
 *        card payment for the course (null when Stripe links are off); urls already carry the dancer's email
 * @returns {{subject:string, html:string}}
 */
export function renderEmail({ kind, emails, vars, pay = null }) {
  const t = emails[kind] || {};
  const v = {
    name: String(vars.name || '').trim().split(/\s+/)[0] || 'there',
    ref: vars.ref || '',
    workshop: vars.workshop || 'the next date',
    studio: vars.studio || 'your studio',
    price: '',
  };

  let body = paragraphs(t.text, v);

  if (kind === 'course') {
    if (pay && pay.url) {
      v.price = `${pay.early ? 'early bird, ' : ''}€${Number(pay.amount).toLocaleString('en-GB')}`;
      const parts = (pay.other || []).filter((o) => o.url);
      const missing = parts.length < (pay.other || []).length;
      const note = [t.payNote, missing ? t.askForLink : '', t.noRush].map((s) => String(s || '').trim()).filter(Boolean).join(' ');
      body +=
        paragraphs(t.payIntro, v) +
        `<p style="margin:24px 0 12px">${button(pay.url, `Pay €${Number(pay.amount).toLocaleString('en-GB')} by card`, true)}</p>` +
        parts.map((o) => `<p style="margin:0 0 12px">${button(o.url, `${o.button} (${String(o.label).toLowerCase()})`, false)}</p>`).join('') +
        paragraphs(note, v);
    }
    body += paragraphs(t.after, v);
  }

  const signature = paragraphs(emails.signature?.text, v);
  const footer = `<p style="font-size:13px;color:#ad9195"><a href="https://teachthepassion.com" style="color:${WINE}">teachthepassion.com</a>${
    vars.instagram ? ` · Instagram ${esc(vars.instagram)}` : ''
  }</p>`;

  const subject = String(t.subject || 'Your message to Teach the Passion').replace(/\{(\w+)\}/g, (m, key) => (v[key] ? v[key] : m));
  const html = `<div style="font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:#363132;max-width:560px">${body}${signature}${footer}</div>`;
  return { subject, html };
}
