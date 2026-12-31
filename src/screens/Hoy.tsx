import { ArrowDown, ArrowUp, CaretRight, GearSix, Play, Timer } from '@phosphor-icons/react';
import { useMemo } from 'react';
import * as E from '../lib/engine';
import { cover } from '../lib/covers';
import { goalPace, goalSaved, money, moneyShort, nextDue, wealth } from '../lib/money';
import { dayOf, planOf, rows, useApp, usePlan, useRows, useSettings } from '../lib/store';
import { addDays, clock, daysBetween, hhmm, longDay, minuteOf, monday, planDay, isoDay, shortDay, span } from '../lib/time';
import { Bar, Empty, KindIcon, Money, Press } from '../ui/kit';
import { InstallCard } from '../ui/install';
import { open, sheet, useNow, useScroll, useUi } from '../ui/state';
import { begin } from './actions';

export function weekTotals(day: string) {
  const { db } = useApp.getState(); const plan = planOf(useApp.getState()); const m = monday(day); const customs = rows(db, 'custom');
  const list = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(m, i); const st = dayOf(db, d); const work = E.planBlocks(plan, d, customs).filter((b) => b.kind !== 'rutina');
    return { d, planned: work.reduce((n, b) => n + b.end - b.start, 0), done: st.logs.filter((l) => l.kind !== 'rutina').reduce((n, l) => n + l.minutes, 0) };
  });
  return { list, planned: list.reduce((n, x) => n + x.planned, 0), done: list.reduce((n, x) => n + x.done, 0) };
}
export function Hoy() {
  const now = useNow(1000); const today = planDay(now); const ref = useScroll('hoy');
  const db = useApp((s) => s.db); const plan = usePlan(); const set = useSettings();
  const accounts = useRows('account'), txs = useRows('tx'), moves = useRows('goalMove'), goals = useRows('goal'), fixed = useRows('recurring'), customs = useRows('custom');
  const w = useMemo(() => wealth(accounts, txs, moves, set.usdRate), [accounts, txs, moves, set.usdRate]);
  const blocks = useMemo(() => E.planBlocks(plan, today, customs), [plan, today, customs]);
  const st = dayOf(db, today); const real = useMemo(() => E.realBlocks(blocks, st), [blocks, st]);
  const min = minuteOf(now, today); const cur = E.currentBlock(real, st, min); const fix = E.bedtimeFix(blocks, st, set.bedtime);
  const days = plan ? Object.keys(plan.days) : []; const first = days[0], last = days.at(-1);
  const job = set.jobs.find((x) => (!x.to || x.to >= today)) ?? null;
  const note = job && job.from <= today ? `Semana ${Math.floor(daysBetween(job.from, today) / 7) + 1} en tu trabajo` : job ? `${daysBetween(today, job.from)} ${daysBetween(today, job.from) === 1 ? 'día' : 'días'} para tu trabajo` : !first ? 'A tu ritmo' : today < first ? `Faltan ${daysBetween(today, first)} ${daysBetween(today, first) === 1 ? 'día' : 'días'}` : today <= last! ? `Día ${daysBetween(first, today) + 1} de ${daysBetween(first, last!) + 1}` : 'Plan completado';
  const h = new Date(now).getHours(); const hi = h < 5 || h >= 19 ? 'Buenas noches,' : h < 12 ? 'Buenos días,' : 'Buenas tardes,';
  const week = useMemo(() => weekTotals(today), [today, db.day, plan, customs]);
  const cal = isoDay(new Date(now)); const bills = fixed.map((r) => ({ r, n: nextDue(r, cal) })).filter((x) => x.n.days <= 7).sort((a, b) => a.n.days - b.n.days);
  const paused = st.active ? E.runningPause(st.active, now) : null;
  return <div className="pantalla" ref={ref}>
    <header className="fila entre" style={{ alignItems: 'flex-start' }}>
      <div><p style={{ fontSize: 20 }}>{hi}</p><h1 className="t1" style={{ fontSize: 38 }}>{set.name || 'Hola'}</h1><p className="nota" style={{ marginTop: 6, transform: 'rotate(-2deg)', transformOrigin: 'left' }}>{note}</p></div>
      <Press className="redondo" label="Ajustes" onClick={() => open({ t: 'ajustes' })}><GearSix size={22} /></Press>
    </header>

    <section className="foto saldo" style={{ marginTop: 20, padding: 18, minHeight: 226, display: 'flex', flexDirection: 'column' }}>
      <img src={cover('valle')} alt="" />
      <button type="button" style={{ textAlign: 'left' }} onClick={() => useUi.getState().go('dinero')}>
        <p className="suave">Libre para usar</p><p style={{ fontSize: 40, fontWeight: 650, lineHeight: 1.1 }}><Money v={w.free} /></p>
        <p className="suave chico" style={{ marginTop: 4 }}>{w.saved > 0 ? `Además tienes ${moneyShort(w.saved)} apartados en metas` : 'Lo que apartes en metas no se cuenta aquí'}</p>
      </button>
      <div className="fila" style={{ marginTop: 'auto', gap: 10 }}><Press className="btn vidrio" onClick={() => sheet({ t: 'mov', type: 'expense' })}><ArrowUp size={18} weight="bold" />Gasté</Press><Press className="btn vidrio" onClick={() => sheet({ t: 'mov', type: 'income' })}><ArrowDown size={18} weight="bold" />Gané</Press></div>
    </section>
    <InstallCard />

    <section className="sec">
      <div className="fila entre"><h2 className="t2">{st.active ? 'En marcha' : cur?.now ? 'Ahora toca' : cur ? 'Lo próximo' : 'Tu tiempo'}</h2><Press className="fila chico" onClick={() => sheet({ t: 'libre' })} style={{ minHeight: 40, gap: 6 }}><Timer size={18} />Sesión libre</Press></div>
      {st.active ? <Press className="tarjeta oscura" style={{ width: '100%', textAlign: 'left' }} onClick={() => open({ t: 'foco' })}>
        <div className="fila entre"><span className="crece" style={{ fontWeight: 600 }}>{st.active.title}</span><CaretRight size={18} /></div>
        <p className="num" style={{ fontSize: 46, fontWeight: 600, lineHeight: 1.15 }}>{paused ? clock(paused.to - now) : clock(st.active.endsAt - now)}</p>
        <p className="suave">{paused ? 'En pausa. Vuelve sola al terminar.' : now >= st.active.endsAt ? 'Terminó. Marca si lo lograste.' : `Termina a las ${hhmm(minuteOf(st.active.endsAt, today))}`}</p>
      </Press> : cur ? <div className="tarjeta oscura">
        <button type="button" style={{ textAlign: 'left', width: '100%' }} onClick={() => sheet({ t: 'bloque', day: today, id: cur.block.id })}>
          <div className="fila entre"><span className="suave num">{hhmm(cur.block.start)} a {hhmm(cur.block.end)}</span><KindIcon kind={cur.block.kind} /></div>
          <p style={{ fontSize: 21, fontWeight: 600, letterSpacing: '-.02em', lineHeight: 1.25, marginTop: 6 }}>{cur.block.title}</p>
          <p className="suave" style={{ marginTop: 6 }}>{cur.now ? cur.block.today[0] ?? cur.block.steps[0]?.text : `Empieza en ${span(cur.block.start - min)}`}</p>
        </button>
        <Press className="btn vidrio" style={{ marginTop: 16 }} onClick={() => begin(cur.block.id)}><Play size={18} weight="fill" />Iniciar</Press>
      </div> : first && today < first ? <Empty title={`Tu plan empieza el ${longDay(first).toLowerCase()}`} text="Mientras tanto, prueba el contador con una sesión libre o mira qué te espera." action="Ver el primer día" onClick={() => useUi.getState().go('horario')} />
        : <Empty title={blocks.length ? 'Terminaste por hoy' : 'Hoy no tienes bloques'} text={blocks.length ? 'Descansa: mañana todo empieza otra vez a tiempo.' : 'Es un buen momento para una sesión libre.'} />}
      {fix && !st.active?.free && <div className="tarjeta" style={{ marginTop: 10 }}><p style={{ fontWeight: 600 }}>Así te acostarías a las {hhmm(fix.was)}</p><p className="suave" style={{ marginTop: 3 }}>{fix.cuts.map((c) => c.whole ? `Quita ${c.title}` : `Acorta ${c.title} ${c.min} min`).join(' y ')} y cierras a las {hhmm(fix.end)}.</p><Press className="btn claro" style={{ marginTop: 12 }} onClick={() => useApp.getState().setDay(today, (s) => ({ ...s, trims: fix.trims }))}>Recortar y dormir bien</Press></div>}
      {cur && <div className="lista" style={{ marginTop: 8 }}>{E.upcoming(real, st, cur.block).map((b) => <button type="button" className="item" key={b.id} onClick={() => sheet({ t: 'bloque', day: today, id: b.id })}><span className="ico"><KindIcon kind={b.kind} /></span><span className="crece corta">{b.title}</span><span className="num suave">{hhmm(b.start)}</span></button>)}</div>}
    </section>

    {week.planned + week.done > 0 && <section className="sec"><Press className="tarjeta" style={{ width: '100%', textAlign: 'left', background: 'var(--salvia)' }} onClick={() => open({ t: 'progreso' })}>
      <div className="fila entre"><span className="t2">Esta semana</span><CaretRight size={18} /></div>
      <p style={{ margin: '8px 0 12px' }}><b className="num" style={{ fontSize: 28, fontWeight: 650 }}>{span(week.done)}</b>{week.planned > 0 && <span className="suave"> de {span(week.planned)}</span>}</p>{week.planned > 0 && <Bar v={week.done / week.planned} />}
    </Press></section>}

    <section className="sec"><Press className="foto" style={{ width: '100%', height: 132, padding: 18, textAlign: 'left', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', borderRadius: 22 }} onClick={() => open({ t: 'trabajo' })}><img src={cover('torre')} alt="" /><b style={{ fontSize: 21, fontWeight: 650, letterSpacing: '-.02em' }}>{job ? 'Tu trabajo' : 'Conseguí trabajo'}</b><span className="suave">{job ? `${job.days.length} días, de ${hhmm(job.start)} a ${hhmm(job.end)}${job.from > today ? `, desde el ${shortDay(job.from)}` : ''}` : 'Tu horario se rehace en un minuto'}</span></Press></section>

    <section className="sec"><div className="fila entre"><h2 className="t2">Tus metas</h2><Press className="chico" style={{ minHeight: 40 }} onClick={() => useUi.getState().go('metas')}>Ver todas</Press></div>
      <div className="riel">{[...goals].sort((a, b) => a.order - b.order).map((g) => { const s = goalSaved(g.id, moves); const p = goalPace(g, s, cal); return <Press key={g.id} className="foto" style={{ width: 226, height: 178, padding: 14, textAlign: 'left', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', borderRadius: 22 }} onClick={() => open({ t: 'meta', id: g.id })}><img src={cover(g.cover)} alt="" /><b style={{ fontWeight: 600, fontSize: 17 }}>{g.name}</b><span className="suave chico" style={{ margin: '2px 0 9px' }}>{moneyShort(s)}{g.target ? ` de ${moneyShort(g.target)}` : ' ahorrados'}</span>{p && <Bar v={p.pct} />}</Press>; })}
        {!goals.length && <div style={{ width: '100%' }}><Empty title="Ponle un destino a tu dinero" text="Crea una meta y verás cuánto guardar cada mes." action="Crear meta" onClick={() => sheet({ t: 'meta' })} /></div>}</div>
    </section>
    {bills.length > 0 && <section className="sec"><div className="fila"><h2 className="t2">Por pagar esta semana</h2></div><div className="lista">{bills.map(({ r, n }) => <button type="button" className="item" key={r.id} onClick={() => { useUi.setState({ money: 'fijos' }); useUi.getState().go('dinero'); }}><span className="crece"><b style={{ fontWeight: 600 }}>{r.name}</b><br /><span className={`chico ${n.days < 0 ? 'alerta' : 'suave'}`}>{n.days < 0 ? `Venció hace ${-n.days} d` : n.days === 0 ? 'Se cobra hoy' : `En ${n.days} ${n.days === 1 ? 'día' : 'días'}`}</span></span><span className="num">{money(r.amount, r.currency)}</span></button>)}</div></section>}
  </div>;
}
