import { create } from 'zustand';
import { useEffect, useRef, useState } from 'react';
import { planDay } from '../lib/time';

export type Tab = 'hoy' | 'horario' | 'dinero' | 'metas';
export type Layer = { t: 'foco' } | { t: 'progreso' } | { t: 'ajustes' } | { t: 'trabajo' } | { t: 'meta'; id: string };
export type SheetName =
  | { t: 'mov'; type?: 'expense' | 'income' | 'transfer'; id?: string; accountId?: string } | { t: 'cuenta'; id?: string } | { t: 'apartado'; id?: string; type?: 'expense' | 'income' }
  | { t: 'fijo'; id?: string } | { t: 'meta'; id?: string } | { t: 'aporte'; id: string; sign: 1 | -1 } | { t: 'deuda'; id?: string } | { t: 'abono'; id: string }
  | { t: 'cita'; id?: string; date?: string } | { t: 'bloque'; day: string; id: string } | { t: 'tarde'; id: string; late: number } | { t: 'libre' } | { t: 'fin' } | { t: 'reparto' } | { t: 'respaldo' } | { t: 'rubrica'; day: string; at: number } | { t: 'crear' };
interface Ui { tab: Tab; dir: number; layers: Layer[]; sheet: SheetName | null; toast: { text: string; undo?: () => void; label: string; k: number } | null; money: string; go: (t: Tab) => void }
const ORDER: Tab[] = ['hoy', 'horario', 'dinero', 'metas'];
export const useUi = create<Ui>((set, get) => ({
  tab: 'hoy', dir: 0, layers: [], sheet: null, toast: null, money: 'resumen',
  go: (t) => { const a = get().tab; if (a !== t) set({ tab: t, dir: Math.sign(ORDER.indexOf(t) - ORDER.indexOf(a)) }); },
}));
export const open = (l: Layer) => useUi.setState((s) => (s.layers.some((x) => x.t === l.t) ? s : { layers: [...s.layers, l], toast: null }));
export const back = () => useUi.setState((s) => ({ layers: s.layers.slice(0, -1) }));
export const sheet = (s: SheetName | null) => useUi.setState(s ? { sheet: s, toast: null } : { sheet: null });
let k = 0;
export const toast = (text: string, undo?: () => void, label = 'Deshacer') => { const id = ++k; useUi.setState({ toast: { text, undo, label, k: id } }); setTimeout(() => useUi.setState((s) => (s.toast?.k === id ? { toast: null } : s)), undo ? 5000 : 2800); };
/** Botón atrás de Android: cierra lo que esté encima. Devuelve false si no hay nada que cerrar. */
export function goBack() {
  const s = useUi.getState();
  if (s.sheet) { sheet(null); return true; } if (s.layers.length) { back(); return true; } if (s.tab !== 'hoy') { s.go('hoy'); return true; } return false;
}
/** Hora actual, refrescada cada `ms`. En segundo plano se detiene y al volver se pone al día. */
export function useNow(ms = 1000) {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    const tick = () => { if (!document.hidden) set(Date.now()); }; const i = setInterval(tick, ms);
    document.addEventListener('visibilitychange', tick); return () => { clearInterval(i); document.removeEventListener('visibilitychange', tick); };
  }, [ms]);
  return now;
}
export const useToday = () => { const now = useNow(20_000); return planDay(now); };
/** Recuerda dónde estabas en cada pantalla. */
const spots: Record<string, number> = {};
export function useScroll(key: string) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = ref.current; if (!el) return; el.scrollTop = spots[key] ?? 0; const f = () => { spots[key] = el.scrollTop; }; el.addEventListener('scroll', f, { passive: true }); return () => el.removeEventListener('scroll', f); }, [key]);
  return ref;
}
