import siteData from '../data/site.json';
import { getCollection } from 'astro:content';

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

/**
 * The admin keeps one date for the course: its start date, plus how many days it lasts.
 * End date, the group name ("Spring 2028 group") and every date on the site come from these two fields,
 * so changing the start date in the admin changes headings, descriptions and buttons together.
 */
type IntakeData = { label?: string; city: string; startDate: string; days?: number; endDate?: string; spotsTotal: number };
const raw = siteData.intake as IntakeData;

const iso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};
const season = (date: string) => {
  const m = new Date(`${date}T12:00:00Z`).getUTCMonth();
  return m < 2 || m === 11 ? 'Winter' : m < 5 ? 'Spring' : m < 8 ? 'Summer' : 'Autumn';
};

const startDate = String(raw.startDate).slice(0, 10);
const days = Math.max(1, Number(raw.days) || 8);
const endDate = addDays(startDate, days - 1);
const startYear = startDate.slice(0, 4);
const label = raw.label?.trim() || `${season(startDate)} ${startYear} group`;

export const intake = { ...raw, startDate, endDate, days, label };
export const site = { ...siteData, intake };

export const intakeDates = formatRange(intake.startDate, intake.endDate);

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
