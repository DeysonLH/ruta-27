import { Preferences } from '@capacitor/preferences';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Db, Rec, TableName } from './types';
import { useApp } from './store';

/** La app trabaja sin internet; esto solo copia los cambios cuando hay conexión. */
let client: SupabaseClient | null = null; let forUrl = '';
export function db(): SupabaseClient | null {
  const l = useApp.getState().link; if (!l) return null;
  if (!client || forUrl !== l.url) {
    client = createClient(l.url, l.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storage: {
      getItem: async (k) => (await Preferences.get({ key: k })).value, setItem: (k, v) => Preferences.set({ key: k, value: v }), removeItem: (k) => Preferences.remove({ key: k }),
    } } });
    forUrl = l.url;
  }
  return client;
}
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
  if (!c || !s0.email || !navigator.onLine) return;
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
export async function createAccount(email: string, password: string): Promise<string | null> {
  const c = db(); const l = useApp.getState().link; if (!c || !l) return 'Primero pega tu código de activación.';
  try {
    const r = await fetch(`${l.url}/functions/v1/activar`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: l.key }, body: JSON.stringify({ invite: l.invite, email, password }) });
    if (!r.ok) {
      const { error } = await r.json().catch(() => ({ error: '' }));
      return error === 'codigo' ? 'Este código ya creó una cuenta. Toca «Ya tengo cuenta».' : error === 'correo' ? 'Revisa el correo.' : error === 'clave' ? 'La contraseña debe tener entre 8 y 72 caracteres.' : 'No se pudo crear la cuenta. Prueba en un minuto.';
    }
    return signIn(email, password);
  } catch { return 'Sin conexión. Conéctate a internet y prueba otra vez.'; }
}
export async function signIn(email: string, password: string): Promise<string | null> {
  const c = db(); if (!c) return 'Primero pega tu código de activación.';
  const { error } = await c.auth.signInWithPassword({ email, password });
  if (error) return error.status === 400 ? 'Correo o contraseña incorrectos.' : 'No se pudo entrar. Revisa tu conexión.';
  await signedIn(email.toLowerCase()); return null;
}
export async function signOut() { await db()?.auth.signOut({ scope: 'local' }); useApp.setState((s) => ({ sync: { ...s.sync, email: null, error: null } })); }
