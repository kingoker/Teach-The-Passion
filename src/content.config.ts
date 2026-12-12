import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const workshops = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/workshops' }),
  schema: z.object({
    title: z.string(),
    city: z.string(),
    country: z.string().optional(),
    studio: z.string().optional(),
    studioUrl: z.string().optional(),
    date: z.coerce.date(),
    time: z.string().optional(),
    duration: z.string().default('2 hours'),
    price: z.number().optional(),
    spots: z.number().nullish(),
    paymentLink: z.string().optional(),
    published: z.boolean().default(true),
    summary: z.string().optional(),
  }),
});

const reviews = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/reviews' }),
  schema: z.object({
    name: z.string(),
    city: z.string().optional(),
    role: z.string().optional(),
    quote: z.string(),
    /** Screenshot of the original message, path in src/assets/photos */
    image: z.string().optional(),
    /** Video uploaded in the admin (path in public/videos, e.g. /videos/laura.mp4) */
    video: z.string().optional(),
    /** Or a link to the video on Instagram or YouTube */
    videoUrl: z.string().optional(),
    /** Shown as the big quote at the top of the Reviews block */
    featured: z.boolean().default(false),
    published: z.boolean().default(false),
    order: z.number().default(0),
  }),
});

export const collections = { workshops, reviews };
