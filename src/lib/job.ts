import type { Block, Job, Kind, PlanFile, Step } from './types';
import { addDays, daysBetween, parseDay } from './time';

/** Horario cuando ya hay trabajo. Se calcula desde la jornada; no se guarda día por día. */
const DAY_START = 420; const BED = 1380; const GAP = 10; const GYM_AT = 1050; const SOFT_DAYS = 14;
export const weekday = (d: string) => (parseDay(d).getDay() + 6) % 7;
export const jobAt = (jobs: Job[] | undefined, day: string) => jobs?.find((j) => j.from <= day && (!j.to || day <= j.to)) ?? null;
export const isSoft = (j: Job, day: string) => j.soft && daysBetween(j.from, day) < SOFT_DAYS;
const inSchool = (j: Job, day: string) => !!j.school && day >= j.school.from && j.school.days.includes(weekday(day));
const works = (j: Job, day: string) => j.days.includes(weekday(day));
const lunchInside = (j: Job) => j.lunchAt !== null && j.lunchMin > 0 && j.lunchAt > j.start && j.lunchAt + j.lunchMin < j.end;

const FIRST = ['Pide acceso a todo y anota quién hace qué.', 'Levanta el proyecto en tu computadora y escribe los pasos: serán tu primer aporte.', 'Entrega algo pequeño y termínalo del todo.', 'Si te trabas 30 minutos, pregunta: di qué intentaste y qué esperabas.', 'Pide opinión: qué hiciste bien y qué cambiarían.', 'Lee 3 cambios de tus compañeros y anota cómo revisan.', 'Propón una mejora chiquita con su prueba.', 'Escribe lo que nadie te explicó: ayudará al siguiente.', 'Pregunta cuál es la prioridad del mes.', 'Cuenta tus logros de estas 2 semanas en 5 líneas con números.'];
const CODE = ['Lee un módulo del trabajo y dibuja cómo se conecta.', 'Practica la herramienta de tu equipo que menos conoces.', 'Revisa un cambio como si fueras el revisor: errores, seguridad y claridad.', 'Escribe primero la prueba y luego pide el código a la IA.', 'Resuelve sin IA algo que hoy le pediste a la IA.', 'Mejora tu portafolio con algo que aprendiste.'];
const TALK = ['Simula la reunión de mañana: avance, plan y bloqueo.', 'Explica en inglés lo que hiciste hoy, 3 minutos sin parar.', 'Escribe 2 mensajes de trabajo y dilos en voz alta.', 'Practica pedir ayuda y pedir más tiempo sin sonar inseguro.', 'Cuenta un problema y cómo lo resolviste.', 'Conversa 30 minutos sobre un tema libre.'];
/** En bloques largos parte el trabajo en dos, con 5 minutos de pausa. */
const withRest = (from: number, to: number, n: number, a: string, b: string): [number, number, string][] => { const m = Math.round((from + to) / 10) * 5; return n < 80 ? [[from, to, a]] : [[from, m, a], [m, m + 5, 'Pausa: agua o baño.'], [m + 5, to, b]]; };
const codeSteps = (n: number): Step[] => [[0, 10, 'Define la meta y cómo vas a comprobarla.'], ...withRest(10, n - 20, n, 'Trabaja en partes pequeñas. Lee cada cambio antes de aceptarlo.', 'Termina la segunda parte.'), [n - 20, n - 5, 'Prueba lo normal, lo vacío y el error.'], [n - 5, n, 'Puntúate con la rúbrica.']].map(([from, to, text]) => ({ from, to, text, sub: [] }) as Step);
const talkSteps = (n: number): Step[] => [[0, 20, 'Escucha un audio y repite frase por frase.'], ...withRest(20, n - 15, n, 'Conversa por voz con la IA: una pregunta a la vez.', 'Sigue la conversación con otro tema.'), [n - 15, n, 'Graba tu mejor respuesta y anota 3 errores.']].map(([from, to, text]) => ({ from, to, text, sub: [] }) as Step);

/** Minutos de inglés que caben antes de entrar a trabajar. */
export function englishFit(j: Job) {
  const end = j.start >= 780 && !lunchInside(j) ? j.start - 70 : j.start - 30;
  const start = Math.max(390, Math.min(DAY_START, end - j.english));
  const len = Math.min(j.english, end - start); return { start, len: len >= 25 ? len : 0, end };
}
interface Lesson { title: string; steps: Step[]; today?: string[] }
const lessonCache = new WeakMap<object, Map<string, Lesson[]>>();
/** Las clases del libro que faltaban, partidas para que quepan en la mañana. No se pierde ninguna unidad. */
export function lessons(plan: PlanFile, j: Job, len: number): Lesson[] {
  let m = lessonCache.get(plan.days); if (!m) { m = new Map(); lessonCache.set(plan.days, m); }
  const key = `${j.from}|${len}`; const hit = m.get(key); if (hit) return hit;
  const out: Lesson[] = [];
  for (const day of Object.keys(plan.days).filter((d) => d >= j.from).sort()) for (const b of plan.days[day]) {
    const title = plan.strs[b.t]; if (b.k !== 'ingles' || !title.startsWith('Inglés 1')) continue;
    const parts: Step[][] = [[]]; let at = 0;
    for (const [f, t, i, sub] of b.p) {
      const text = plan.strs[i]; if (/^pausa/i.test(text)) continue; const d = Math.min(t - f, len);
      if (at + d > len) { parts.push([]); at = 0; }
      parts[parts.length - 1].push({ from: at, to: at + d, text, sub: sub.map((x) => plan.strs[x]) }); at += d;
    }
    const name = title.replace(/^Inglés 1:\s*/, '');
    parts.filter((p) => p.length).forEach((p, i, all) => { const last = p[p.length - 1].to; out.push({ title: `Inglés: ${name}${all.length > 1 ? ` (${i + 1} de ${all.length})` : ''}`, steps: len - last >= 5 ? [...p, { from: last, to: len, text: 'Repite en voz alta lo de hoy y escribe 5 frases tuyas.', sub: [] }] : p, today: b.h.map((x) => plan.strs[x]) }); });
  }
  m.set(key, out); return out;
}
const later = (n: number): Lesson => ({ title: 'Inglés: tus puntos débiles', steps: [[0, 10, 'Lee tus 10 frases corregidas.'], [10, Math.round(n * 0.55), 'Repite la unidad del libro que más fallas.'], [Math.round(n * 0.55), n - 10, 'Escribe y di en voz alta 10 frases de tu trabajo.'], [n - 10, n, 'Corrige y anota errores.']].map(([from, to, text]) => ({ from, to, text, sub: [] }) as Step) });
function lessonFor(plan: PlanFile | null, j: Job, day: string, len: number): Lesson {
  let n = 0; for (let d = j.from; d < day; d = addDays(d, 1)) if (weekday(d) !== 6 && (!works(j, d) || englishFit(j).len)) n++;
  const base = works(j, day) || !englishFit(j).len ? len : englishFit(j).len;
  const l = plan ? lessons(plan, j, base)[n] : undefined; return l ?? later(len);
}

export function jobBlocks(plan: PlanFile | null, j: Job, day: string): Block[] {
  const out: Block[] = []; const wd = weekday(day); const soft = isSoft(j, day);
  const add = (kind: Kind, title: string, start: number, len: number, x: Partial<Block> = {}) => { out.push({ id: `${kind}-${start}`, kind, title, start, end: start + len, steps: [], today: [], notes: [], goal: '', ...x }); return start + len; };
  const focus = (kind: 'c' | 'i', t: number, len: number, prefix = '') => kind === 'c'
    ? add('proyecto', `${prefix}${prefix ? 'código' : 'Código'} con IA`, t, len, { today: [CODE[wd % 6]], steps: codeSteps(len), goal: 'Explicas cada línea que quedó.' })
    : add('ingles', `${prefix}${prefix ? 'inglés' : 'Inglés'} hablado`, t, len, { today: [TALK[wd % 6]], steps: talkSteps(len), goal: 'Hablas sin pasarte al español.' });
  const school = inSchool(j, day); const classes = () => { if (school) add('cita', 'Clases en la universidad', j.school!.start, j.school!.end - j.school!.start, { id: `clases-${j.school!.start}`, fixed: true }); };

  if (!works(j, day)) {
    if (wd === 6) {
      add('ingles', 'Domingo: inglés sin presión', 480, 90, { steps: [{ from: 0, to: 45, text: 'Cuenta tu semana de trabajo en inglés, por voz.', sub: [] }, { from: 45, to: 75, text: 'Repite lo que fallaste esta semana.', sub: [] }, { from: 75, to: 90, text: 'Graba 2 minutos y compáralos con el domingo anterior.', sub: [] }] });
      add('domingo', 'Domingo: ordenar la semana', 585, 60, { steps: [{ from: 0, to: 20, text: 'Escribe 3 logros del trabajo, con números si puedes.', sub: [] }, { from: 20, to: 40, text: 'Reparte tu dinero: gastos, metas y lo que queda libre.', sub: [] }, { from: 40, to: 60, text: 'Mira los bloques de la próxima semana.', sub: [] }], notes: ['El resto del día es libre.'] });
      classes(); return out.sort((a, b) => a.start - b.start);
    }
    const len = englishFit(j).len || 90; const l = lessonFor(plan, j, day, len);
    let t = add('ingles', l.title, 480, len, { steps: l.steps, today: l.today ?? [] }) + GAP;
    if (!soft) { t = focus('i', t, 90) + GAP; focus('c', t, 90); }
    if (j.gym) add('gym', 'Gym', GYM_AT, 75);
    classes(); return clip(out);
  }

  const fit = englishFit(j);
  if (fit.start - 30 >= 360) add('rutina', 'Arranque: levantarse y desayunar', fit.start - 30, 30);
  let t = fit.start;
  if (fit.len) { const l = lessonFor(plan, j, day, fit.len); t = add('ingles', l.title, t, fit.len, { steps: l.steps, today: l.today ?? [] }) + GAP; }
  if (!soft) for (const k of ['i', 'c'] as const) { const n = Math.min(90, fit.end - t); if (n >= 50) t = focus(k, t, n) + GAP; }
  let ate = lunchInside(j);
  if (!ate && j.start >= 780) { add('rutina', 'Almuerzo', j.start - 60, 45); ate = true; }

  let count = 0; for (let d = j.from; d < day && count < FIRST.length; d = addDays(d, 1)) if (works(j, d)) count++;
  const open: Step = { from: 0, to: 15, text: 'Revisa mensajes y escribe las 3 cosas de hoy.', sub: [] };
  const close = (n: number): Step => ({ from: n - 15, to: n, text: 'Anota qué aprendiste, qué entregaste y qué preguntarás mañana.', sub: [] });
  const job = (a: number, b: number, steps: Step[]) => add('trabajo', 'Trabajo', a, b - a, { fixed: true, steps, today: a === j.start && count < FIRST.length ? [FIRST[count]] : [] });
  if (lunchInside(j)) { job(j.start, j.lunchAt!, [open]); add('rutina', 'Almuerzo', j.lunchAt!, j.lunchMin, { fixed: true }); job(j.lunchAt! + j.lunchMin, j.end, [close(j.end - j.lunchAt! - j.lunchMin)]); }
  else job(j.start, j.end, j.end - j.start > 45 ? [open, close(j.end - j.start)] : []);

  t = j.end + 15; const limit = school ? j.school!.start - 30 : BED - 30;
  const room = (n: number) => t + n <= limit;
  if (!ate && j.end <= 960 && room(45)) t = add('rutina', 'Almuerzo', t, 45) + GAP;
  if (!soft) for (const k of ['i', 'c'] as const) { const n = Math.min(90, Math.min(limit, j.gym ? GYM_AT - GAP : limit) - t); if (t < GYM_AT - 60 && n >= 50) t = focus(k, t, n) + GAP; }
  if (j.gym && room(60)) { if (t < GYM_AT && GYM_AT + 75 <= limit) t = GYM_AT; t = add('gym', 'Gym', t, Math.min(75, limit - t)) + GAP; }
  if (room(30)) t = add('rutina', 'Cena', Math.max(t, Math.min(1140, limit - 40)), Math.min(40, limit - t)) + GAP;
  const pick = j.evening === 'ingles' ? 'i' : j.evening === 'codigo' ? 'c' : wd % 2 === 0 ? 'c' : 'i';
  const night = Math.min(90, limit - t); if (!soft && j.evening !== 'nada' && night >= 40) t = focus(pick, t, night, 'Noche: ') + GAP;
  classes();
  add('rutina', 'Cierre del día y dormir', school ? Math.max(j.school!.end + 10, BED - 20) : BED - 20, 20);
  return clip(out);
}
/** Nada se pisa: si dos bloques chocan, manda el fijo. */
function clip(l: Block[]) {
  const s = l.sort((a, b) => a.start - b.start); const hard = s.filter((b) => b.fixed);
  return s.filter((b) => b.fixed || !hard.some((h) => b.start < h.end && h.start < b.end));
}
export function jobWarnings(j: Job): string[] {
  const out: string[] = []; const f = (m: number) => `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, '0')}`;
  if (!j.days.length) out.push('Marca al menos un día de trabajo.');
  if (j.end - j.start < 60) out.push('La salida debe ser después de la entrada.');
  else if (j.english > 0 && englishFit(j).len < j.english) out.push(englishFit(j).len ? `Antes de entrar solo caben ${englishFit(j).len} min de inglés.` : 'Entras muy temprano: el inglés de la mañana no cabe.');
  if (j.school) { if (j.school.end <= j.school.start) out.push('Revisa las horas de clase.'); if (j.school.days.some((d) => j.days.includes(d)) && j.school.start < j.end + 30) out.push(`Sales a las ${f(j.end)} y tu clase empieza a las ${f(j.school.start)}: no llegas. Pide salir antes o mueve cursos.`); }
  return out;
}
export const jobBroken = (j: Job) => !j.days.length || j.end - j.start < 60 || (!!j.school && j.school.end <= j.school.start);
/** Una semana normal, cuando ya pasó la adaptación. */
export function jobWeek(plan: PlanFile | null, j: Job) {
  let from = j.from; while (weekday(from) !== 0 || isSoft(j, from) || (j.school && from < j.school.from)) from = addDays(from, 1);
  const t: Partial<Record<Kind, number>> = {}; let sample: Block[] = [];
  for (let i = 0; i < 7; i++) { const l = jobBlocks(plan, j, addDays(from, i)); if (!sample.length && works(j, addDays(from, i))) sample = l; for (const b of l) t[b.kind] = (t[b.kind] ?? 0) + b.end - b.start; }
  return { totals: t, sample };
}
export const newJob = (id: string, from: string): Job => ({ id, from, to: null, type: 'completo', days: [0, 1, 2, 3, 4], start: 540, end: 1080, lunchAt: 780, lunchMin: 60, english: 90, evening: 'mixto', gym: true, soft: true, school: null });
