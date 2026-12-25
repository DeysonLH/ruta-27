import { ArrowsLeftRight, CaretLeft, CaretRight, DownloadSimple, MagnifyingGlass, Plus } from '@phosphor-icons/react';
import { useMemo, useState } from 'react';
import * as M from '../lib/money';
import { useApp, useRows, useSettings } from '../lib/store';
import type { Account, Category, Row, Tx } from '../lib/types';
import { cap, isoDay, lastOfMonth, longDay, monthName, monthTitle, shiftMonth, shortDay } from '../lib/time';
import { Bar, CatIcon, Empty, Money, motion, Press } from '../ui/kit';
import { sheet, toast, useScroll, useToday, useUi } from '../ui/state';
import { exportCsv } from './files';

const TABS = [['resumen', 'Resumen'], ['movs', 'Movimientos'], ['limites', 'Límites'], ['fijos', 'Pagos fijos'], ['cuentas', 'Cuentas'], ['deudas', 'Deudas']] as const;
export function TxRow({ t, acc, cats }: { t: Row<Tx>; acc: Map<string, Row<Account>>; cats: Map<string, Row<Category>> }) {
  const c = t.categoryId ? cats.get(t.categoryId) : undefined; const a = acc.get(t.accountId); const cur = a?.currency ?? 'PEN';
  const name = t.type === 'transfer' ? `A ${acc.get(t.toAccountId ?? '')?.name ?? 'otra cuenta'}` : c?.name ?? (t.debtId ? 'Deuda' : 'Otros');
  return <button type="button" className="item" onClick={() => sheet({ t: 'mov', id: t.id })}><span className="ico">{t.type === 'transfer' ? <ArrowsLeftRight size={20} /> : <CatIcon name={c?.icon ?? 'dots'} />}</span>
    <span className="crece"><span className="corta" style={{ display: 'block', fontWeight: 550 }}>{t.note || name}</span><span className="suave chico">{t.note ? `${name}, ${a?.name ?? ''}` : a?.name}</span></span>
    <span className={`num ${t.type === 'income' ? 'ok' : ''}`} style={{ fontWeight: 600 }}>{t.type === 'income' ? '+' : t.type === 'expense' ? '-' : ''}{M.money(t.amount, cur)}</span></button>;
}
export function Dinero() {
  const today = useToday(); const date = isoDay(new Date()); const thisMonth = date.slice(0, 7); const [ym, setYm] = useState(thisMonth); const tab = useUi((s) => s.money); const ref = useScroll('dinero');
  const accounts = useRows('account'), txs = useRows('tx'), cats = useRows('category'), moves = useRows('goalMove'), set = useSettings();
  const w = useMemo(() => M.wealth(accounts, txs, moves, set.usdRate), [accounts, txs, moves, set.usdRate]);
  void today;
  return <div className="pantalla" ref={ref}>
    <header className="fila entre"><h1 className="t1">Dinero</h1><div className="fila" style={{ gap: 0 }}><Press label="Mes anterior" onClick={() => setYm(shiftMonth(ym, -1))} style={{ width: 40, height: 44 }}><CaretLeft size={18} /></Press><span style={{ fontWeight: 550, minWidth: 92, textAlign: 'center' }}>{ym.slice(0, 4) === date.slice(0, 4) ? cap(monthName(ym)) : monthTitle(ym)}</span><Press label="Mes siguiente" disabled={ym >= thisMonth} style={{ width: 40, height: 44, opacity: ym >= thisMonth ? 0.3 : 1 }} onClick={() => setYm(shiftMonth(ym, 1))}><CaretRight size={18} /></Press></div></header>
    <section className="tarjeta oscura" style={{ marginTop: 18, padding: 20, borderRadius: 26 }}><p className="suave">Todo tu dinero</p><p style={{ fontSize: 38, fontWeight: 650, lineHeight: 1.15 }}><Money v={w.total} /></p>
      <div className="fila" style={{ marginTop: 16 }}><div className="crece"><p className="suave chico">Libre</p><p style={{ fontWeight: 600, fontSize: 17 }}><Money v={w.free} /></p></div><div className="crece"><p className="suave chico">En metas</p><p style={{ fontWeight: 600, fontSize: 17 }}><Money v={w.saved} /></p></div></div>
      {w.free < 0 && <p style={{ marginTop: 12, color: 'var(--sol)' }}>Apartaste más de lo que tienes. Retira algo de una meta.</p>}{w.noRate && <p style={{ marginTop: 12, color: 'var(--sol)' }}>Tus dólares no suman todavía: falta el tipo de cambio en Ajustes.</p>}</section>
    <div className="riel" role="tablist" style={{ marginTop: 16, gap: 8, scrollSnapType: 'none' }}>{TABS.map(([id, l]) => <button type="button" role="tab" className="ficha" key={id} aria-selected={tab === id} onClick={(e) => { useUi.setState({ money: id }); e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }}>{l}</button>)}</div>
    <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} style={{ marginTop: 20 }}>
      {tab === 'resumen' && <Resumen ym={ym} date={date} txs={txs} accounts={accounts} cats={cats} rate={set.usdRate} />}
      {tab === 'movs' && <Movs ym={ym} txs={txs} accounts={accounts} cats={cats} />}
      {tab === 'limites' && <Limites ym={ym} date={date} txs={txs} accounts={accounts} cats={cats} rate={set.usdRate} />}
      {tab === 'fijos' && <Fijos date={date} rate={set.usdRate} />}
      {tab === 'cuentas' && <Cuentas by={w.byAccount} accounts={accounts} />}
      {tab === 'deudas' && <Deudas date={date} />}
    </motion.div>
  </div>;
}
type P = { ym: string; txs: Row<Tx>[]; accounts: Row<Account>[]; cats: Row<Category>[] };
function Resumen({ ym, date, txs, accounts, cats, rate }: P & { date: string; rate: number | null }) {
  const months = useMemo(() => M.lastMonths(ym, 6, txs, accounts, rate), [ym, txs, accounts, rate]); const cur = months[5], prev = months[4];
  const top = Math.max(1, ...months.flatMap((m) => [m.income, m.expense])); const byCat = Object.entries(cur.byCat).sort((a, b) => b[1] - a[1]); const names = new Map(cats.map((c) => [c.id, c]));
  const limits = M.budgets(cats, cur.byCat).filter((b) => b.limit !== null); const left = limits.reduce((n, b) => n + Math.max(0, b.left!), 0); const days = lastOfMonth(ym) - Number(date.slice(8)) + 1;
  const diff = prev.expense ? Math.round(((cur.expense - prev.expense) / prev.expense) * 100) : null;
  if (!txs.length) return <Empty title="Aquí verás en qué se va tu dinero" text="Anota tu primer gasto o ingreso y el resumen se arma solo." action="Anotar un gasto" onClick={() => sheet({ t: 'mov', type: 'expense' })} />;
  return <>
    <div className="fila" style={{ alignItems: 'stretch' }}><div className="tarjeta crece"><p className="suave chico">Entró</p><p className="ok" style={{ fontSize: 20, fontWeight: 650 }}><Money v={cur.income} short /></p></div><div className="tarjeta crece"><p className="suave chico">Salió</p><p style={{ fontSize: 20, fontWeight: 650 }}><Money v={cur.expense} short /></p></div></div>
    <p style={{ marginTop: 14 }}>{cur.net >= 0 ? <>Te quedaron <b>{M.moneyShort(cur.net)}</b> este mes.</> : <>Gastaste <b className="alerta">{M.moneyShort(-cur.net)}</b> más de lo que entró.</>}{diff !== null && diff !== 0 && ` Tus gastos ${diff > 0 ? 'subieron' : 'bajaron'} ${Math.abs(diff)}% frente a ${monthName(prev.ym)}.`}</p>
    <section className="tarjeta" style={{ marginTop: 16 }}><h2 className="t2" style={{ fontSize: 16 }}>Últimos 6 meses</h2>
      <div className="fila" style={{ height: 132, alignItems: 'flex-end', gap: 10, marginTop: 14 }} role="img" aria-label={months.map((m) => `${monthName(m.ym)}: entró ${M.moneyShort(m.income)}, salió ${M.moneyShort(m.expense)}`).join('. ')}>{months.map((m) => <div key={m.ym} className="crece" style={{ textAlign: 'center' }}><div style={{ height: 106, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', gap: 3 }}>{([['income', '#7E9F78'], ['expense', 'var(--bosque)']] as const).map(([k, c]) => <motion.div key={k} initial={{ height: 0 }} animate={{ height: `${Math.max(2, (m[k] / top) * 100)}%` }} transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }} style={{ width: 13, borderRadius: 4, background: c }} />)}</div><span className={m.ym === ym ? '' : 'suave'} style={{ fontSize: 12, fontWeight: m.ym === ym ? 600 : 400 }}>{cap(monthName(m.ym).slice(0, 3))}</span></div>)}</div>
      <div className="fila chico suave" style={{ marginTop: 10, gap: 16 }}><span className="fila" style={{ gap: 6 }}><i style={{ width: 10, height: 10, borderRadius: 3, background: '#7E9F78' }} />Entró</span><span className="fila" style={{ gap: 6 }}><i style={{ width: 10, height: 10, borderRadius: 3, background: 'var(--bosque)' }} />Salió</span></div></section>
    {limits.length > 0 && ym === date.slice(0, 7) && <div className="tarjeta" style={{ marginTop: 12, background: 'var(--salvia)' }}><p>Puedes gastar <b className="num">{M.money(Math.floor(left / days))}</b> por día hasta fin de mes sin pasar tus límites.</p></div>}
    {byCat.length > 0 && <section className="sec"><div className="fila"><h2 className="t2">En qué gastaste</h2></div>{byCat.map(([id, v]) => <div key={id} style={{ marginBottom: 16 }}><div className="fila entre" style={{ marginBottom: 7 }}><span className="fila" style={{ gap: 9 }}><CatIcon name={names.get(id)?.icon ?? 'dots'} size={19} />{names.get(id)?.name ?? 'Otros'}</span><span className="num"><b style={{ fontWeight: 600 }}>{M.money(v)}</b> <span className="suave chico">{Math.round((v / cur.expense) * 100)}%</span></span></div><Bar v={v / byCat[0][1]} /></div>)}</section>}
  </>;
}
function Movs({ ym, txs, accounts, cats }: P) {
  const [q, setQ] = useState(''); const [f, setF] = useState<'todo' | Tx['type']>('todo'); const acc = new Map(accounts.map((a) => [a.id, a])); const cm = new Map(cats.map((c) => [c.id, c]));
  const n = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const list = txs.filter((t) => (q ? n(`${t.note} ${cm.get(t.categoryId ?? '')?.name ?? ''} ${acc.get(t.accountId)?.name ?? ''} ${t.amount / 100}`).includes(n(q)) : t.date.startsWith(ym)) && (f === 'todo' || t.type === f)).sort((a, b) => b.date.localeCompare(a.date) || b.at - a.at);
  const days = [...new Set(list.map((t) => t.date))];
  return <><label className="campo" style={{ marginTop: 0, position: 'relative' }}><MagnifyingGlass size={19} style={{ position: 'absolute', left: 14, top: 15 }} /><input aria-label="Buscar movimientos" placeholder="Busca en todos los meses" value={q} onChange={(e) => setQ(e.target.value)} style={{ paddingLeft: 42 }} /></label>
    <div className="fila entre" style={{ marginTop: 12 }}><div className="riel" style={{ margin: 0, padding: 0, gap: 8, scrollSnapType: 'none' }}>{([['todo', 'Todo'], ['expense', 'Gastos'], ['income', 'Ingresos'], ['transfer', 'Traspasos']] as const).map(([k, l]) => <Press key={k} className="ficha" pressed={f === k} onClick={() => setF(k)}>{l}</Press>)}</div></div>
    {days.map((d) => <section key={d} style={{ marginTop: 20 }}><h3 className="suave chico">{longDay(d)}</h3><div className="lista">{list.filter((t) => t.date === d).map((t) => <TxRow key={t.id} t={t} acc={acc} cats={cm} />)}</div></section>)}
    {!list.length && <div style={{ marginTop: 18 }}><Empty title={q ? 'Nada coincide' : 'Sin movimientos este mes'} text={q ? 'Prueba con otra palabra o con el monto.' : 'Los gastos e ingresos que anotes aparecen aquí.'} /></div>}
    {txs.length > 0 && <Press className="btn papel" style={{ marginTop: 22 }} onClick={() => void exportCsv()}><DownloadSimple size={19} />Exportar para Excel</Press>}</>;
}
function Limites({ ym, date, txs, accounts, cats, rate }: P & { date: string; rate: number | null }) {
  const list = M.budgets(cats, M.monthSummary(ym, txs, accounts, rate).byCat); const elapsed = ym === date.slice(0, 7) ? Number(date.slice(8)) / lastOfMonth(ym) : 1;
  return <><p className="suave" style={{ marginBottom: 14 }}>Pon un tope mensual y te aviso si vas muy rápido.</p>{list.map((b) => { const r = b.limit ? b.spent / b.limit : 0; const over = b.left !== null && b.left < 0; return <Press key={b.id} className="tarjeta" style={{ width: '100%', textAlign: 'left', marginBottom: 10 }} onClick={() => sheet({ t: 'apartado', id: b.id })}><div className="fila"><span className="ico"><CatIcon name={b.icon} /></span><span className="crece" style={{ fontWeight: 600 }}>{b.name}</span><span className="num">{M.moneyShort(b.spent)}</span></div>
    {b.limit === null ? <p className="suave chico" style={{ marginTop: 10 }}>Sin tope. Toca para poner uno.</p> : <><div style={{ margin: '14px 0 8px' }}><Bar v={r} color={over ? 'var(--alerta)' : undefined} /></div><p className={`chico ${over ? 'alerta' : 'suave'}`}>{over ? `Te pasaste por ${M.moneyShort(-b.left!)}` : `Quedan ${M.moneyShort(b.left!)} de ${M.moneyShort(b.limit)}`}{!over && r > elapsed + 0.15 && '. Vas más rápido que el mes.'}</p></>}</Press>; })}
    <Press className="btn papel" onClick={() => sheet({ t: 'apartado' })}><Plus size={18} />Nuevo apartado</Press></>;
}
function Fijos({ date, rate }: { date: string; rate: number | null }) {
  const list = useRows('recurring').map((r) => ({ r, n: M.nextDue(r, date) })).sort((a, b) => a.n.days - b.n.days); const cats = new Map(useRows('category').map((c) => [c.id, c]));
  const total = list.reduce((n, { r }) => n + M.toPen(r.amount, r.currency, rate), 0); const accounts = useRows('account');
  const pay = (id: string) => { const x = list.find((l) => l.r.id === id)!; const { r, n } = x; const s = useApp.getState(); const a = accounts.find((q) => q.id === r.accountId) ?? accounts[0]; if (!a) { sheet({ t: 'cuenta' }); return; }
    const amount = a.currency === r.currency ? r.amount : rate ? Math.round(r.currency === 'USD' ? r.amount * rate : r.amount / rate) : null; if (amount === null) { toast('Falta el tipo de cambio en Ajustes'); return; }
    const tx = crypto.randomUUID(); const before = r.paid; s.put('tx', tx, { type: 'expense', amount, accountId: a.id, categoryId: r.categoryId, note: r.name, date, at: Date.now(), recurringId: r.id }); s.patch('recurring', r.id, { paid: n.ym });
    toast(`${r.name} pagado`, () => { s.del('tx', tx); s.patch('recurring', r.id, { paid: before }); }); };
  if (!list.length) return <Empty title="Tus pagos de cada mes" text="Internet, celular, Claude, ChatGPT. Te aviso 2 días antes de cada cobro." action="Agregar pago fijo" onClick={() => sheet({ t: 'fijo' })} />;
  return <><div className="tarjeta" style={{ background: 'var(--salvia)', marginBottom: 8 }}><p>Pagas <b className="num">{M.moneyShort(total)}</b> al mes, que son <b className="num">{M.moneyShort(total * 12)}</b> al año.</p></div>
    <div className="lista">{list.map(({ r, n }) => <div className="item" key={r.id}><button type="button" className="fila crece" style={{ textAlign: 'left' }} onClick={() => sheet({ t: 'fijo', id: r.id })}><span className="ico"><CatIcon name={cats.get(r.categoryId)?.icon ?? 'dots'} /></span><span className="crece"><span className="corta" style={{ fontWeight: 600, display: 'block' }}>{r.name}</span><span className={`chico ${n.days < 0 ? 'alerta' : 'suave'}`}>{M.money(r.amount, r.currency)}, {n.days < 0 ? `venció el ${shortDay(n.date)}` : n.days === 0 ? 'hoy' : shortDay(n.date)}</span></span></button>{n.days <= 7 && <Press className="btn claro menor" onClick={() => pay(r.id)}>Pagado</Press>}</div>)}</div>
    <Press className="btn papel" style={{ marginTop: 14 }} onClick={() => sheet({ t: 'fijo' })}><Plus size={18} />Agregar pago fijo</Press></>;
}
function Cuentas({ by, accounts }: { by: Record<string, number>; accounts: Row<Account>[] }) {
  const T = { efectivo: 'Efectivo', digital: 'Billetera digital', banco: 'Banco' };
  return <><div className="lista">{[...accounts].sort((a, b) => a.order - b.order).map((a) => <button type="button" className="item" key={a.id} onClick={() => sheet({ t: 'cuenta', id: a.id })}><span className="ico"><CatIcon name={a.type === 'digital' ? 'phone' : a.type === 'banco' ? 'bank' : 'coins'} /></span><span className="crece"><b style={{ fontWeight: 600 }}>{a.name}</b><br /><span className="suave chico">{T[a.type]}{a.currency === 'USD' && ' en dólares'}</span></span><b className={`num ${by[a.id] < 0 ? 'alerta' : ''}`} style={{ fontWeight: 600 }}>{M.money(by[a.id] ?? 0, a.currency)}</b></button>)}</div>
    <div className="fila" style={{ marginTop: 14 }}><Press className="btn papel" onClick={() => sheet({ t: 'cuenta' })}><Plus size={18} />Cuenta</Press>{accounts.length > 1 && <Press className="btn papel" onClick={() => sheet({ t: 'mov', type: 'transfer' })}><ArrowsLeftRight size={18} />Traspasar</Press>}</div></>;
}
function Deudas({ date }: { date: string }) {
  const all = useRows('debt'); const list = [...all].sort((a, b) => Number(M.debtLeft(a) === 0) - Number(M.debtLeft(b) === 0) || b.at - a.at); const sum = (d: string) => all.filter((x) => x.dir === d).reduce((n, x) => n + M.debtLeft(x), 0);
  if (!list.length) return <Empty title="Quién debe a quién" text="Anota lo que te deben o lo que debes, y ve abonando por partes." action="Anotar deuda" onClick={() => sheet({ t: 'deuda' })} />;
  return <><div className="fila"><div className="tarjeta crece"><p className="suave chico">Te deben</p><p className="ok" style={{ fontSize: 20, fontWeight: 650 }}><Money v={sum('meDeben')} short /></p></div><div className="tarjeta crece"><p className="suave chico">Debes</p><p style={{ fontSize: 20, fontWeight: 650 }}><Money v={sum('debo')} short /></p></div></div>
    <div className="lista" style={{ marginTop: 8 }}>{list.map((d) => { const left = M.debtLeft(d); return <div className="item" key={d.id}><button type="button" className="crece" style={{ textAlign: 'left' }} onClick={() => sheet({ t: 'deuda', id: d.id })}><b style={{ fontWeight: 600 }}>{d.person}</b><br /><span className={`chico ${left && d.due && d.due < date ? 'alerta' : 'suave'}`}>{left === 0 ? 'Saldada' : `${d.dir === 'meDeben' ? 'Te debe' : 'Le debes'} ${M.moneyShort(left)}${d.paid ? ` de ${M.moneyShort(d.amount)}` : ''}${d.due ? `, hasta el ${shortDay(d.due)}` : ''}`}</span></button>{left > 0 && <Press className="btn claro menor" onClick={() => sheet({ t: 'abono', id: d.id })}>Abonar</Press>}</div>; })}</div>
    <Press className="btn papel" style={{ marginTop: 14 }} onClick={() => sheet({ t: 'deuda' })}><Plus size={18} />Anotar deuda</Press></>;
}
