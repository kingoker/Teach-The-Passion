import type { ImageMetadata } from 'astro';
import data from '../data/photos.json';

/** Every image in src/assets/photos, so paths saved by the admin (/src/assets/photos/…) resolve to optimised images */
const files = import.meta.glob<{ default: ImageMetadata }>('/src/assets/photos/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP,AVIF}', { eager: true });
const fallback = Object.values(files)[0]!.default;

export function photo(path: string | undefined): ImageMetadata {
  const hit = path ? files[path] ?? files[path.replace(/^\/?/, '/')] : undefined;
  if (!hit) console.warn(`[photos] not found: ${path}`);
  return hit?.default ?? fallback;
}

/** The image if the file exists, otherwise nothing (for optional images such as review screenshots) */
export function findPhoto(path: string | undefined): ImageMetadata | undefined {
  if (!path) return undefined;
  const hit = files[path] ?? files[path.replace(/^\/?/, '/')];
  if (!hit) console.warn(`[photos] not found: ${path}`);
  return hit?.default;
}

export const photos = data;
