import { describe, expect, it } from 'vitest';
import * as E from '../src/lib/engine';
import { timeAt } from '../src/lib/time';
import type { Block } from '../src/lib/types';
const D = '2027-01-04';
const mk = (id: string, start: number, end: number, title = id, fixed = false): Block => ({ id, start, end, title, kind: fixed ? 'cita' : 'ingles', steps: [], today: [], notes: [], goal: '', fixed });
const day = [mk('i1', 420, 570, 'Inglés 1'), mk('t', 580, 700, 'Trabajo'), mk('p2', 1180, 1260, 'Proyecto, parte 2'), mk('ex', 1265, 1305, 'Examen'), mk('i3', 1310, 1370, 'Inglés 3'), mk('c', 1370, 1390, 'Cierre')];
const at = (m: number) => timeAt(D, m);
describe('horario', () => {
  it('empezar tarde corre todo el día y mantiene la duración', () => {
    const s = E.startBlock(D, day, E.emptyDay(), 'i1', at(440), 'shift');
    expect(s.offset).toBe(20);
    expect((s.active!.endsAt - at(0)) / 60000).toBe(590);
    expect(E.realBlocks(day, s).find((b) => b.id === 't')!.start).toBe(600);
  });
  it('los bloques que ya pasaron no se corren', () => {
    const s = E.startBlock(D, day, E.emptyDay(), 't', at(610), 'shift'); const r = E.realBlocks(day, s);
    expect(r.find((b) => b.id === 'i1')!.start).toBe(420); expect(r.find((b) => b.id === 'ex')!.start).toBe(1295);
  });
  it('un par de minutos no es atraso', () => expect(E.startBlock(D, day, E.emptyDay(), 'i1', at(422.5), 'shift').offset).toBe(0));
  it('modo reloj no mueve nada', () => {
    const s = E.startBlock(D, day, E.emptyDay(), 'i1', at(480), 'clock');
    expect(s.offset).toBe(0); expect(s.active!.endsAt).toBe(at(570));
  });
  it('empezar antes no adelanta el resto y recupera atrasos', () => {
    const s = E.startBlock(D, day, { ...E.emptyDay(), offset: 20 }, 't', at(585), 'shift');
    expect(s.offset).toBe(5);
    expect(E.startBlock(D, day, E.emptyDay(), 't', at(575), 'shift').offset).toBe(0);
  });
  it('las citas no se corren', () => {
    const d = [...day, mk('cita', 900, 930, 'Entrevista', true)];
    expect(E.realBlocks(d, { ...E.emptyDay(), offset: 45 }).find((b) => b.id === 'cita')!.start).toBe(900);
  });
  it('las pausas salen del bloque: no cambian la hora de fin y se descuentan', () => {
    let s = E.startBlock(D, day, E.emptyDay(), 'i1', at(420), 'shift'); const end = s.active!.endsAt;
    expect(E.pause(s, 5, at(440))).toBe(s);
    s = E.pause(s, 5, at(465)); expect(s.active!.endsAt).toBe(end); expect(s.active!.pauses).toHaveLength(1);
    expect(E.pauseWait(s.active!, at(480))).toBe(35);
    expect(E.pause(s, 4, at(560))).toBe(s);
    expect(E.finish(s, at(700), true).logs[0].minutes).toBe(145);
  });
  it('reanudar antes devuelve los minutos no usados', () => {
    let s = E.startBlock(D, day, E.emptyDay(), 'i1', at(420), 'shift');
    s = E.resume(E.pause(s, 5, at(470)), at(472)); expect(E.finish(s, at(570), null).logs[0].minutes).toBe(148);
  });
  it('propone recortar Inglés 3 antes que el sueño', () => {
    const s = { ...E.emptyDay(), offset: 45 }; const f = E.bedtimeFix(day, s, 1410)!;
    expect(f.cuts).toEqual([{ title: 'Inglés 3', min: 25, whole: false }]); expect(f.end).toBe(1410);
    const r = E.realBlocks(day, { ...s, trims: f.trims }); expect(r.at(-1)!.end).toBe(1410);
    expect(E.bedtimeFix(day, { ...s, trims: f.trims }, 1410)).toBeNull();
    expect(E.bedtimeFix(day, { ...E.emptyDay(), offset: 20 }, 1410)).toBeNull();
  });
  it('si el atraso es grande quita Inglés 3 entero y acorta el proyecto', () => {
    const f = E.bedtimeFix(day, { ...E.emptyDay(), offset: 100 }, 1410)!;
    expect(f.cuts.map((c) => [c.title, c.min, c.whole])).toEqual([['Inglés 3', 60, true], ['Proyecto, parte 2', 20, false]]);
    expect(E.realBlocks(day, { ...E.emptyDay(), offset: 100, trims: f.trims }).some((b) => b.id === 'i3')).toBe(false);
  });
  it('un bloque recortado antes no vuelve a contarse como atraso', () => {
    const s = { ...E.emptyDay(), offset: 100, trims: { p2: 20 } };
    const real = E.realBlocks(day, s).find((b) => b.id === 'ex')!;
    const n = E.startBlock(D, day, s, 'ex', at(real.start), 'shift');
    expect(E.realBlocks(day, n).find((b) => b.id === 'ex')!.start).toBe(real.start);
  });
  it('sabe qué toca ahora y qué sigue', () => {
    const s = E.emptyDay();
    expect(E.currentBlock(day, s, 500)).toMatchObject({ now: true, block: { id: 'i1' } });
    expect(E.currentBlock(day, s, 575)).toMatchObject({ now: false, block: { id: 't' } });
    expect(E.currentBlock(day, s, 1395)).toBeNull();
    const done = E.finish(E.startBlock(D, day, s, 'i1', at(420), 'shift'), at(560), true);
    expect(E.currentBlock(day, done, 565)).toMatchObject({ block: { id: 't' }, now: false });
  });
  it('no deja empezar un bloque que ya terminó en modo reloj', () => {
    const s = E.emptyDay(); expect(E.startBlock(D, day, s, 'i1', at(600), 'clock')).toBe(s);
  });
});
describe('pomodoro y prompts', () => {
  const st = (from: number, to: number, text: string) => ({ from, to, text, sub: [] });
  const b: Block = { ...mk('c', 580, 700, 'Código con IA: SQL'), kind: 'proyecto', steps: [st(0, 50, 'Construye'), st(50, 55, 'Pausa: agua o baño.'), st(55, 120, 'Prueba')], today: ['JOIN'], notes: ['https://sqlbolt.com'], prompt: 'Hoy es [escribe el día y la fecha]. Tema: [copia la línea de hoy].' };
  it('parte el bloque en tramos según las pausas del horario', () => {
    const p = E.pomodoro(b, D, at(600)); expect(p.runs).toEqual([{ from: 0, to: 50 }, { from: 55, to: 120 }]); expect(p.at).toBe(0); expect(p.next!.from).toBe(50); expect(p.rest).toBeNull();
    const r = E.pomodoro(b, D, at(632)); expect(r.rest!.to).toBe(55); expect(r.at).toBe(-1); expect(r.after!.text).toBe('Prueba');
    const q = E.pomodoro(b, D, at(640)); expect(q.at).toBe(1); expect(q.next).toBeNull(); expect(q.rested).toBe(at(635));
  });
  it('un bloque sin pausas es un solo tramo', () => expect(E.pomodoro(day[0], D, at(430)).runs).toHaveLength(1));
  it('la pausa del horario cuenta como descanso', () => { const s = E.startBlock(D, [b], E.emptyDay(), 'c', at(580), 'shift'); expect(E.pauseWait(s.active!, at(645))).toBe(0); expect(E.pauseWait(s.active!, at(645), at(635))).toBe(35); });
  it('arma el mensaje completo para la IA', () => {
    const t = E.promptText(b, D); expect(t).toContain('9:40 - 10:30  Construye'); expect(t).toContain('HOY: JOIN'); expect(t).toContain('Hoy es lunes 4 de enero. Tema: JOIN.');
    expect(E.promptText({ ...b, kind: 'rutina' }, D)).toBe('Hoy es lunes 4 de enero. Tema: JOIN.'); expect(E.promptText({ ...b, prompt: undefined }, D)).toBe('');
  });
});
