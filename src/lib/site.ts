import site from '../data/site.json';
import { getCollection } from 'astro:content';

export { site };

export const euro = (n: number) => `€${n.toLocaleString('en-GB')}`;

const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', timeZone: 'Europe/Amsterdam' });
const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'Europe/Amsterdam' });
const full = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Amsterdam' });

export const formatDate = (d: Date | string) => full.format(new Date(d));

/** "21–28 March 2027" (or "30 March – 4 April 2027") */
export function formatRange(start: string, end: string) {
  const a = new Date(start);
  const b = new Date(end);
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) {
    return `${day.format(a)}–${full.format(b)}`;
  }
  return `${dayMonth.format(a)} – ${full.format(b)}`;
}

export const intakeDates = formatRange(site.intake.startDate, site.intake.endDate);

export const applyHref = (type?: 'intensive' | 'workshop' | 'studio', ref?: string) => {
  const p = new URLSearchParams();
  if (type) p.set('type', type);
  if (ref) p.set('ref', ref);
  const q = p.toString();
  return `/apply${q ? `?${q}` : ''}`;
};

export async function getWorkshops() {
  const all = await getCollection('workshops', ({ data }) => data.published);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const sorted = all.sort((a, b) => a.data.date.getTime() - b.data.date.getTime());
  return {
    all: sorted,
    upcoming: sorted.filter((w) => w.data.date >= today),
    past: sorted.filter((w) => w.data.date < today).reverse(),
  };
}

export async function getReviews() {
  const all = await getCollection('reviews', ({ data }) => data.published);
  return all.sort((a, b) => a.data.order - b.data.order);
}

/** Payment options, in the order they are shown */
export function getPlans() {
  const { pricing } = site;
  return [
    ...(pricing.earlyBird.enabled
      ? [{
          name: 'Early bird',
          price: euro(pricing.earlyBird.price),
          was: euro(pricing.full) as string | undefined,
          note: pricing.earlyBird.until ? `One payment, until ${pricing.earlyBird.until}` : 'One payment, for a limited time',
          featured: true,
        }]
      : []),
    { name: 'Pay in full', price: euro(pricing.full), was: undefined, note: 'One payment', featured: !pricing.earlyBird.enabled },
    {
      name: 'Pay in 3 parts',
      price: euro(pricing.installments.first),
      was: undefined,
      note: `Then ${pricing.installments.rest.map(euro).join(' and ')}. Total ${euro(pricing.installments.first + pricing.installments.rest.reduce((a, b) => a + b, 0))}`,
      featured: false,
    },
    { name: 'Reserve with a deposit', price: euro(pricing.deposit), was: undefined, note: `The rest is due ${pricing.balanceDue}`, featured: false },
  ];
}

/** "21—28.03.2027" for mono metadata lines */
export function monoRange(start: string, end: string) {
  const f = (d: Date) => `${String(d.getUTCDate()).padStart(2, '0')}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.${d.getUTCFullYear()}`;
  const a = new Date(start);
  const b = new Date(end);
  if (a.getUTCMonth() === b.getUTCMonth() && a.getUTCFullYear() === b.getUTCFullYear()) return `${String(a.getUTCDate()).padStart(2, '0')}—${f(b)}`;
  return `${f(a)}—${f(b)}`;
}
