import { describe, expect, it } from 'vitest';
import * as M from '../src/lib/money';
import type { Account, Row, Tx } from '../src/lib/types';
const acc: Row<Account>[] = [{ id: 'a', name: 'Yape', type: 'digital', currency: 'PEN', initial: 10000, order: 0 }, { id: 'u', name: 'Dólares', type: 'banco', currency: 'USD', initial: 0, order: 1 }];
const tx = (p: Partial<Tx>): Tx => ({ type: 'expense', amount: 100, accountId: 'a', note: '', date: '2027-01-05', at: 1, ...p });
describe('dinero', () => {
  it.each([['12.50', 1250], ['12,5', 1250], ['1,200', 120000], ['1,200.50', 120050], ['1.200,50', 120050], ['S/ 50000', 5000000], ['0.1', 10], ['', null], ['abc', null]])('lee %s', (t, c) => expect(M.toCents(t)).toBe(c));
  it('suma saldos, transferencias y dólares', () => {
    const t = [tx({ type: 'income', amount: 50000, accountId: 'u' }), tx({ amount: 2550 }), tx({ type: 'transfer', amount: 10000, accountId: 'u', toAccountId: 'a', toAmount: 37500 })];
    const w = M.wealth(acc, t, [{ goalId: 'g', amount: 20000, date: '', at: 0 }], 3.75);
    expect(w.byAccount).toEqual({ a: 44950, u: 40000 }); expect(w.total).toBe(194950); expect(w.free).toBe(174950);
    expect(M.wealth(acc, t, [], null).noRate).toBe(true);
  });
  it('el resumen del mes ignora transferencias, otros meses y deudas', () => {
    const t = [tx({ categoryId: 'ia' }), tx({ categoryId: 'ia', amount: 300 }), tx({ date: '2027-02-01' }), tx({ type: 'transfer', toAccountId: 'u' }), tx({ debtId: 'x' }), tx({ type: 'income', amount: 900 })];
    expect(M.monthSummary('2027-01', t, acc, null)).toEqual({ income: 900, expense: 400, net: 500, byCat: { ia: 400 } });
  });
  it('calcula el próximo cobro, también en meses cortos', () => {
    const r = { name: '', amount: 1, currency: 'PEN' as const, accountId: '', categoryId: '', day: 31, paid: null, since: '2027-02-01' };
    expect(M.nextDue(r, '2027-02-10')).toEqual({ ym: '2027-02', date: '2027-02-28', days: 18 });
    expect(M.nextDue({ ...r, paid: '2027-02' }, '2027-02-10').date).toBe('2027-03-31');
    expect(M.nextDue({ ...r, day: 5, since: '2027-01-20' }, '2027-01-20').date).toBe('2027-02-05');
    expect(M.nextDue({ ...r, day: 5, since: '2026-12-01' }, '2027-01-20').days).toBe(-15);
  });
  it('dice cuánto ahorrar al mes', () => {
    expect(M.goalPace({ name: '', target: 5000000, deadline: '2027-12-31', cover: '', order: 0 }, 0, '2027-01-01')!.perMonth).toBe(418132);
    expect(M.goalPace({ name: '', target: null, deadline: null, cover: '', order: 0 }, 5, '2027-01-01')).toBeNull();
  });
  it('reparte sin inventar céntimos', () => { const s = M.splitIncome(1001, { a: 33, b: 33, c: 34 }); expect(s.reduce((n, x) => n + x.amount, 0)).toBeLessThanOrEqual(1001); });
  it('el CSV neutraliza fórmulas', () => expect(M.csv([{ id: '1', ...tx({ note: '=1+1' }) }], acc, [])).toContain(`"'=1+1"`));
});
