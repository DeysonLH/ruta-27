import { CaretLeft, CaretRight, Check, Flag, Plus } from '@phosphor-icons/react';
import { useMemo, useState } from 'react';
import * as E from '../lib/engine';
import { dayOf, useApp, useRows } from '../lib/store';
import { addDays, cap, hhmm, longDay, minuteOf, monday, monthTitle, parseDay, planDay, span, WEEK } from '../lib/time';
import { Empty, KindIcon, motion, Press, spring } from '../ui/kit';
import { sheet, useNow, useScroll } from '../ui/state';

export function Horario() {
  const now = useNow(15_000); const today = planDay(now); const plan = useApp((s) => s.plan); const db = useApp((s) => s.db); const customs = useRows('custom');
  const first = plan ? Object.keys(plan.days)[0] : null;
  const [day, setDay] = useState(() => (first && today < first ? first : today)); const [dir, setDir] = useState(0); const ref = useScroll('horario');
  const pick = (d: string) => { setDir(Math.sign(d.localeCompare(day))); setDay(d); ref.current?.scrollTo({ top: 0, behavior: 'smooth' }); };
  const m = monday(day); const st = dayOf(db, day);
  const real = useMemo(() => E.realBlocks(E.planBlocks(plan, day, customs), st), [plan, day, customs, st]);
  const min = minuteOf(now, day); const cur = day === today ? E.currentBlock(real, st, min) : null; const goal = plan?.milestones[day];
  const work = real.filter((b) => b.kind !== 'rutina').reduce((n, b) => n + b.end - b.start, 0);
  return <div className="pantalla" ref={ref}>
    <header className="fila entre"><div><h1 className="t1">Horario</h1><p className="suave" style={{ marginTop: 3 }}>{monthTitle(day)}</p></div>
      <div className="fila" style={{ gap: 8 }}>{day !== today && <Press className="ficha" onClick={() => pick(today)}>Hoy</Press>}<Press className="redondo" label="Agregar una cita" onClick={() => sheet({ t: 'cita', date: day })}><Plus size={22} /></Press></div></header>
    <div className="fila" style={{ marginTop: 16, gap: 0 }}><Press label="Semana anterior" onClick={() => pick(addDays(day, -7))} style={{ width: 28, height: 56 }}><CaretLeft size={18} /></Press>
      <motion.div className="fila crece" style={{ gap: 0, touchAction: 'pan-y' }} role="tablist" drag="x" dragSnapToOrigin dragElastic={0.25} dragConstraints={{ left: 0, right: 0 }} onDragEnd={(_, i) => { if (Math.abs(i.offset.x) > 60) pick(addDays(day, i.offset.x < 0 ? 7 : -7)); }}>
        {WEEK.map((w, i) => { const d = addDays(m, i); return <button type="button" role="tab" key={w} className="dia" aria-selected={d === day} aria-label={longDay(d)} onClick={() => pick(d)}>{d === day && <motion.i layoutId="dia" transition={spring} />}<span>{cap(w)}<b className="num">{parseDay(d).getDate()}</b></span>{d === today && <em />}</button>; })}
      </motion.div><Press label="Semana siguiente" onClick={() => pick(addDays(day, 7))} style={{ width: 28, height: 56 }}><CaretRight size={18} /></Press></div>
    <motion.div key={day} initial={{ x: dir * 36, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ duration: 0.18, ease: 'easeOut' }}>
      <div className="fila entre" style={{ margin: '20px 0 14px' }}><h2 className="t2">{longDay(day)}</h2>{work > 0 && <span className="suave chico">{span(work)} planeadas</span>}</div>
      {st.offset > 0 && <p className="nota" style={{ marginBottom: 12 }}>Día corrido {span(st.offset)}</p>}
      {goal && <div className="tarjeta oscura" style={{ marginBottom: 14 }}><p className="fila" style={{ fontWeight: 600, gap: 8 }}><Flag size={19} weight="fill" />{cap(goal[0].replace(/^[A-Z]+: /, ''))}</p><p className="suave" style={{ marginTop: 8, whiteSpace: 'pre-line' }}>{goal[1]}</p></div>}
      {!real.length && <Empty title="Sin bloques este día" text="Agrega una entrevista, una clase o lo que tengas." action="Agregar una cita" onClick={() => sheet({ t: 'cita', date: day })} />}
      {real.map((b) => { const log = st.logs.find((l) => l.blockId === b.id); const off = st.skipped.includes(b.id); const live = cur?.now && cur.block.id === b.id;
        return <div className="tramo" key={b.id}><time className="num">{hhmm(b.start)}</time>
          <Press className={`bloque ${live ? 'vivo' : log || off ? 'hecho' : ''}`} onClick={() => sheet({ t: 'bloque', day, id: b.id })}>
            <div className="fila"><span className="ico" style={{ width: 38, height: 38, background: live ? 'var(--salvia-2)' : 'var(--piedra)' }}>{log ? <Check size={19} weight="bold" /> : <KindIcon kind={b.kind} size={19} />}</span>
              <span className="crece"><span style={{ fontWeight: 600, display: 'block', lineHeight: 1.3 }}>{b.title}</span><span className="suave chico">{log ? `${span(log.minutes)} hechos${log.achieved === false ? ', falta reforzar' : ''}` : off ? 'Lo saltaste' : span(b.end - b.start)}</span></span></div>
            {live && <p style={{ marginTop: 10 }}>{E.stepNow(b, day, now).step?.text ?? b.today[0]}</p>}
          </Press></div>; })}
    </motion.div>
  </div>;
}
