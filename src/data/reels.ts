import type { ImageMetadata } from 'astro';
import { hasVideo, videoSrc } from '../lib/video';
import wantToTeach from '../assets/reels/want-to-teach.jpg';
import greatDancer from '../assets/reels/great-dancer.jpg';
import johanne from '../assets/reels/johanne.jpg';
// No Instagram cover for Lesson 1 yet: temporary poster until the video is prepared.
import lessonOne from '../assets/photos/09-pole-inverted.jpg';

export interface Reel {
  id: string;
  title: string;
  label: string;
  poster: ImageMetadata;
  video: string;
  instagram: string;
  hasVideo: boolean;
}

const reel = (r: Omit<Reel, 'video' | 'hasVideo'>): Reel => ({ ...r, video: videoSrc(r.id), hasVideo: hasVideo(r.id) });

/** Reels shown in "Inside the course" on /intensive. */
export const reels: Reel[] = [
  reel({
    id: 'reel-want-to-teach',
    title: 'Want to teach heels pole?',
    label: 'The intensive',
    poster: wantToTeach,
    instagram: 'https://www.instagram.com/reel/Df7iniThCc0/',
  }),
  reel({
    id: 'reel-lesson-1',
    title: 'Lesson 1',
    label: 'First day of the course',
    poster: lessonOne,
    instagram: 'https://www.instagram.com/reel/Da-9GYFubWg/',
  }),
  reel({
    id: 'reel-great-dancer',
    title: 'Being a great dancer is one thing',
    label: 'Dancing vs. teaching',
    poster: greatDancer,
    instagram: 'https://www.instagram.com/reel/Dc5jG75uzlQ/',
  }),
];

/** Featured video review in Reviews. The label is a fact from the post, not a quote. */
export const johanneReel: Reel = reel({
  id: 'review-johanne',
  title: 'Johanne',
  label: 'Video review',
  poster: johanne,
  instagram: 'https://www.instagram.com/reel/DeEUr1-OjHr/',
});
