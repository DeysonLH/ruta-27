import { CaretLeft, Check, Copy, WarningCircle } from '@phosphor-icons/react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { cover } from '../lib/covers';
import { darkTop, reschedule, success } from '../lib/device';
import { englishFit, jobAt, jobBroken, jobWarnings, jobWeek, newJob } from '../lib/job';
import { uid, useApp, useSettings } from '../lib/store';
import type { Job } from '../lib/types';
import { addDays, cap, hhmm, longDay, monday, pad, planDay, shortDay, span, WEEK } from '../lib/time';
import { KindIcon, motion, Press, Segment } from '../ui/kit';
import { back, toast, useScroll } from '../ui/state';

const Field = ({ label, children }: { label: string; children: ReactNode }) => <label className="campo"><span>{label}</span>{children}</label>;
const Group = ({ label, children }: { label: string; children: ReactNode }) => <div className="campo"><span>{label}</span>{children}</div>;
const time = (m: number) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
const mins = (s: string) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
const Days = ({ v, on }: { v: number[]; on: (d: number[]) => void }) => <div className="fila" style={{ gap: 6 }}>{WEEK.map((w, i) => <Press key={w} className="ficha" pressed={v.includes(i)} label={w} style={{ flex: 1, padding: 0, justifyContent: 'center', minHeight: 44 }} onClick={() => on(v.includes(i) ? v.filter((x) => x !== i) : [...v, i].sort())}>{cap(w).charAt(0)}</Press>)}</div>;
const Check2 = ({ label, hint, on, set }: { label: string; hint: string; on: boolean; set: (v: boolean) => void }) => <label className="item"><span className="crece"><b style={{ fontWeight: 550 }}>{label}</b><br /><span className="suave chico">{hint}</span></span><input type="checkbox" role="switch" checked={on} onChange={(e) => set(e.target.checked)} style={{ width: 24, height: 24, accentColor: 'var(--bosque)' }} /></label>;
const list = (d: number[]) => d.map((i) => WEEK[i]).join(', ');
const PRESET = { completo: { start: 540, end: 1080, lunchAt: 780, lunchMin: 60 }, medio: { start: 540, end: 780, lunchAt: null, lunchMin: 0 }, otro: {} } as const;

export const forClaude = (j: Job) => [`Conseguí trabajo. Cambia mi Google Calendar desde el ${j.from} como en Cumbre:`, `Trabajo: ${list(j.days)}, de ${hhmm(j.start)} a ${hhmm(j.end)}${j.lunchAt !== null ? `, almuerzo a las ${hhmm(j.lunchAt)} por ${j.lunchMin} min` : ''}.`, `Inglés en la mañana: ${englishFit(j).len} min. Noche: ${{ mixto: 'mitad código y mitad inglés', ingles: 'inglés', codigo: 'código con IA', nada: 'libre' }[j.evening]}. Gym: ${j.gym ? 'sí' : 'no'}.`, j.soft ? 'Las primeras 2 semanas, noches libres.' : '', j.school ? `Clases desde el ${j.school.from}: ${list(j.school.days)}, de ${hhmm(j.school.start)} a ${hhmm(j.school.end)}.` : ''].filter(Boolean).join('\n');

export function Trabajo() {
  const set = useSettings(); const plan = useApp((s) => s.plan); const save = useApp((s) => s.settings); const ref = useScroll('trabajo'); const today = planDay(Date.now());
  const current = jobAt(set.jobs, today) ?? set.jobs.find((x) => x.from > today && !x.to) ?? null;
  const [j, setJ] = useState<Job>(() => current ?? newJob(uid(), addDays(monday(today), 7))); const [quit, setQuit] = useState(false); const [done, setDone] = useState(false);
  const up = (p: Partial<Job>) => setJ((x) => ({ ...x, ...p })); const warn = jobWarnings(j); const broken = jobBroken(j);
  const week = useMemo(() => (broken ? null : jobWeek(plan, j)), [plan, j, broken]);
  useEffect(() => { darkTop(true); return () => darkTop(false); }, []);
  const copy = async () => { try { await navigator.clipboard.writeText(forClaude(j)); toast('Copiado. Pégaselo a Claude.'); } catch { toast('No se pudo copiar'); } };
  const confirm = () => {
    const rest = set.jobs.filter((x) => x.id !== j.id).map((x) => (!x.to || x.to >= j.from ? { ...x, to: addDays(j.from, -1) } : x)).filter((x) => !x.to || x.to >= x.from);
    save({ jobs: [...rest, j] }); success(); void reschedule(); ref.current?.scrollTo({ top: 0 }); if (current) { back(); toast('Horario actualizado'); } else setDone(true);
  };
  const leave = () => { save({ jobs: set.jobs.map((x) => (x.id === j.id ? { ...x, to: addDays(today, -1) } : x)).filter((x) => !x.to || x.to >= x.from) }); back(); toast('Volviste al plan de búsqueda', () => save({ jobs: set.jobs })); };

  if (done) return <div className="foco" style={{ zIndex: 1 }}><motion.img src={cover('dolomitas')} alt="" initial={{ scale: 1.15 }} animate={{ scale: 1.02 }} transition={{ duration: 3, ease: 'easeOut' }} /><div className="sombra" /><div className="dentro"><div style={{ flex: 1 }} />
    <motion.div initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4 }}><p className="nota" style={{ color: 'var(--sol)', fontSize: 34 }}>¡Lo lograste!</p><h1 className="t1" style={{ fontSize: 36, marginTop: 8 }}>Tu horario cambia el {longDay(j.from).toLowerCase()}</h1><p className="suave" style={{ margin: '12px 0 22px' }}>Hasta ese día sigue tu plan de siempre. Tu historial y tus metas quedan igual.{j.soft && ' Las primeras 2 semanas tienes las noches libres.'}</p>
      <Press className="btn vidrio" onClick={copy}><Copy size={19} />Copiar para cambiar Google Calendar</Press><Press className="btn" style={{ background: 'none' }} onClick={back}>Ver mi horario</Press></motion.div></div></div>;

  return <div className="pantalla" ref={ref} style={{ padding: '0 0 40px' }}>
    <div className="foto" style={{ height: 236, borderRadius: '0 0 30px 30px', padding: 'calc(var(--top) + 16px) 20px 22px', display: 'flex', flexDirection: 'column' }}><img src={cover('torre')} alt="" /><Press className="redondo" style={{ color: 'var(--tinta)' }} label="Volver" onClick={back}><CaretLeft size={21} /></Press><h1 className="t1" style={{ marginTop: 'auto' }}>{current ? 'Tu trabajo' : 'Conseguí trabajo'}</h1><p className="suave" style={{ marginTop: 5 }}>{current ? 'Cambia lo que haga falta y el horario se acomoda.' : 'Dime cómo es y rehago tu horario. Nada cambia hasta que confirmes.'}</p></div>
    <div style={{ padding: '0 20px' }}>
      <Group label="Cómo es"><Segment value={j.type} onChange={(type) => up({ type, ...PRESET[type] })} options={[['completo', 'Completo'], ['medio', 'Medio tiempo'], ['otro', 'Otro']]} /></Group>
      <Field label="Qué día empiezas"><input type="date" value={j.from} onChange={(e) => e.target.value && up({ from: e.target.value })} /></Field>
      <Group label="Qué días trabajas"><Days v={j.days} on={(days) => up({ days })} /></Group>
      <div className="fila"><div className="crece"><Field label="Entras"><input type="time" value={time(j.start)} onChange={(e) => e.target.value && up({ start: mins(e.target.value), type: 'otro' })} /></Field></div><div className="crece"><Field label="Sales"><input type="time" value={time(j.end)} onChange={(e) => { if (e.target.value) { const m = mins(e.target.value); up({ end: m === 0 ? 1440 : m, type: 'otro' }); } }} /></Field></div></div>
      <Group label="Almuerzo dentro de la jornada"><Segment value={String(j.lunchAt === null ? 0 : j.lunchMin)} onChange={(v) => up(v === '0' ? { lunchAt: null, lunchMin: 0 } : { lunchMin: Number(v), lunchAt: j.lunchAt ?? 780 })} options={[['0', 'No'], ['30', '30 min'], ['45', '45 min'], ['60', '1 h']]} /></Group>
      {j.lunchAt !== null && <Field label="A qué hora almuerzas"><input type="time" value={time(j.lunchAt)} onChange={(e) => e.target.value && up({ lunchAt: mins(e.target.value) })} /></Field>}

      <section className="sec"><h2 className="t2">Qué quieres mantener</h2>
        <Group label="Inglés antes de entrar"><Segment value={String(j.english)} onChange={(v) => up({ english: Number(v) })} options={[['0', 'Nada'], ['30', '30'], ['60', '60'], ['90', '90'], ['120', '120 min']]} /></Group>
        <Group label="En la noche"><div className="fichas">{([['mixto', 'Código e inglés'], ['ingles', 'Más inglés'], ['codigo', 'Más código'], ['nada', 'Descansar']] as const).map(([k, l]) => <Press key={k} className="ficha" pressed={j.evening === k} onClick={() => up({ evening: k })}>{l}</Press>)}</div></Group>
        <div className="lista" style={{ marginTop: 8 }}><Check2 label="Gym" hint="1 h 15 min al salir" on={j.gym} set={(gym) => up({ gym })} /><Check2 label="Empezar suave" hint="2 semanas sin tareas de noche, para adaptarte" on={j.soft} set={(soft) => up({ soft })} />
          <Check2 label="Tengo clases" hint="Para cuando empiece la universidad" on={!!j.school} set={(v) => up({ school: v ? { from: '2027-03-29' > j.from ? '2027-03-29' : j.from, days: [0, 1, 2, 3], start: 1080, end: 1380 } : null })} /></div>
        {j.school && <div className="tarjeta"><Field label="Desde"><input type="date" value={j.school.from} onChange={(e) => e.target.value && up({ school: { ...j.school!, from: e.target.value } })} /></Field><Group label="Días de clase"><Days v={j.school.days} on={(days) => up({ school: { ...j.school!, days } })} /></Group><div className="fila"><div className="crece"><Field label="Empieza"><input type="time" value={time(j.school.start)} onChange={(e) => e.target.value && up({ school: { ...j.school!, start: mins(e.target.value) } })} /></Field></div><div className="crece"><Field label="Termina"><input type="time" value={time(j.school.end)} onChange={(e) => e.target.value && up({ school: { ...j.school!, end: mins(e.target.value) } })} /></Field></div></div></div>}
      </section>

      <div aria-live="polite">{warn.map((w) => <p key={w} className="tarjeta fila" style={{ marginTop: 12, alignItems: 'flex-start', color: 'var(--alerta)' }}><WarningCircle size={21} style={{ flex: 'none' }} /><span>{w}</span></p>)}</div>
      {week && <section className="sec"><h2 className="t2">Así queda un día normal</h2>
        <p className="suave" style={{ margin: '5px 0 12px' }}>Por semana: {[['ingles', 'inglés'], ['proyecto', 'código con IA'], ['gym', 'gym']].filter(([k]) => week.totals[k as 'gym']).map(([k, l]) => `${span(week.totals[k as 'gym']!)} de ${l}`).join(', ') || 'solo trabajo'}.</p>
        <div className="tarjeta lista" style={{ padding: '2px 16px' }}>{week.sample.map((b) => <motion.div layout="position" key={b.id} className="fila" style={{ padding: '11px 0' }}><span className="num suave" style={{ width: 44 }}>{hhmm(b.start)}</span><KindIcon kind={b.kind} size={18} /><span className="crece corta">{b.title}</span><span className="suave chico">{span(b.end - b.start)}</span></motion.div>)}</div></section>}
      <Press className="btn" style={{ marginTop: 20, opacity: broken ? 0.45 : 1 }} disabled={broken} onClick={confirm}><Check size={19} weight="bold" />{current ? 'Guardar cambios' : `Cambiar mi horario desde el ${shortDay(j.from)}`}</Press>
      {current && <><Press className="btn papel" style={{ marginTop: 10 }} onClick={copy}><Copy size={19} />Copiar para cambiar Google Calendar</Press><Press className="btn rojo" style={{ marginTop: 6 }} onClick={() => (quit ? leave() : setQuit(true))}>{quit ? 'Toca otra vez para volver a buscar trabajo' : 'Ya no trabajo ahí'}</Press></>}
    </div></div>;
}
