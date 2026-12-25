import { Preferences } from '@capacitor/preferences';
import { create } from 'zustand';
import type { DayState, Db, Job, PlanFile, Rec, Row, Settings, TableName, Tables } from './types';
import { emptyDay } from './engine';

const TABLES: TableName[] = ['account', 'category', 'tx', 'recurring', 'goal', 'goalMove', 'debt', 'day', 'custom', 'settings'];
export const emptyDb = () => Object.fromEntries(TABLES.map((t) => [t, {}])) as unknown as Db;
export const defaults: Settings = { name: '', usdRate: null, usdRateAt: null, split: {}, notifyBlocks: true, notifyBills: true, bedtime: 1410, jobs: [] };

export interface Link { url: string; key: string; invite: string; planKey: string }
export interface SyncInfo { email: string | null; pushed: number; pulled: string; at: number | null; error: string | null }
interface State {
  ready: boolean; onboarded: boolean; db: Db; plan: PlanFile | null; link: Link | null; sync: SyncInfo;
  put: <K extends TableName>(t: K, id: string, d: Tables[K]) => void;
  patch: <K extends TableName>(t: K, id: string, d: Partial<Tables[K]>) => void;
  del: (t: TableName, id: string) => void;
  setDay: (day: string, f: (s: DayState) => DayState) => void;
  settings: (p: Partial<Settings>) => void;
}
let last = 0;
/** Marca de tiempo que siempre avanza, aunque dos cambios caigan en el mismo milisegundo. */
const stamp = () => (last = Math.max(last + 1, Date.now()));
export const uid = () => crypto.randomUUID();

export const useApp = create<State>((set, get) => ({
  ready: false, onboarded: false, db: emptyDb(), plan: null, link: null,
  sync: { email: null, pushed: 0, pulled: '', at: null, error: null },
  put: (t, id, d) => set((s) => ({ db: { ...s.db, [t]: { ...s.db[t], [id]: { d, u: stamp() } } } })),
  patch: (t, id, d) => { const r = get().db[t][id]; if (r && !r.x) get().put(t, id, { ...(r.d as object), ...d } as never); },
  del: (t, id) => set((s) => { const r = s.db[t][id]; return r ? { db: { ...s.db, [t]: { ...s.db[t], [id]: { ...r, u: stamp(), x: 1 } } } } : s; }),
  setDay: (day, f) => { const r = get().db.day[day]; const cur = r && !r.x ? r.d : emptyDay(); const n = f(cur); if (n !== cur) get().put('day', day, n); },
  settings: (p) => get().put('settings', 'main', { ...getSettings(get().db), ...p }),
}));

const cache = new WeakMap<object, unknown>();
/** Filas vivas de una tabla. Se recalcula solo cuando esa tabla cambia. */
export function rows<K extends TableName>(db: Db, t: K): Row<Tables[K]>[] {
  const tb = db[t]; let r = cache.get(tb) as Row<Tables[K]>[] | undefined;
  if (!r) { r = Object.entries(tb as Record<string, Rec<Tables[K]>>).filter(([, v]) => !v.x).map(([id, v]) => ({ ...v.d, id })); cache.set(tb, r); }
  return r;
}
export const useRows = <K extends TableName>(t: K) => useApp((s) => rows(s.db, t));
export const getSettings = (db: Db): Settings => { const r = db.settings.main; if (!r) return defaults; let c = cache.get(r); if (!c) { c = { ...defaults, ...r.d }; cache.set(r, c as object); } return c as Settings; };
export const useSettings = () => useApp((s) => getSettings(s.db));
const BLANK: PlanFile = { v: 0, strs: [], days: {}, milestones: {}, seed: { name: '', goals: [], categories: [] } };
let mix: { plan: PlanFile | null; jobs: Job[]; out: PlanFile | null } | null = null;
/** El plan de búsqueda más los trabajos registrados. Devuelve el mismo objeto mientras nada cambie. */
export function planOf(s: { plan: PlanFile | null; db: Db }): PlanFile | null {
  const { jobs } = getSettings(s.db);
  if (!mix || mix.plan !== s.plan || mix.jobs !== jobs) mix = { plan: s.plan, jobs, out: jobs.length ? { ...(s.plan ?? BLANK), jobs } : s.plan };
  return mix.out;
}
export const usePlan = () => useApp(planOf);
const EMPTY = emptyDay();
export const dayOf = (db: Db, day: string) => { const r = db.day[day]; return r && !r.x ? r.d : EMPTY; };

const KEYS = { db: 'cumbre.db', meta: 'cumbre.meta', plan: 'cumbre.plan' };
const read = async (k: string) => { const { value } = await Preferences.get({ key: k }); return value ? JSON.parse(value) : null; };
let saved: Partial<State> = {}; let timer: ReturnType<typeof setTimeout> | undefined;

export async function flush() {
  clearTimeout(timer); timer = undefined;
  const s = useApp.getState(); if (!s.ready) return;
  if (saved.db !== s.db) { await Preferences.set({ key: KEYS.db, value: JSON.stringify(s.db) }); saved.db = s.db; }
  if (saved.plan !== s.plan) { await Preferences.set({ key: KEYS.plan, value: JSON.stringify(s.plan) }); saved.plan = s.plan; }
  if (saved.link !== s.link || saved.sync !== s.sync || saved.onboarded !== s.onboarded) {
    await Preferences.set({ key: KEYS.meta, value: JSON.stringify({ link: s.link, sync: s.sync, onboarded: s.onboarded }) });
    saved = { ...saved, link: s.link, sync: s.sync, onboarded: s.onboarded };
  }
}
export async function load() {
  const [db, meta, plan] = await Promise.all([read(KEYS.db), read(KEYS.meta), read(KEYS.plan)]);
  useApp.setState({ db: { ...emptyDb(), ...(db ?? {}) }, plan, ...(meta ?? {}), ready: true });
  const s = useApp.getState(); saved = { db: s.db, plan: s.plan, link: s.link, sync: s.sync, onboarded: s.onboarded };
  useApp.subscribe(() => { if (!timer) timer = setTimeout(() => void flush(), 250); });
}
