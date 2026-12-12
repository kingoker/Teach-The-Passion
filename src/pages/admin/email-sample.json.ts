/**
 * Data for the email preview in the admin (/admin → Emails): today's card payment and the saved email texts.
 * Built with the site, so the preview shows the prices and Stripe links that are live right now.
 */
import type { APIRoute } from 'astro';
import { site } from '../../lib/site';
import { getCoursePayment, withEmail } from '../../lib/pay';
import course from '../../data/emails/course.json';
import workshop from '../../data/emails/workshop.json';
import studio from '../../data/emails/studio.json';
import signature from '../../data/emails/signature.json';

export const prerender = true;

export const GET: APIRoute = () => {
  const sample = { name: 'Sophie Laurent', email: 'sophie@example.com', ref: 'TTP-7K3Q' };
  const p = getCoursePayment();
  const pay = p
    ? {
        ...p,
        url: withEmail(p.url, sample.email, sample.ref),
        other: p.other.map((o) => ({ ...o, url: o.url ? withEmail(o.url, sample.email, sample.ref) : '' })),
      }
    : null;
  return Response.json({
    sample: { ...sample, workshop: 'Berlin · 25 April 2027', studio: 'Studio Bloom', instagram: site.contact.instagramHandle },
    pay,
    emails: { course, workshop, studio, signature },
  });
};
