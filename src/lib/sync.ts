import { Preferences } from '@capacitor/preferences';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Db, Rec, TableName } from './types';
import { CLOUD } from './cloud';
import { emptyDb, useApp } from './store';

/** La app trabaja sin internet; esto solo copia los cambios cuando hay conexión. */
let client: SupabaseClient | null = null;
export const db = () => (client ??= createClient(CLOUD.url, CLOUD.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storage: {
  getItem: async (k) => (await Preferences.get({ key: k })).value, setItem: (k, v) => Preferences.set({ key: k, value: v }), removeItem: (k) => Preferences.remove({ key: k }),
} } }));
export interface Remote { kind: TableName; id: string; data: unknown; deleted: boolean; updated_at: number; synced_at: string }
/** Mezcla lo que llega: gana el cambio más reciente de cada registro. */
export function merge(local: Db, incoming: Remote[]): Db {
  const out = { ...local } as Record<string, Record<string, Rec<unknown>>>; let changed = false;
  for (const r of incoming) {
    const cur = out[r.kind]?.[r.id];
    if (!out[r.kind] || (cur && cur.u >= Number(r.updated_at))) continue;
    out[r.kind] = { ...out[r.kind], [r.id]: { d: r.data, u: Number(r.updated_at), ...(r.deleted ? { x: 1 as const } : {}) } }; changed = true;
  }
  return changed ? (out as unknown as Db) : local;
}
export const pending = (d: Db, since: number) => Object.entries(d).flatMap(([kind, t]) => Object.entries(t as Record<string, Rec<unknown>>)
  .filter(([, r]) => r.u > since).map(([id, r]) => ({ kind, id, data: r.d, deleted: !!r.x, updated_at: r.u }))).sort((a, b) => a.updated_at - b.updated_at);

let running: Promise<void> | null = null;
export const syncNow = () => (running ??= run().finally(() => { running = null; }));
async function run() {
  const c = db(); const s0 = useApp.getState().sync;
  if (!s0.email || !navigator.onLine) return;
  const note = (p: Partial<typeof s0>) => useApp.setState((s) => ({ sync: { ...s.sync, ...p } }));
  try {
    const { data: { session } } = await c.auth.getSession();
    if (!session) { note({ error: 'Tu sesión venció. Entra otra vez para seguir respaldando.' }); return; }
    const list = pending(useApp.getState().db, s0.pushed); let pushed = s0.pushed;
    for (let i = 0; i < list.length; i += 200) {
      const part = list.slice(i, i + 200); const { error } = await c.rpc('push_records', { items: part });
      if (error) throw error;
      pushed = part[part.length - 1].updated_at; note({ pushed });
    }
    let cursor = s0.pulled;
    for (;;) {
      let q = c.from('records').select('kind,id,data,deleted,updated_at,synced_at').order('synced_at').limit(500);
      if (cursor) q = q.gt('synced_at', cursor);
      const { data, error } = await q; if (error) throw error;
      const got = (data ?? []) as Remote[]; if (!got.length) break;
      useApp.setState((s) => ({ db: merge(s.db, got) })); cursor = got[got.length - 1].synced_at; note({ pulled: cursor });
      if (got.length < 500) break;
    }
    note({ at: Date.now(), error: null });
  } catch (e) { console.warn('sync', e); note({ error: 'No se pudo respaldar. Tus datos siguen en el celular y se intentará de nuevo.' }); }
}
const signedIn = async (email: string) => { useApp.setState((s) => ({ sync: { ...s.sync, email, pushed: 0, pulled: '', error: null } })); await syncNow(); };
/** Un enlace de un solo uso permite crear la cuenta o cambiar una contraseña olvidada. */
export async function setPassword(invite: string, email: string, password: string): Promise<string | null> {
  try {
    const r = await fetch(`${CLOUD.url}/functions/v1/activar`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CLOUD.key }, body: JSON.stringify({ invite, email, password }) });
    if (!r.ok) {
      const { error } = await r.json().catch(() => ({ error: '' }));
      return error === 'codigo' ? 'Este enlace ya se usó, venció o es de otro correo.' : error === 'correo' ? 'Revisa el correo.' : error === 'clave' ? 'La contraseña debe tener entre 8 y 72 caracteres.' : 'No se pudo guardar. Prueba en un minuto.';
    }
    return signIn(email, password);
  } catch { return 'Sin conexión. Conéctate a internet y prueba otra vez.'; }
}
export async function signIn(email: string, password: string): Promise<string | null> {
  const { error } = await db().auth.signInWithPassword({ email, password });
  if (error) return error.status === 400 ? 'Correo o contraseña incorrectos.' : 'No se pudo entrar. Revisa tu conexión.';
  await signedIn(email.toLowerCase()); return null;
}
export async function changePassword(password: string): Promise<string | null> {
  const { error } = await db().auth.updateUser({ password });
  return !error ? null : error.code === 'same_password' ? 'Escribe una contraseña distinta a la actual.' : 'No se pudo cambiar. Cierra sesión, entra otra vez y prueba.';
}
/** Cierra la sesión y borra la copia de este equipo, solo si todo ya está en la nube. */
export async function signOut(): Promise<string | null> {
  await syncNow(); const { sync, db: d } = useApp.getState();
  if (sync.error || pending(d, sync.pushed).length) return 'Falta guardar cambios en la nube. Conéctate a internet y prueba otra vez.';
  await db().auth.signOut({ scope: 'local' });
  useApp.setState({ db: emptyDb(), plan: null, onboarded: false, sync: { email: null, pushed: 0, pulled: '', at: null, error: null } }); return null;
}
/** La clave del horario vive en la nube, visible solo para su dueño. */
export async function planKey(): Promise<{ key: string; v: number } | null> {
  const { data } = await db().from('plan_access').select('key,v').maybeSingle(); return data as { key: string; v: number } | null;
}
