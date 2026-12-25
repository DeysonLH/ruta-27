import type { Block, Custom, DayState, PlanFile, Recurring, Row, Settings } from './types';
import { planBlocks, realBlocks, isClosed } from './engine';
import { addDays, hhmm, isoDay, planDay, timeAt } from './time';
import { money, nextDue } from './money';

export interface Notice { id: number; at: number; title: string; body: string; channel: 'bloques' | 'pasos' | 'pagos' }
/** Lista completa de avisos futuros. Se reemplaza entera en cada cambio, así nunca quedan avisos viejos. */
export function buildNotices(o: { now: number; plan: PlanFile | null; customs: Row<Custom>[]; day: (d: string) => DayState; recurring: Row<Recurring>[]; set: Settings; days?: number }): Notice[] {
  const out: Omit<Notice, 'id'>[] = []; const today = planDay(o.now); const date = isoDay(new Date(o.now));
  const add = (at: number, title: string, body: string, channel: Notice['channel']) => { if (at > o.now + 1000) out.push({ at, title, body, channel }); };
  if (o.set.notifyBlocks) for (let i = 0; i < (o.days ?? 7); i++) {
    const d = addDays(today, i); const st = o.day(d); const real = realBlocks(planBlocks(o.plan, d, o.customs), st);
    for (const b of real) {
      if (isClosed(st, b.id) || st.active?.blockId === b.id) continue;
      add(timeAt(d, b.start - 5), `En 5 minutos: ${short(b)}`, `${hhmm(b.start)} a ${hhmm(b.end)}. ${b.today[0] ?? b.steps[0]?.text ?? ''}`.trim(), 'bloques');
      if (i === 0) add(timeAt(d, b.start), `Empieza ${short(b)}`, 'Abre Cumbre y toca Iniciar.', 'bloques');
    }
  }
  const a = o.day(today).active;
  if (a) {
    add(a.endsAt, `Terminó ${a.title.split(':')[0]}`, 'Marca si lo lograste y mira qué sigue.', 'bloques');
    const p = a.pauses.at(-1); if (p) add(p.to, 'Se acabó la pausa', `Vuelve a ${a.title.split(':')[0]}.`, 'bloques');
    const b = realBlocks(planBlocks(o.plan, today, o.customs), o.day(today)).find((x) => x.id === a.blockId);
    b?.steps.forEach((s) => { const at = timeAt(today, b.start + s.from); if (s.from > 0 && at < a.endsAt) add(at, s.text, `Hasta las ${hhmm(b.start + s.to)}`, 'pasos'); });
  }
  if (o.set.notifyBills) for (const r of o.recurring) {
    const n = nextDue(r, date); if (n.days > 45) continue;
    add(timeAt(n.date, 9 * 60), `Hoy se cobra ${r.name}`, `${money(r.amount, r.currency)}. Cuando se cobre, márcalo como pagado.`, 'pagos');
    add(timeAt(addDays(n.date, -2), 19 * 60), `${r.name} se cobra en 2 días`, money(r.amount, r.currency), 'pagos');
  }
  // Android admite 500 alarmas por app; dejamos margen.
  return out.sort((x, y) => x.at - y.at).slice(0, 200).map((n, i) => ({ ...n, id: i + 1 }));
}
const short = (b: Block) => b.title.split(':')[0];
