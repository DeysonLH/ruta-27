import type { PlanFile } from './types';

/** El horario viaja cifrado (AES-256-GCM): el repositorio es público, el plan no. */
const bytes = (b64: string) => Uint8Array.from(atob(b64.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
export interface Activation { u: string; k: string; i: string; p: string }

export function readCode(text: string): Activation | null {
  const m = text.replace(/\s+/g, '').match(/CUMBRE\.([A-Za-z0-9_-]+)/);
  if (!m) return null;
  try {
    const o = JSON.parse(new TextDecoder().decode(bytes(m[1])));
    return /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(o.u) && [o.k, o.i, o.p].every((x) => typeof x === 'string' && x.length > 10) ? o : null;
  } catch { return null; }
}
export async function openPlan(data: ArrayBuffer, key: string): Promise<PlanFile> {
  const k = await crypto.subtle.importKey('raw', bytes(key), 'AES-GCM', false, ['decrypt']);
  const zip = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.slice(0, 12) }, k, data.slice(12));
  const text = await new Response(new Blob([zip]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  return JSON.parse(text);
}
const REMOTE = 'https://raw.githubusercontent.com/DeysonLH/ruta-27/main/public/plan.bin';
export async function loadPlan(key: string, remote = false): Promise<PlanFile> {
  const r = await fetch(remote ? `${REMOTE}?t=${Math.floor(Date.now() / 600_000)}` : './plan.bin', { signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`plan ${r.status}`);
  return openPlan(await r.arrayBuffer(), key);
}
