/**
 * Live preview for the Emails section of the admin: shows the email as it lands in the inbox,
 * built by the same code that sends it (emails.js), with today's prices and Stripe links.
 */
import { renderEmail } from './emails.js';

const waitForCMS = () =>
  new Promise((resolve) => {
    const tick = () => (window.CMS?.registerPreviewTemplate ? resolve(window.CMS) : setTimeout(tick, 50));
    tick();
  });

const [CMS, live] = await Promise.all([
  waitForCMS(),
  fetch('/admin/email-sample.json')
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null),
]);

const fallback = {
  sample: { name: 'Sophie Laurent', email: 'sophie@example.com', ref: 'TTP-7K3Q', workshop: 'Berlin · 25 April 2027', studio: 'Studio Bloom', instagram: '' },
  pay: null,
  emails: { course: {}, workshop: {}, studio: {}, signature: {} },
};
const { sample, pay, emails: saved } = live || fallback;

const h = CMS.React.createElement;

/** The entry being edited, as a plain object (works with both plain and Immutable-style entries) */
const dataOf = (entry) => {
  const d = entry?.getIn ? entry.getIn(['data']) : entry?.data;
  return (d?.toJS ? d.toJS() : d) || {};
};

const ink = '#363132';
const muted = '#7a676b';
const line = '#ebdcdf';

const meta = (label, value) =>
  h('div', { style: { display: 'flex', gap: '12px', fontSize: '14px', lineHeight: '1.5' } },
    h('span', { style: { width: '56px', flex: 'none', color: muted } }, label),
    h('span', { style: { color: ink } }, value),
  );

const note = (text) =>
  h('p', { style: { margin: '16px 4px 0', fontSize: '13px', lineHeight: '1.5', color: muted } }, text);

const WHO = {
  course: 'a dancer who applied for the course',
  workshop: 'a dancer who booked a workshop',
  studio: 'a studio that wants to host you',
};

const makePreview = (kind, fileName) =>
  function EmailPreview({ entry }) {
    const emails = { ...saved, [fileName]: { ...saved[fileName], ...dataOf(entry) } };
    const toStudio = kind === 'studio';
    const { subject, html } = renderEmail({
      kind,
      emails,
      vars: { ...sample, name: toStudio ? 'Mia Jansen' : sample.name },
      pay: kind === 'course' ? pay : null,
    });
    const to = toStudio ? 'Mia Jansen <mia@studiobloom.nl>' : `${sample.name} <${sample.email}>`;

    return h('div', { style: { padding: '28px 24px 40px', background: '#fcf6f7', minHeight: '100%', boxSizing: 'border-box', fontFamily: "'Figtree', system-ui, sans-serif" } },
      h('p', { style: { margin: '0 4px 12px', fontSize: '13px', color: muted } }, `Preview: what ${WHO[kind]} receives`),
      h('div', { style: { maxWidth: '640px', background: '#fff', border: `1px solid ${line}`, borderRadius: '14px', overflow: 'hidden' } },
        h('div', { style: { padding: '18px 24px', borderBottom: `1px solid ${line}`, display: 'grid', gap: '4px' } },
          h('div', { style: { fontSize: '19px', fontWeight: 650, color: '#2a1f22', marginBottom: '8px', lineHeight: '1.3' } }, subject),
          meta('From', 'Anastasia · Teach the Passion'),
          meta('To', to),
        ),
        h('div', { style: { padding: '8px 24px 16px' }, dangerouslySetInnerHTML: { __html: html } }),
      ),
      kind === 'course'
        ? note(
            pay
              ? 'The Pay buttons and the price come from Course and contacts → Prices and Card payment. Buttons for links you left empty are not shown.'
              : 'Card payment is off right now (Course and contacts → Card payment), so this email goes without Pay buttons and the payment texts are skipped.',
          )
        : null,
      note('Names, the application number and the workshop are examples. The real email uses what the person typed in the form.'),
    );
  };

CMS.registerPreviewTemplate('course', makePreview('course', 'course'));
CMS.registerPreviewTemplate('workshop', makePreview('workshop', 'workshop'));
CMS.registerPreviewTemplate('studio', makePreview('studio', 'studio'));
CMS.registerPreviewTemplate('signature', makePreview('course', 'signature'));
