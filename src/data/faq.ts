import data from './faq.json';

/** FAQ lives in faq.json so it can be edited in the admin (Site → Questions) */
export const faqGroups = data.groups.map((g) => ({
  group: g.title,
  items: g.questions.filter((q) => q.question?.trim() && q.answer?.trim()).map((q) => ({ q: q.question, a: q.answer })),
})).filter((g) => g.items.length > 0);

export const faq = faqGroups.flatMap((g) => g.items);
