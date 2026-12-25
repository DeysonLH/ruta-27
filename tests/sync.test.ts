import { describe, expect, it, vi } from 'vitest';
vi.mock('@capacitor/preferences', () => ({ Preferences: { get: async () => ({ value: null }), set: async () => {}, remove: async () => {} } }));
import { merge, pending } from '../src/lib/sync';
import { emptyDb } from '../src/lib/store';
import { buildNotices } from '../src/lib/notices';
import { emptyDay, startBlock, planBlocks } from '../src/lib/engine';
import { readCode } from '../src/lib/plan';
import { timeAt } from '../src/lib/time';
import { defaults } from '../src/lib/store';
import type { PlanFile } from '../src/lib/types';
const plan: PlanFile = { v: 1, strs: ['Inglés 1: algo', 'Unidad 3', 'Unidad 4'], days: { '2027-01-04': [{ s: 420, e: 570, t: 0, k: 'ingles', p: [[0, 60, 1, []], [60, 150, 2, []]], h: [], n: [], g: -1 }] }, milestones: {}, seed: { name: '', goals: [], categories: [] } };
describe('respaldo', () => {
  it('gana el cambio más reciente y respeta borrados', () => {
    const db = emptyDb(); db.goal.g = { d: { name: 'local' } as never, u: 10 };
    const r = (u: number, deleted = false) => [{ kind: 'goal' as const, id: 'g', data: { name: 'nube' }, deleted, updated_at: u, synced_at: '' }];
    expect(merge(db, r(5))).toBe(db); expect(merge(db, r(20)).goal.g.d.name).toBe('nube'); expect(merge(db, r(20, true)).goal.g.x).toBe(1);
    expect(pending(db, 9)).toHaveLength(1); expect(pending(db, 10)).toHaveLength(0);
  });
});
describe('avisos', () => {
  const base = { plan, customs: [], recurring: [], set: defaults };
  it('avisa 5 minutos antes y al empezar', () => {
    const n = buildNotices({ ...base, now: timeAt('2027-01-04', 400), day: emptyDay }); expect(n.map((x) => x.at)).toEqual([timeAt('2027-01-04', 415), timeAt('2027-01-04', 420)]);
  });
  it('con el bloque corriendo avisa del cambio de tarea y del final, ya corridos', () => {
    const now = timeAt('2027-01-04', 440); const st = startBlock('2027-01-04', planBlocks(plan, '2027-01-04'), emptyDay(), 'ingles-420', now, 'shift');
    const n = buildNotices({ ...base, now, day: (d) => (d === '2027-01-04' ? st : emptyDay()) });
    expect(n.map((x) => [(x.at - timeAt('2027-01-04', 0)) / 60000, x.title])).toEqual([[500, 'Unidad 4'], [590, 'Terminó Inglés 1']]);
  });
  it('rechaza códigos inventados', () => { expect(readCode('hola')).toBeNull(); expect(readCode('CUMBRE.eyJ1IjoiaHR0cDovL21hbG8uY29tIn0')).toBeNull(); });
});
