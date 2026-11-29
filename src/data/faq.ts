/**
 * FAQ, taken from the original teachthepassion.com (Wix) and grouped.
 * Only change: the old site's "Step 2 / Step 4" references are written out, since the steps are not on this page.
 */
export const faqGroups: { group: string; items: { q: string; a: string }[] }[] = [
  {
    group: 'Is it for me',
    items: [
      { q: 'Do I need to be a certain age to join?', a: 'Yes — you must be 18+ to join.' },
      { q: 'Do I need prior experience in Pole Heels?', a: 'Yes, some experience is recommended. This course is built for dancers who already have basic heels foundations (and/or pole heels basics) and want to level up into teaching.' },
      { q: 'Who is this course NOT for?', a: 'This course is not designed for absolute beginners in pole or dancers without flow/choreo experience. It’s for dancers ready to train like instructors, practice teaching, and handle real feedback.' },
      { q: 'Do I need to be injury-free?', a: 'You should be able to train safely. If you have an injury, you can still apply, but you should check with a medical professional and disclose limitations so training can be adapted where possible.' },
      { q: 'Is this suitable if I’m not super flexible?', a: 'Yes. Flexibility helps, but it’s not a requirement. You’ll work within your range while improving technique and teaching skills.' },
      { q: 'Is course taught in English?', a: 'Yes, the course is delivered in English.' },
    ],
  },
  {
    group: 'The course',
    items: [
      { q: 'How long is the course in total?', a: 'The program includes onboarding + 8 in-person training sessions, teaching practice, and a final assessment. Total length depends on the schedule format (weekly / weekends / intensive).' },
      { q: 'How often do we meet? (weekly / weekends / intensive?)', a: 'It can run in different formats: weekly, weekend blocks, or intensive. The exact format is shared after acceptance during onboarding.' },
      { q: 'How long is each class?', a: 'Each session is a full training block (not a short drop-in class). Exact duration is shared with the schedule during onboarding.' },
      { q: 'Is attendance mandatory?', a: 'Yes — attendance is strongly expected, as you are training to teach, and the feedback and practice components require your active participation in the room.' },
      { q: 'What happens if I miss a class?', a: 'You’ll still get guidance in the private group chat, but in-person practice and feedback can’t be fully replaced. Depending on the program run, you may be given a catch-up task.' },
      { q: 'Is there homework or practice between sessions?', a: 'Yes — there will be light practice and short assignments to help you retain techniques, build teaching structure, and prepare to lead parts of the class.' },
      { q: 'Will I actually teach during the course?', a: 'Yes. During the teaching practice you lead real classes with fellow students.' },
      { q: 'How much feedback will I receive?', a: 'A lot. Feedback is built into the program and happens consistently during training + teaching practice.' },
      { q: 'Is feedback individual or group-based?', a: 'Both. You’ll get group notes plus individual corrections and coaching.' },
      { q: 'Will I create my own choreography?', a: 'Yes. You’ll learn choreography creation and will build your own pieces as part of your instructor development.' },
      { q: 'Will I practice cueing and leading warm-ups?', a: 'Yes — cueing, structure, and leading warm-ups are key instructor skills inside the program.' },
      { q: 'Will I get a certificate?', a: 'Yes. You’ll receive a certificate after the final assessment.' },
    ],
  },
  {
    group: 'Practical',
    items: [
      { q: 'Where is the course held?', a: 'It’s held in-person at the training studio. The exact location is shared after acceptance, during onboarding.' },
      { q: 'How many students are in one group?', a: 'Small group — designed so everyone gets real feedback and teaching time.' },
      { q: 'Do I need to bring heels / knee pads / towel?', a: 'Yes — heels, knee pads, and a towel are necessary (plus water). Exact gear guidance is shared during onboarding.' },
      { q: 'Do I need my own pole?', a: 'No. You don’t need to own a pole to do the course.' },
      { q: 'Will you run this in other cities?', a: 'Yes — other cities are possible depending on demand and scheduling.' },
      { q: 'How can studios host this training?', a: 'Studios can host by reaching out to collaborate: confirm space, dates, equipment, and minimum group interest. Then the program can be brought to your city.' },
    ],
  },
  {
    group: 'Payments',
    items: [
      { q: 'Are early bird prices available?', a: 'When available, early bird pricing is offered for limited time / limited spots.' },
      { q: 'Is the deposit refundable?', a: 'Usually, deposits are non-refundable because they reserve a limited spot. (Exact terms depend on the specific intake.)' },
      { q: 'What is the cancellation policy?', a: 'Cancellation terms are provided before payment/confirmation and inside onboarding. Generally, policies depend on how close you are to the start date.' },
      { q: 'Can I transfer my spot to another dancer?', a: 'Sometimes yes — transfers may be allowed with approval and within a specific timeframe.' },
    ],
  },
];

export const faq = faqGroups.flatMap((g) => g.items);
