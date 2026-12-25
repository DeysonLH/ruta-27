import { loadPlan, readCode } from '../lib/plan';
import { getSettings, rows, useApp } from '../lib/store';
import type { PlanFile } from '../lib/types';

function seed(p: PlanFile) {
  const s = useApp.getState(); const set = getSettings(s.db);
  if (!set.name && p.seed.name) s.settings({ name: p.seed.name });
  if (!rows(s.db, 'goal').length) p.seed.goals.forEach(({ id, ...g }, order) => s.put('goal', id, { ...g, order }));
  const names = new Set(rows(s.db, 'category').map((c) => c.name));
  p.seed.categories.forEach(([id, name, icon], order) => { if (!names.has(name)) s.put('category', id, { name, icon, type: 'expense', limit: null, order }); });
}
export async function activate(text: string): Promise<string | null> {
  const c = readCode(text); if (!c) return 'Ese código no es válido. Cópialo completo, desde CUMBRE hasta el final.';
  try { const plan = await loadPlan(c.p); useApp.setState({ plan, link: { url: c.u, key: c.k, invite: c.i, planKey: c.p } }); seed(plan); return null; }
  catch (e) { console.warn(e); return 'El código no abre tu horario. Cópialo otra vez, completo.'; }
}
export function basics() {
  const s = useApp.getState(); const has = new Set(rows(s.db, 'category').map((c) => c.id));
  ([['cat-otros', 'Otros', 'dots', 'expense', 90], ['cat-sueldo', 'Trabajo remoto', 'laptop', 'income', 0], ['cat-freelance', 'Freelance', 'work', 'income', 1], ['cat-ingreso', 'Otros ingresos', 'coins', 'income', 2]] as const)
    .forEach(([id, name, icon, type, order]) => { if (!has.has(id)) s.put('category', id, { name, icon, type, limit: null, order }); });
}
/** Si hay un horario más nuevo publicado, lo trae sin reinstalar la app. */
export async function refreshPlan() {
  const { link, plan } = useApp.getState(); if (!link || !navigator.onLine) return;
  try { const p = await loadPlan(link.planKey, true); if (p.v > (plan?.v ?? 0)) useApp.setState({ plan: p }); } catch { /* se queda el que ya tienes */ }
}
export async function refreshRate(force = false) {
  const s = useApp.getState(); const set = getSettings(s.db);
  if (!navigator.onLine || (!force && set.usdRateAt && Date.now() - set.usdRateAt < 86_400_000)) return false;
  try { const r = await (await fetch('https://open.er-api.com/v6/latest/USD', { signal: AbortSignal.timeout(10_000) })).json(); const v = r?.rates?.PEN; if (typeof v === 'number' && v > 2 && v < 8) { s.settings({ usdRate: Math.round(v * 1000) / 1000, usdRateAt: Date.now() }); return true; } } catch { /* sin conexión */ }
  return false;
}
