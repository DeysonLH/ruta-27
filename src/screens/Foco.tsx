import { CaretDown, Check, Pause, Play, Stop } from '@phosphor-icons/react';
import { useEffect, useMemo } from 'react';
import * as E from '../lib/engine';
import { focusPhoto } from '../lib/covers';
import { awake, darkTop, success, thump } from '../lib/device';
import { dayOf, useApp, usePlan, useRows } from '../lib/store';
import { clock, hhmm, minuteOf, planDay } from '../lib/time';
import { motion, Press } from '../ui/kit';
import { back, sheet, toast, useNow } from '../ui/state';
import { begin, end } from './actions';

export function Foco() {
  const now = useNow(250); const day = planDay(now); const db = useApp((s) => s.db); const plan = usePlan(); const setDay = useApp((s) => s.setDay); const customs = useRows('custom');
  const st = dayOf(db, day); const a = st.active;
  const real = useMemo(() => E.realBlocks(E.planBlocks(plan, day, customs), st), [plan, day, customs, st]);
  const block = a ? real.find((b) => b.id === a.blockId) : undefined; const over = !!a && now >= a.endsAt; const rest = a ? E.runningPause(a, now) : null; const resting = !!rest;
  useEffect(() => { awake(true); darkTop(true); return () => { awake(false); darkTop(false); }; }, []);
  useEffect(() => { if (over) success(); }, [over]);
  useEffect(() => { if (a && !resting && a.pauses.length) thump(); }, [resting]); // eslint-disable-line
  if (!a) return null;
  const step = block ? E.stepNow(block, day, now) : null; const left = Math.max(0, a.endsAt - now); const wait = E.pauseWait(a, now); const minLeft = minuteOf(now, day);
  const next = block ? E.upcoming(real, st, block) : real.filter((b) => b.start > minLeft && !E.isClosed(st, b.id)).slice(0, 3);
  return <motion.div className="foco" role="dialog" aria-label={a.title} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 300, damping: 36 }}>
    <motion.img src={focusPhoto(a.kind)} alt="" initial={{ scale: 1.12 }} animate={{ scale: resting ? 1.1 : 1 }} transition={{ duration: 2.4, ease: 'easeOut' }} /><div className="sombra" />
    <div className="dentro">
      <div className="fila entre"><Press className="redondo" style={{ background: 'rgba(14,22,18,.6)' }} label="Minimizar" onClick={back}><CaretDown size={22} /></Press>{block && <span className="suave num">{hhmm(block.start)} a {hhmm(block.end)}</span>}</div>
      <h1 style={{ fontSize: 24, fontWeight: 600, letterSpacing: '-.025em', lineHeight: 1.2, marginTop: 26 }}>{a.title}</h1>
      {resting ? <motion.div key="p" initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} style={{ display: 'grid', placeItems: 'center', padding: '34px 0 10px' }}>
        <motion.div animate={{ scale: [1, 1.22, 1] }} transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }} style={{ width: 188, height: 188, borderRadius: '50%', background: 'rgba(216,225,207,.24)', display: 'grid', placeItems: 'center' }}><span className="num" style={{ fontSize: 56, fontWeight: 600 }}>{clock(rest!.to - now)}</span></motion.div>
        <p style={{ marginTop: 40, fontSize: 18, textAlign: 'center' }}>Respira y mira lejos de la pantalla.</p><p className="suave" style={{ marginTop: 6, textAlign: 'center' }}>Tu horario no se mueve: terminas a las {hhmm(minuteOf(a.endsAt, day))}</p>
      </motion.div> : <motion.div key="t" initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ marginTop: 14 }}>
        <p className="num reloj" role="timer">{clock(left)}</p><p className="suave" style={{ margin: '10px 0 16px' }}>{over ? 'Se acabó el tiempo' : `Terminas a las ${hhmm(minuteOf(a.endsAt, day))}`}</p><div className="barra"><div style={{ transform: `scaleX(${1 - left / (a.endsAt - a.startedAt)})` }} /></div>
      </motion.div>}
      <div style={{ flex: 1, minHeight: 22 }} />
      {!over && !resting && (step?.step || block?.today.length) ? <motion.section key={step?.index} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} className="vidrio-t" style={{ marginBottom: 12 }}>
        {step?.step && <><p className="suave chico fila entre"><span>Haz esto ahora</span><span className="num">hasta las {hhmm(block!.start + step.step.to)}</span></p><p style={{ fontSize: 18, fontWeight: 600, lineHeight: 1.35, marginTop: 5 }}>{step.step.text}</p>{step.step.sub.length > 0 && <ul style={{ margin: '8px 0 0', paddingLeft: 18 }} className="suave">{step.step.sub.map((s) => <li key={s}>{s}</li>)}</ul>}</>}
        {block?.today.map((t) => <p key={t} style={{ marginTop: step?.step ? 10 : 0 }}>{t}</p>)}
      </motion.section> : null}
      {next.length > 0 && !resting && <section className="vidrio-t" style={{ marginBottom: 14 }}><p className="suave chico">{over ? 'Ahora sigue' : 'Lo que viene'}</p>{next.map((b) => <div className="fila entre" key={b.id} style={{ paddingTop: 9 }}><span className="crece corta">{b.title}</span><span className="num suave">{hhmm(b.start)}</span></div>)}</section>}
      {over ? <><p style={{ fontWeight: 600, marginBottom: 10 }}>{block?.goal ? `¿Lo lograste? ${block.goal}` : '¿Lograste lo que querías?'}</p><div className="fila"><Press className="btn vidrio" onClick={() => finish(true)}><Check size={19} weight="bold" />Sí</Press><Press className="btn borde" onClick={() => finish(false)}>Todavía no</Press></div></>
        : resting ? <Press className="btn vidrio" onClick={() => setDay(day, (s) => E.resume(s, Date.now()))}><Play size={18} weight="fill" />Volver ya</Press>
          : <><div className="fila entre" style={{ marginBottom: 12 }}><span className="suave chico fila" style={{ gap: 6, whiteSpace: 'nowrap' }}><Pause size={16} weight="fill" style={{ flex: 'none' }} />{left <= 120_000 ? 'Ya casi terminas' : wait > 0 ? `En ${wait} min` : 'Pausa'}</span><div className="fila" style={{ gap: 6 }}>{E.PAUSES.map((p) => <Press key={p} className="ficha" style={{ padding: '0 13px' }} disabled={wait > 0 || left <= p * 60_000} onClick={() => setDay(day, (s) => E.pause(s, p, Date.now()))}>{p} min</Press>)}</div></div>
            <Press className="btn vidrio" onClick={() => sheet({ t: 'fin' })}><Stop size={18} weight="fill" />Terminar bloque</Press></>}
    </div>
  </motion.div>;
  function finish(ok: boolean) { end(ok); const n = next[0]; if (n && a!.kind !== 'proyecto' && !n.fixed && n.start - minuteOf(Date.now(), day) <= 0) setTimeout(() => toast(`Toca ${n.title.split(':')[0]}`, () => begin(n.id), 'Iniciar'), 400); }
}
