import site from './site.json';

const { installments, deposit, balanceDue } = site.pricing;

/** Short on purpose: the questions people actually ask before applying. */
export const faq: { q: string; a: string }[] = [
  { q: 'Do I need experience in heels or pole?', a: 'Yes. The course is for dancers who already have a base in heels or pole and want to start teaching. It isn’t made for beginners.' },
  { q: 'I already teach. Is it still useful?', a: 'Yes. You get a clear method for building a class, cueing and giving feedback, plus fresh eyes on your own teaching.' },
  { q: 'Will I actually teach during the course?', a: 'Yes. You lead real classes with your fellow students and get my feedback right after.' },
  { q: 'Can I pay in parts?', a: `Yes. In three payments (€${installments.first} + ${installments.rest.map((n) => `€${n}`).join(' + ')}), or hold your spot with a €${deposit} deposit and pay the rest ${balanceDue}.` },
  { q: 'What language is the course in?', a: 'English.' },
  { q: 'Is there an age limit?', a: 'You need to be 18 or older.' },
];
