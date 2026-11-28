import type { ImageMetadata } from 'astro';
import data from '../data/photos.json';

/** Every image in src/assets/photos, so paths saved by the admin (/src/assets/photos/…) resolve to optimised images */
const files = import.meta.glob<{ default: ImageMetadata }>('/src/assets/photos/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG}', { eager: true });
const fallback = Object.values(files)[0]!.default;

export function photo(path: string | undefined): ImageMetadata {
  const hit = path ? files[path] ?? files[path.replace(/^\/?/, '/')] : undefined;
  if (!hit) console.warn(`[photos] not found: ${path}`);
  return hit?.default ?? fallback;
}

export const photos = data;
