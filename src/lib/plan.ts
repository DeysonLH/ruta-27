import type { PlanFile } from './types';

/** El horario viaja cifrado (AES-256-GCM): el repositorio es público, el plan no. La clave llega solo con la sesión abierta. */
const bytes = (b64: string) => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
export async function openPlan(data: ArrayBuffer, key: string): Promise<PlanFile> {
  const k = await crypto.subtle.importKey('raw', bytes(key), 'AES-GCM', false, ['decrypt']);
  const zip = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.slice(0, 12) }, k, data.slice(12));
  const text = await new Response(new Blob([zip]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  return JSON.parse(text);
}
/** Se lee de GitHub para cambiar el horario sin volver a publicar la web; la copia publicada es el respaldo. */
const PLACES = ['https://raw.githubusercontent.com/DeysonLH/ruta-27/main/public/horario.bin', './horario.bin'];
export async function loadPlan(key: string, v: number): Promise<PlanFile> {
  let best: PlanFile | null = null; let fail: unknown;
  for (const url of PLACES) {
    try { const r = await fetch(`${url}?v=${v}`, { signal: AbortSignal.timeout(15_000) }); if (!r.ok) throw new Error(`horario ${r.status}`); const p = await openPlan(await r.arrayBuffer(), key); if (!best || p.v > best.v) best = p; if (best.v >= v) return best; }
    catch (e) { fail = e; }
  }
  if (best) return best; throw fail;
}
