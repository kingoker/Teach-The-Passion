import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** True when public/video/<name>.mp4 exists at build time (created by `npm run media`). */
export const hasVideo = (name: string) => existsSync(join(process.cwd(), 'public', 'video', `${name}.mp4`));

export const videoSrc = (name: string) => `/video/${name}.mp4`;
export const videoPoster = (name: string) => `/video/${name}.jpg`;
