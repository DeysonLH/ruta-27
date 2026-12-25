import { describe, expect, it } from 'vitest';
import * as J from '../src/lib/job';
import * as E from '../src/lib/engine';
import { score, weakest } from '../src/lib/rubric';
import { addDays, timeAt } from '../src/lib/time';
import type { Block, Job, PlanFile } from '../src/lib/types';
const strs = ['Inglés 1: pasado (unidades 10 y 11)', 'UNIDAD 10', 'UNIDAD 11', 'Pausa sin celular', 'Escribe', 'Inglés 1: futuro'];
const lesson = (t: number) => ({ s: 420, e: 570, t, k: 'ingles' as const, p: [[0, 40, 1, []], [40, 80, 2, []], [80, 90, 3, []], [90, 150, 4, []]] as [number, number, number, number[]][], h: [], n: [], g: -1 });
const plan: PlanFile = { v: 1, strs, days: { '2027-01-27': [lesson(0)], '2027-01-28': [lesson(0)], '2027-01-29': [lesson(5)] }, milestones: {}, seed: { name: '', goals: [], categories: [] } };
const job = (p: Partial<Job> = {}): Job => ({ ...J.newJob('a', '2027-01-28'), soft: false, ...p });
const clean = (l: Block[]) => { for (let i = 1; i < l.length; i++) if (!(l[i].fixed && l[i - 1].fixed)) expect(l[i].start, `${l[i - 1].title} / ${l[i].title}`).toBeGreaterThanOrEqual(l[i - 1].end); l.forEach((b) => { expect(b.end).toBeGreaterThan(b.start); let at = 0; b.steps.forEach((s) => { expect(s.from).toBeGreaterThanOrEqual(at); expect(s.to).toBeGreaterThan(s.from); at = s.to; }); if (b.steps.length) expect(at).toBeLessThanOrEqual(b.end - b.start); }); };
const names = (l: Block[]) => l.map((b) => b.title.split(':')[0]);
describe('conseguí trabajo', () => {
  it('jornada de 9 a 18: inglés antes, gym, cena y foco después', () => {
    const l = J.jobBlocks(plan, job(), '2027-01-29'); clean(l);
    expect(l.map((b) => [b.kind, b.start, b.end])).toEqual([['rutina', 390, 420], ['ingles', 420, 510], ['trabajo', 540, 780], ['rutina', 780, 840], ['trabajo', 840, 1080], ['gym', 1095, 1170], ['rutina', 1180, 1220], ['proyecto', 1230, 1320], ['rutina', 1360, 1380]]);
  });
  it('ninguna combinación deja bloques encimados ni pasos fuera de hora', () => {
    const S = { from: '2027-01-28', days: [0, 1, 2, 3, 4], start: 1080, end: 1380 };
    for (const [a, b] of [[360, 840], [420, 960], [480, 1020], [540, 780], [540, 1080], [600, 1140], [780, 1020], [840, 1320], [900, 1380], [1080, 1320]]) for (const english of [0, 30, 60, 90, 120]) for (const evening of ['mixto', 'ingles', 'codigo', 'nada'] as const) for (const gym of [true, false]) for (const school of [null, S]) for (const lunchAt of [null, 780]) for (const soft of [true, false])
      for (let i = 0; i < 7; i++) clean(J.jobBlocks(plan, job({ start: a, end: b, english, evening, gym, school, lunchAt, soft }), addDays('2027-01-28', i)));
  });
  it('sigue con las unidades que faltaban, sin perder ninguna', () => {
    const d = [0, 1, 2, 4].map((i) => J.jobBlocks(plan, job(), addDays('2027-01-28', i)).find((b) => b.kind === 'ingles')!);
    expect(d.map((b) => b.title)).toEqual(['Inglés: pasado (unidades 10 y 11) (1 de 2)', 'Inglés: pasado (unidades 10 y 11) (2 de 2)', 'Inglés: futuro (1 de 2)', 'Inglés: futuro (2 de 2)']);
    expect(d[0].steps.slice(0, 2).map((s) => s.text)).toEqual(['UNIDAD 10', 'UNIDAD 11']); expect(J.jobBlocks(plan, job(), '2027-03-02').find((b) => b.kind === 'ingles')!.title).toContain('puntos débiles');
  });
  it('las primeras 2 semanas no pone nada de noche', () => {
    const j = job({ soft: true }); expect(names(J.jobBlocks(plan, j, '2027-01-29'))).not.toContain('Noche'); expect(names(J.jobBlocks(plan, j, '2027-02-12'))).toContain('Noche');
  });
  it('antes del inicio y después del final vuelve el plan de búsqueda', () => {
    const p = { ...plan, jobs: [job({ to: '2027-01-28' })] };
    expect(E.planBlocks(p, '2027-01-27')).toHaveLength(1); expect(E.planBlocks(p, '2027-01-28').some((b) => b.title === 'Trabajo')).toBe(true); expect(E.planBlocks(p, '2027-01-29')[0].title).toContain('futuro');
  });
  it('avisa si la clase choca con la salida', () => {
    const school = { from: '2027-03-29', days: [0, 2], start: 1080, end: 1380 };
    expect(J.jobWarnings(job({ school })).join()).toContain('no llegas'); expect(J.jobWarnings(job({ end: 1020, school }))).toEqual([]); expect(J.jobBroken(job({ days: [] }))).toBe(true);
  });
  it('un atraso de la mañana no empuja lo de después del trabajo', () => {
    const l = J.jobBlocks(plan, job(), '2027-01-29'); const s = E.startBlock('2027-01-29', l, E.emptyDay(), 'ingles-420', timeAt('2027-01-29', 440), 'shift'); const r = E.realBlocks(l, s);
    expect(s.offset).toBe(20); expect(r.find((b) => b.kind === 'trabajo')!.start).toBe(540); expect(r.find((b) => b.kind === 'gym')!.start).toBe(1095);
    const g = E.startBlock('2027-01-29', l, E.finish(s, timeAt('2027-01-29', 520), true), 'gym-1095', timeAt('2027-01-29', 1110), 'shift'); expect(E.realBlocks(l, g).find((b) => b.title === 'Cena')!.start).toBe(1195);
  });
  it('resume una semana normal', () => { const w = J.jobWeek(plan, job()); expect(w.totals.trabajo).toBe(2400); expect(w.totals.ingles! / 60).toBeGreaterThan(12); });
});
describe('rúbrica', () => {
  const log = (rubric?: number[]) => ({ blockId: '', title: '', kind: 'proyecto' as const, minutes: 1, planned: 1, achieved: true, at: 0, rubric });
  it('suma 20 y encuentra el criterio más flojo', () => { expect(score(Array(10).fill(2))).toBe(20); expect(weakest([log([2, 2, 2, 2, 2, 0, 2, 2, 2, 2]), log()])).toEqual({ i: 5, avg: 0 }); expect(weakest([log(Array(10).fill(2))])).toBeNull(); expect(weakest([])).toBeNull(); });
});
