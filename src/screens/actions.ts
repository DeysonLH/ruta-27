import * as E from '../lib/engine';
import { minuteOf, planDay } from '../lib/time';
import { dayOf, planOf, rows, useApp } from '../lib/store';
import { success, thump } from '../lib/device';
import { open, sheet, toast, useUi } from '../ui/state';

export const blocksOf = (day: string) => { const s = useApp.getState(); return E.planBlocks(planOf(s), day, rows(s.db, 'custom')); };
/** «Iniciar». Si vas más de una hora tarde, primero pregunta qué prefieres. */
export function begin(id: string, mode?: 'shift' | 'clock') {
  const now = Date.now(); const day = planDay(now); const { db, setDay } = useApp.getState(); const st = dayOf(db, day); const blocks = blocksOf(day);
  const b = blocks.find((x) => x.id === id); if (!b) return;
  if (st.active) { open({ t: 'foco' }); return; }
  const late = E.lateness(blocks, b, st, minuteOf(now, day));
  if (!mode && !b.fixed && late > E.ASK_LATE) { sheet({ t: 'tarde', id, late }); return; }
  const next = E.startBlock(day, blocks, st, id, now, mode ?? 'shift');
  if (next === st) { toast('Ese bloque ya terminó. Córrelo desde su detalle.'); return; }
  setDay(day, () => next); thump(); sheet(null); open({ t: 'foco' });
}
export function beginFree(minutes: number, title: string) {
  const now = Date.now(); useApp.getState().setDay(planDay(now), (s) => E.startFree(s, minutes, title, now)); thump(); sheet(null); open({ t: 'foco' });
}
export function end(achieved: boolean | null) {
  const now = Date.now(); const day = planDay(now); const before = dayOf(useApp.getState().db, day);
  useApp.getState().setDay(day, (s) => E.finish(s, now, achieved)); success(); sheet(null);
  useUi.setState((s) => ({ layers: s.layers.filter((l) => l.t !== 'foco') }));
  const log = E.finish(before, now, achieved).logs.at(-1); const min = log?.minutes ?? 0;
  if (log?.kind === 'proyecto' && min >= 10) { setTimeout(() => sheet({ t: 'rubrica', day, at: log.at }), 350); return; }
  toast(`Guardado: ${min} min de trabajo real`);
}
/** Un bloque que quedó corriendo ayer se cierra solo, sin inventar si lo lograste. */
export function closeOldDays() {
  const now = Date.now(); const today = planDay(now); const { db, setDay } = useApp.getState();
  for (const [d, r] of Object.entries(db.day)) if (d < today && !r.x && r.d.active) setDay(d, (s) => E.finish(s, now, null));
}
