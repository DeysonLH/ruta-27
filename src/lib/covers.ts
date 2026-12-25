import type { Kind } from './types';
const files = import.meta.glob<string>('../assets/fotos/*.webp', { eager: true, import: 'default', query: '?url' });
const url = (n: string) => files[`../assets/fotos/${n}.webp`];
export const COVERS = ['cumbre', 'dolomitas', 'muelle', 'torre', 'valle', 'lago', 'playa', 'canon', 'dunas', 'helecho', 'petalos', 'dalia', 'orbita', 'farol'];
/** Una portada puede ser una foto de la app o una de tu galería (guardada como data:). */
export const cover = (c: string) => (c.startsWith('data:image/') ? c : url(c) ?? url('valle'));
const BY: Record<Kind, string> = { ingles: 'lago', trabajo: 'torre', programacion: 'canon', proyecto: 'orbita', examen: 'farol', gym: 'cumbre', rutina: 'dunas', domingo: 'playa', cita: 'valle', libre: 'helecho' };
export const focusPhoto = (k: Kind) => url(`${BY[k]}-foco`);
export const KIND_NAME: Record<Kind, string> = { ingles: 'Inglés', trabajo: 'Trabajo', programacion: 'Programación sin IA', proyecto: 'Código con IA', examen: 'Examen', gym: 'Gym', rutina: 'Rutina', domingo: 'Planificación', cita: 'Cita', libre: 'Sesión libre' };

export async function shrink(file: File): Promise<string> {
  const bmp = await createImageBitmap(file); const w = 900, h = 640; const s = Math.max(w / bmp.width, h / bmp.height);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  c.getContext('2d')!.drawImage(bmp, (w - bmp.width * s) / 2, (h - bmp.height * s) / 2, bmp.width * s, bmp.height * s); bmp.close();
  for (const q of [0.8, 0.65, 0.5]) { const d = c.toDataURL('image/jpeg', q); if (d.length < 250_000) return d; }
  return c.toDataURL('image/jpeg', 0.35);
}
