import type { Account, Category, Currency, Debt, Goal, GoalMove, Recurring, Row, Tx } from './types';
import { daysBetween, lastOfMonth, pad, shiftMonth } from './time';

/** Todo el dinero va en céntimos enteros: así 0.10 + 0.20 siempre da 0.30. */
export function toCents(text: string): number | null {
  let t = text.trim().replace(/[^\d.,]/g, '');
  if (!/\d/.test(t)) return null;
  const last = Math.max(t.lastIndexOf('.'), t.lastIndexOf(','));
  const decimals = last >= 0 ? t.length - last - 1 : 0;
  // Un separador con 3 cifras detrás es de miles (1,200). Con 1 o 2, son céntimos.
  if (last >= 0 && decimals <= 2) t = `${t.slice(0, last).replace(/[.,]/g, '')}.${t.slice(last + 1)}`;
  else t = t.replace(/[.,]/g, '');
  const n = Math.round(Number(t) * 100);
  return Number.isSafeInteger(n) && n < 1e12 ? n : null;
}
const fmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const sign = (c: Currency) => (c === 'USD' ? '$' : 'S/');
export const money = (c: number, cur: Currency = 'PEN') => `${c < 0 ? '-' : ''}${sign(cur)} ${fmt.format(Math.abs(c) / 100)}`;
/** Sin céntimos cuando son cero, para títulos y metas. */
export const moneyShort = (c: number, cur: Currency = 'PEN') => money(c, cur).replace(/\.00$/, '');

export const toPen = (c: number, cur: Currency, rate: number | null) => (cur === 'PEN' ? c : rate ? Math.round(c * rate) : 0);

export function balances(accounts: Row<Account>[], txs: Tx[]) {
  const out: Record<string, number> = Object.fromEntries(accounts.map((a) => [a.id, a.initial]));
  for (const t of txs) {
    if (t.accountId in out) out[t.accountId] += t.type === 'income' ? t.amount : -t.amount;
    if (t.type === 'transfer' && t.toAccountId && t.toAccountId in out) out[t.toAccountId] += t.toAmount ?? t.amount;
  }
  return out;
}
export function wealth(accounts: Row<Account>[], txs: Tx[], moves: GoalMove[], rate: number | null) {
  const b = balances(accounts, txs);
  const total = accounts.reduce((n, a) => n + toPen(b[a.id], a.currency, rate), 0);
  const saved = moves.reduce((n, m) => n + m.amount, 0);
  const noRate = !rate && accounts.some((a) => a.currency === 'USD' && b[a.id] !== 0);
  return { total, saved, free: total - saved, noRate, byAccount: b };
}
const penOf = (t: Tx, acc: Map<string, Account>, rate: number | null) => toPen(t.amount, acc.get(t.accountId)?.currency ?? 'PEN', rate);

export function monthSummary(ym: string, txs: Tx[], accounts: Row<Account>[], rate: number | null) {
  const acc = new Map(accounts.map((a) => [a.id, a])); let income = 0, expense = 0; const byCat: Record<string, number> = {};
  for (const t of txs) {
    if (!t.date.startsWith(ym) || t.type === 'transfer' || t.debtId) continue;
    const v = penOf(t, acc, rate);
    if (t.type === 'income') income += v; else { expense += v; const k = t.categoryId ?? 'otros'; byCat[k] = (byCat[k] ?? 0) + v; }
  }
  return { income, expense, net: income - expense, byCat };
}
export const lastMonths = (ym: string, n: number, txs: Tx[], accounts: Row<Account>[], rate: number | null) =>
  Array.from({ length: n }, (_, i) => { const m = shiftMonth(ym, i - n + 1); return { ym: m, ...monthSummary(m, txs, accounts, rate) }; });

export function budgets(cats: Row<Category>[], byCat: Record<string, number>) {
  return cats.filter((c) => c.type === 'expense').sort((a, b) => a.order - b.order)
    .map((c) => ({ ...c, spent: byCat[c.id] ?? 0, left: c.limit === null ? null : c.limit - (byCat[c.id] ?? 0) }));
}

export const dueDate = (r: Recurring, ym: string) => `${ym}-${pad(Math.min(r.day, lastOfMonth(ym)))}`;
/** Próximo cobro pendiente: el de este mes si no está pagado, si no el siguiente. */
export function nextDue(r: Recurring, today: string) {
  const ym = today.slice(0, 7);
  let m = r.paid && r.paid >= ym ? shiftMonth(r.paid, 1) : ym;
  // Si lo anotaste cuando la fecha de este mes ya pasó, empieza el mes siguiente.
  if (!r.paid && dueDate(r, m) < r.since) m = shiftMonth(m, 1);
  const date = dueDate(r, m); return { ym: m, date, days: daysBetween(today, date) };
}
export const goalSaved = (id: string, moves: GoalMove[]) => moves.reduce((n, m) => (m.goalId === id ? n + m.amount : n), 0);
export function goalPace(g: Goal, saved: number, today: string) {
  if (!g.target) return null;
  const left = Math.max(0, g.target - saved); const pct = Math.min(1, Math.max(0, saved / g.target));
  if (!g.deadline || left === 0) return { left, pct, perMonth: null, days: null };
  const days = daysBetween(today, g.deadline);
  return { left, pct, days, perMonth: days <= 0 ? left : Math.ceil(left / Math.max(1, days / 30.44)) };
}
/** Reparte un ingreso entre metas según porcentajes, sin perder ni inventar céntimos. */
export function splitIncome(amount: number, split: Record<string, number>) {
  return Object.entries(split).filter(([, p]) => p > 0).map(([goalId, p]) => ({ goalId, amount: Math.floor((amount * p) / 100) })).filter((x) => x.amount > 0);
}
export const debtLeft = (d: Debt) => Math.max(0, d.amount - d.paid);

export function csv(txs: Row<Tx>[], accounts: Row<Account>[], cats: Row<Category>[]) {
  const a = new Map(accounts.map((x) => [x.id, x])); const c = new Map(cats.map((x) => [x.id, x.name]));
  // Un texto que empieza con = + - @ se ejecutaría como fórmula en Excel.
  const q = (s: string) => `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
  const T = { expense: 'Gasto', income: 'Ingreso', transfer: 'Transferencia' };
  const rows = [...txs].sort((x, y) => x.date.localeCompare(y.date) || x.at - y.at).map((t) => {
    const ac = a.get(t.accountId);
    return [t.date, T[t.type], q(t.categoryId ? c.get(t.categoryId) ?? 'Otros' : ''), q(ac?.name ?? ''), ac?.currency ?? 'PEN', (t.amount / 100).toFixed(2), q(t.note)].join(',');
  });
  return `\uFEFFFecha,Tipo,Apartado,Cuenta,Moneda,Monto,Nota\r\n${rows.join('\r\n')}\r\n`;
}
