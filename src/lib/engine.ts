import type { Active, Block, Custom, DayState, Log, PlanFile, Row, Step } from './types';
import { jobAt, jobBlocks } from './job';
import { hhmm, longDay, minuteOf, timeAt } from './time';

/** Reglas del horario. Todo se calcula con horas guardadas, nunca con un contador:
 *  si Android cierra la app, al volver el tiempo sigue siendo el correcto. */
export const PAUSE_EVERY = 45;
export const PAUSES = [2, 3, 5];
export const ASK_LATE = 60;
const GRACE = 3; // menos de 3 minutos no es atraso
export const emptyDay = (): DayState => ({ offset: 0, trims: {}, active: null, logs: [], skipped: [] });

export function planBlocks(plan: PlanFile | null, day: string, customs: Row<Custom>[] = []): Block[] {
  const s = (i: number) => plan!.strs[i];
  const job = jobAt(plan?.jobs, day);
  const base: Block[] = job ? jobBlocks(plan, job, day) : (plan?.days[day] ?? []).map((b) => ({
    id: `${b.k}-${b.s}`, start: b.s, end: b.e, title: s(b.t), kind: b.k,
    steps: b.p.map(([from, to, t, sub]) => ({ from, to, text: s(t), sub: sub.map(s) })),
    today: b.h.map(s), notes: b.n.map(s), goal: b.g >= 0 ? s(b.g) : '', prompt: b.m === undefined ? undefined : s(b.m),
  }));
  const own: Block[] = customs.filter((c) => c.date === day).map((c) => ({
    id: `cita-${c.id}`, start: c.start, end: c.end, title: c.title, kind: 'cita', steps: [], today: c.note ? [c.note] : [], notes: [], goal: '', fixed: true,
  }));
  return [...base, ...own].sort((a, b) => a.start - b.start || a.end - b.end);
}

/** La jornada es un muro: un atraso de la mañana no empuja lo que viene después de trabajar. */
const shiftOf = (blocks: Block[], st: DayState, b: Block) =>
  blocks.some((x) => x.fixed && x.kind === 'trabajo' && x.start <= b.start && x.start >= (st.since ?? 0)) ? 0 : st.offset;

/** Horario real de hoy: lo planeado, más lo que se corrió, menos lo recortado. Las citas no se mueven. */
export function realBlocks(blocks: Block[], st: DayState): Block[] {
  let cut = 0;
  const from = st.active ? blocks.findIndex((b) => b.id === st.active!.blockId) : -1;
  return blocks.flatMap((b, i) => {
    if (b.fixed) return [b];
    const done = st.logs.find((l) => l.blockId === b.id);
    if ((done && i !== from) || b.start < (st.since ?? 0)) return [b];
    const trim = Math.min(st.trims[b.id] ?? 0, b.end - b.start);
    const move = shiftOf(blocks, st, b); const start = b.start + move - cut; cut += trim;
    const end = b.end + move - cut;
    return end - start <= 0 ? [] : [{ ...b, start, end }];
  }).sort((a, b) => a.start - b.start);
}

export const isClosed = (st: DayState, id: string) => st.skipped.includes(id) || st.logs.some((l) => l.blockId === id);

/** Bloque que toca ahora, o el próximo si estamos entre dos. */
export function currentBlock(real: Block[], st: DayState, min: number): { block: Block; now: boolean } | null {
  if (st.active && !st.active.free) { const b = real.find((x) => x.id === st.active!.blockId); if (b) return { block: b, now: true }; }
  const open = real.filter((b) => !isClosed(st, b.id));
  const now = open.filter((b) => b.start <= min && min < b.end);
  const pick = now.find((b) => b.fixed) ?? now[now.length - 1];
  if (pick) return { block: pick, now: true };
  const next = open.find((b) => b.start > min);
  return next ? { block: next, now: false } : null;
}
export const upcoming = (real: Block[], st: DayState, after: Block, n = 3) =>
  real.filter((b) => b.id !== after.id && !isClosed(st, b.id) && b.start >= after.start).slice(0, n);

export const lateness = (blocks: Block[], b: Block, st: DayState, min: number) => Math.max(0, Math.round(min - (b.start + (b.fixed ? 0 : shiftOf(blocks, st, b)))));

/** Empieza un bloque. mode 'shift' corre todo el día; 'clock' respeta la hora de fin y no mueve nada. */
export function startBlock(day: string, blocks: Block[], st: DayState, id: string, now: number, mode: 'shift' | 'clock'): DayState {
  const b = blocks.find((x) => x.id === id);
  if (!b || st.active) return st;
  const min = minuteOf(now, day);
  let next = st;
  if (!b.fixed && mode === 'shift') {
    // Empezar a tiempo también recupera atrasos anteriores.
    next = { ...st, offset: min - b.start < GRACE ? 0 : Math.floor(min - b.start), since: b.start };
  }
  const real = realBlocks(blocks, next).find((x) => x.id === id);
  if (!real) return st;
  const endsAt = timeAt(day, real.end);
  if (endsAt <= now) return st;
  const active: Active = { blockId: id, startedAt: now, endsAt, title: b.title, kind: b.kind, pauses: [] };
  return { ...next, active, skipped: next.skipped.filter((x) => x !== id) };
}
export const startFree = (st: DayState, minutes: number, title: string, now: number): DayState =>
  st.active ? st : { ...st, active: { blockId: `libre-${now}`, startedAt: now, endsAt: now + minutes * 60_000, title, kind: 'libre', pauses: [], free: true } };

export const pausedMs = (a: Active, now: number) => a.pauses.reduce((n, p) => n + Math.max(0, Math.min(p.to, now) - p.from), 0);
export const runningPause = (a: Active, now: number) => a.pauses.find((p) => p.from <= now && now < p.to) ?? null;
/** Minutos que faltan para poder pausar otra vez (0 = ya puedes). `rested`: fin de la última pausa del horario. */
export function pauseWait(a: Active, now: number, rested = 0) {
  const last = Math.max(rested, a.pauses.length ? a.pauses[a.pauses.length - 1].to : a.startedAt);
  return Math.max(0, Math.ceil(PAUSE_EVERY - (now - last) / 60_000));
}
export function pause(st: DayState, minutes: number, now: number): DayState {
  const a = st.active;
  if (!a || !PAUSES.includes(minutes) || runningPause(a, now) || pauseWait(a, now) > 0 || a.endsAt - now <= minutes * 60_000) return st;
  return { ...st, active: { ...a, pauses: [...a.pauses, { from: now, to: now + minutes * 60_000 }] } };
}
export function resume(st: DayState, now: number): DayState {
  const a = st.active;
  return a ? { ...st, active: { ...a, pauses: a.pauses.map((p) => (p.from <= now && now < p.to ? { ...p, to: now } : p)) } } : st;
}
export function finish(st: DayState, now: number, achieved: boolean | null): DayState {
  const a = st.active;
  if (!a) return st;
  const end = Math.min(now, a.endsAt);
  const log: Log = {
    blockId: a.blockId, title: a.title, kind: a.kind, achieved, at: end,
    minutes: Math.max(0, Math.round((end - a.startedAt - pausedMs(a, end)) / 60_000)),
    planned: Math.round((a.endsAt - a.startedAt) / 60_000),
  };
  return { ...st, active: null, logs: [...st.logs, log] };
}
export const skip = (st: DayState, id: string): DayState => (isClosed(st, id) ? st : { ...st, skipped: [...st.skipped, id] });

/** Si el día corrido te acuesta tarde, qué recortar: primero Inglés 3, luego la parte 2 del proyecto. */
export function bedtimeFix(blocks: Block[], st: DayState, bedtime: number) {
  const real = realBlocks(blocks, st); const last = real.filter((b) => !b.fixed).at(-1);
  if (!last || st.offset === 0) return null;
  let over = Math.round(last.end - bedtime);
  if (over < 5) return null;
  const trims: Record<string, number> = { ...st.trims }; const cuts: { title: string; min: number; whole: boolean }[] = [];
  for (const name of ['Inglés 3', 'Noche:', 'parte 2']) {
    const b = blocks.find((x) => x.title.includes(name) && !isClosed(st, x.id) && st.active?.blockId !== x.id);
    if (!b || over <= 0) continue;
    const len = b.end - b.start - (trims[b.id] ?? 0);
    // Un bloque de menos de 15 minutos no sirve: se quita entero.
    const take = len - over < 15 ? len : over;
    if (take <= 0) continue;
    trims[b.id] = (trims[b.id] ?? 0) + take; over -= take; cuts.push({ title: b.title.split(':')[0], min: take, whole: take === len });
  }
  return cuts.length ? { trims, cuts, was: last.end, end: last.end - cuts.reduce((n, c) => n + c.min, 0) } : null;
}

export function stepNow(b: Block, day: string, now: number) {
  const m = minuteOf(now, day) - b.start;
  const i = b.steps.findIndex((s) => s.from <= m && m < s.to);
  return { index: i, step: i >= 0 ? b.steps[i] : null };
}

const isRest = (s: Step) => /^pausa/i.test(s.text);
/** Pomodoro del bloque: los tramos de enfoque son lo que queda entre las pausas del horario. */
export function pomodoro(b: Block, day: string, now: number) {
  const m = minuteOf(now, day) - b.start; const rests = b.steps.filter(isRest); const edges = [0, ...rests.flatMap((r) => [r.from, r.to]), b.end - b.start];
  const runs: { from: number; to: number }[] = [];
  for (let i = 0; i < edges.length; i += 2) if (edges[i + 1] > edges[i]) runs.push({ from: edges[i], to: edges[i + 1] });
  const rest = rests.find((r) => r.from <= m && m < r.to) ?? null; const at = runs.findIndex((r) => r.from <= m && m < r.to); const last = rests.filter((r) => r.to <= m).at(-1);
  const next = at >= 0 ? rests.find((r) => r.from >= runs[at].to) ?? null : null;
  const after = rest ? b.steps.find((s) => s.from >= rest.to) ?? null : null;
  return { runs, rest, at, next, after, rested: last ? timeAt(day, b.start + last.to) : 0 };
}
/** Todo el bloque en un solo mensaje: pasos de hoy y el pedido para la IA. */
export function promptText(b: Block, day: string) {
  if (!b.prompt) return '';
  const ask = b.prompt.replace('[escribe el día y la fecha]', longDay(day).toLowerCase()).replace(/\[copia (el reto|la línea) de hoy\]/, b.today[0] ?? 'el de arriba');
  if (b.kind === 'rutina') return ask;
  const steps = b.steps.flatMap((s) => [`${hhmm(b.start + s.from)} - ${hhmm(b.start + s.to)}  ${s.text}`, ...s.sub.map((x) => `   ${x}`)]);
  return [`${longDay(day)}, de ${hhmm(b.start)} a ${hhmm(b.end)}\n${b.title}`, steps.join('\n'), b.today.length ? `HOY: ${b.today.join('\n')}` : '', b.notes.join('\n'), ask].filter(Boolean).join('\n\n');
}
