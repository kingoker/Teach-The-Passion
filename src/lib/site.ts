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
  if (a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear()) return `${day.format(a)}–${full.format(b)}`;
  return `${dayMonth.format(a)} – ${full.format(b)}`;
}

export const intakeDates = formatRange(site.intake.startDate, site.intake.endDate);

/** Upcoming published workshops, soonest first. Past ones simply disappear from the page. */
export async function getUpcomingWorkshops() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const all = await getCollection('workshops', ({ data }) => data.published && data.date >= today);
  return all.sort((a, b) => a.data.date.getTime() - b.data.date.getTime());
}

export async function getReviews() {
  const all = await getCollection('reviews', ({ data }) => data.published);
  return all.sort((a, b) => a.data.order - b.data.order);
}

export { getCoursePayment, withEmail } from './pay';
