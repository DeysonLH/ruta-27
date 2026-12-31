import { loadPlan } from '../lib/plan';
import { getSettings, rows, useApp } from '../lib/store';
import { planKey } from '../lib/sync';
import type { PlanFile } from '../lib/types';

/** Primera vez: pone el nombre, las metas y los apartados que trae el horario. */
export function seed(p: PlanFile | null) {
  if (!p) return; const s = useApp.getState(); const set = getSettings(s.db);
  if (!set.name && p.seed.name) s.settings({ name: p.seed.name });
  if (!rows(s.db, 'goal').length) p.seed.goals.forEach(({ id, ...g }, order) => s.put('goal', id, { ...g, order }));
  const names = new Set(rows(s.db, 'category').map((c) => c.name));
  p.seed.categories.forEach(([id, name, icon], order) => { if (!names.has(name)) s.put('category', id, { name, icon, type: 'expense', limit: null, order }); });
}
export function basics() {
  const s = useApp.getState(); const has = new Set(rows(s.db, 'category').map((c) => c.id));
  ([['cat-otros', 'Otros', 'dots', 'expense', 90], ['cat-sueldo', 'Trabajo remoto', 'laptop', 'income', 0], ['cat-freelance', 'Freelance', 'work', 'income', 1], ['cat-ingreso', 'Otros ingresos', 'coins', 'income', 2]] as const)
    .forEach(([id, name, icon, type, order]) => { if (!has.has(id)) s.put('category', id, { name, icon, type, limit: null, order }); });
}
/** Si hay un horario más nuevo, lo trae solo. No hace falta reinstalar ni volver a publicar. */
export async function refreshPlan() {
  const { sync, plan } = useApp.getState(); if (!sync.email || !navigator.onLine) return;
  try { const k = await planKey(); if (!k || (plan && k.v <= plan.v)) return; const p = await loadPlan(k.key, k.v); if (p.v > (plan?.v ?? 0)) useApp.setState({ plan: p }); } catch (e) { console.warn('horario', e); }
}
export async function refreshRate(force = false) {
  const s = useApp.getState(); const set = getSettings(s.db);
  if (!navigator.onLine || (!force && set.usdRateAt && Date.now() - set.usdRateAt < 86_400_000)) return false;
  try { const r = await (await fetch('https://open.er-api.com/v6/latest/USD', { signal: AbortSignal.timeout(10_000) })).json(); const v = r?.rates?.PEN; if (typeof v === 'number' && v > 2 && v < 8) { s.settings({ usdRate: Math.round(v * 1000) / 1000, usdRateAt: Date.now() }); return true; } } catch { /* sin conexión */ }
  return false;
}
