import site from '../data/site.json';

const euro = (n: number) => `€${n.toLocaleString('en-GB')}`;

/**
 * Card payment for the course through Stripe Payment Links (set in the admin: Site → Prices → Card payment).
 * `now` is the price shown on the page today (early bird or full); `other` are the ways to pay in parts.
 * An option without a link is still listed: the page then offers "ask me for this link" instead of a button.
 * Returns null when there is no link for today's price, so the site falls back to "I'll send you a link".
 */
export function getCoursePayment() {
  const { pricing } = site;
  const { links, showAfterApply } = pricing.payment;
  const early = pricing.earlyBird.enabled;
  const amount = early ? pricing.earlyBird.price : pricing.full;
  const url = (early ? links.earlyBird : links.full).trim();
  if (!showAfterApply || !url) return null;
  const parts = [pricing.installments.first, ...pricing.installments.rest];
  const other = [
    {
      key: 'installments',
      label: `In ${parts.length} payments`,
      note: parts.map(euro).join(' + '),
      button: `Pay the first ${euro(parts[0])}`,
      ask: `in ${parts.length} payments`,
      detail: `The next ${parts.length - 1} payments come as separate links before the start.`,
      url: links.installments.trim(),
    },
    {
      key: 'deposit',
      label: 'Deposit first',
      note: euro(pricing.deposit),
      button: `Pay the ${euro(pricing.deposit)} deposit`,
      ask: `a ${euro(pricing.deposit)} deposit first`,
      detail: `The rest is due ${pricing.balanceDue}.`,
      url: links.deposit.trim(),
    },
  ];
  return { amount, early, full: pricing.full, url, other };
}

/**
 * Stripe Payment Links accept ?prefilled_email= (so she doesn't type her email twice)
 * and ?client_reference_id= (so the payment in Stripe shows which application it belongs to).
 */
export const withEmail = (url: string, email: string, ref = '') => {
  const u = new URL(url);
  if (email) u.searchParams.set('prefilled_email', email);
  if (/^[\w-]{1,200}$/.test(ref)) u.searchParams.set('client_reference_id', ref);
  return u.toString();
};

/** Short application number, e.g. TTP-7K3Q: in her email, in Anastasia's email and on the Stripe payment. */
export const newRef = () => {
  const abc = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const pick = crypto.getRandomValues(new Uint8Array(4));
  return `TTP-${Array.from(pick, (n) => abc[n % abc.length]).join('')}`;
};
