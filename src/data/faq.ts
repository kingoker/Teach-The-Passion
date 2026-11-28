import site from './site.json';

export const faq: { group: string; items: { q: string; a: string }[] }[] = [
  {
    group: 'Is it right for me',
    items: [
      { q: 'Do I need experience in heels or pole?', a: 'Yes. The course is for dancers who already have a base in heels and/or pole heels and want to start teaching. It isn’t designed for complete beginners.' },
      { q: 'Is there an age requirement?', a: 'Yes, you need to be 18 or older to join.' },
      { q: 'Do I need to be very flexible?', a: 'No. Flexibility helps, but it isn’t a requirement. You work within your range while you build your technique and teaching skills.' },
      { q: 'Can I join with an injury?', a: 'You need to be able to train safely. If you have an injury you can still apply: check with a medical professional first and tell me about any limitations, so I can adapt the training where possible.' },
      { q: 'I already teach. Is this still useful?', a: 'Yes. Many dancers who teach already want a clear method for class structure, cueing and feedback. The course gives you that, plus fresh eyes on your teaching.' },
    ],
  },
  {
    group: 'The course',
    items: [
      { q: 'How is the course structured?', a: 'Onboarding, then eight in-person sessions of two hours each (16 hours: 2 hours of theory, 14 hours of practice), teaching practice, a guest workshop and a final assessment.' },
      { q: 'Will I actually teach during the course?', a: 'Yes. You lead real classes with your fellow students and get detailed feedback from me right after.' },
      { q: 'How much feedback will I get?', a: 'A lot. You get both group notes and individual corrections, during training and during teaching practice.' },
      { q: 'Will I create my own choreography?', a: 'Yes. You learn how to build choreography for beginner and intermediate students and create your own pieces.' },
      { q: 'Is there homework?', a: 'A little. Short assignments between sessions help you remember the techniques and prepare the parts of the class you’ll lead.' },
      { q: 'Will I get a certificate?', a: 'Yes, after your final assessment.' },
      { q: 'What language is the course taught in?', a: 'English.' },
    ],
  },
  {
    group: 'Practical',
    items: [
      { q: 'Where is the course held?', a: `In person at a studio in ${site.intake.city}. You get the exact address after you’re accepted.` },
      { q: 'How many dancers are in a group?', a: `A maximum of ${site.intake.spotsTotal}, so everyone gets real teaching time and feedback.` },
      { q: 'Is attendance mandatory?', a: 'Please plan to be at every session. You’re training to teach, and the practice and feedback happen in the room.' },
      { q: 'What if I miss a session?', a: 'You’ll still get guidance in our group chat, and depending on the group you may get a catch-up task. In-person practice can’t be fully replaced, though.' },
      { q: 'What should I bring?', a: 'Heels, knee pads, a towel and water. You get a full list during onboarding. You don’t need your own pole.' },
    ],
  },
  {
    group: 'Payments',
    items: [
      { q: 'How can I pay?', a: `In full, in three parts (€${site.pricing.installments.first} + ${site.pricing.installments.rest.map((n) => `€${n}`).join(' + ')}), or with a €${site.pricing.deposit} deposit and the rest ${site.pricing.balanceDue}. Early bird pricing is available for a limited time.` },
      { q: 'Is the deposit refundable?', a: 'Usually not, because it holds one of a limited number of places. You get the exact terms for your group before you pay.' },
      { q: 'What is the cancellation policy?', a: 'You receive the cancellation terms before payment. In general they depend on how close to the start date you cancel.' },
      { q: 'Can I transfer my spot to another dancer?', a: 'Sometimes, with my approval and within a set timeframe. Write to me and we’ll look at it together.' },
    ],
  },
  {
    group: 'Other cities and studios',
    items: [
      { q: 'Will you run the course in other cities?', a: 'Yes, depending on demand and scheduling. Workshops already travel to partner studios.' },
      { q: 'How can a studio host the training?', a: 'Get in touch through the studios page. We agree the space, dates, equipment and group size, then bring the course to your city.' },
    ],
  },
];
