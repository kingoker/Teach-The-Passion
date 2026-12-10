import site from '../data/site.json';

const euro = (n: number) => `€${n.toLocaleString('en-GB')}`;

/**
 * Card payment for the course through Stripe Payment Links (set in the admin: Site → Prices → Payment links).
 * `now` is the price shown on the page today (early bird or full); `other` are extra options that have a link.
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
    { label: `In ${parts.length} payments`, note: parts.map(euro).join(' + '), url: links.installments.trim() },
    { label: 'Deposit first', note: euro(pricing.deposit), url: links.deposit.trim() },
  ];
  return { amount, early, full: pricing.full, url, other };
}

/** Stripe Payment Links accept ?prefilled_email= so the dancer doesn't type her email twice. */
export const withEmail = (url: string, email: string) => {
  const u = new URL(url);
  if (email) u.searchParams.set('prefilled_email', email);
  return u.toString();
};
