import { CaretLeft, PencilSimple, Plus } from '@phosphor-icons/react';
import { useEffect, useMemo } from 'react';
import { cover } from '../lib/covers';
import { darkTop } from '../lib/device';
import { goalPace, goalSaved, money, moneyShort } from '../lib/money';
import { useRows, useSettings } from '../lib/store';
import { cap, isoDay, monthName, shortDay } from '../lib/time';
import { Bar, Empty, Money, Press } from '../ui/kit';
import { back, open, sheet, useScroll } from '../ui/state';

const when = (d: string) => `${cap(monthName(d))} ${d.slice(0, 4)}`;
export function Metas() {
  const goals = useRows('goal'), moves = useRows('goalMove'); const set = useSettings(); const date = isoDay(new Date()); const ref = useScroll('metas'); const total = moves.reduce((n, m) => n + m.amount, 0);
  return <div className="pantalla" ref={ref}>
    <header className="fila entre"><div><h1 className="t1">Metas</h1><p className="suave" style={{ marginTop: 3 }}>Tienes <Money v={total} short /> apartados</p></div><Press className="redondo" label="Nueva meta" onClick={() => sheet({ t: 'meta' })}><Plus size={22} /></Press></header>
    {goals.length > 0 && <Press className="tarjeta fila entre" style={{ width: '100%', marginTop: 16, textAlign: 'left' }} onClick={() => sheet({ t: 'reparto' })}><span className="crece"><b style={{ fontWeight: 600 }}>Reparto automático</b><br /><span className="suave chico">{Object.values(set.split).some((v) => v > 0) ? goals.filter((g) => set.split[g.id] > 0).map((g) => `${set.split[g.id]}% a ${g.name}`).join(', ') : 'Decide qué parte de cada ingreso va a cada meta'}</span></span><PencilSimple size={20} /></Press>}
    <div style={{ display: 'grid', gap: 14, marginTop: 14 }}>{[...goals].sort((a, b) => a.order - b.order).map((g) => { const s = goalSaved(g.id, moves); const p = goalPace(g, s, date);
      return <Press key={g.id} className="foto" style={{ width: '100%', height: 216, padding: 18, textAlign: 'left', display: 'flex', flexDirection: 'column' }} onClick={() => open({ t: 'meta', id: g.id })}><img src={cover(g.cover)} alt="" /><div className="fila entre">{g.deadline ? <span className="suave">{when(g.deadline)}</span> : <span />}{p && <b className="num" style={{ fontSize: 20 }}>{Math.floor(p.pct * 100)}%</b>}</div>
        <div style={{ marginTop: 'auto' }}><b style={{ fontSize: 24, fontWeight: 650, letterSpacing: '-.025em' }}>{g.name}</b><p className="suave" style={{ margin: '3px 0 11px' }}>{g.target ? `${moneyShort(s)} de ${moneyShort(g.target)}` : 'Toca para poner cuánto necesitas'}</p><Bar v={p?.pct ?? 0} /></div></Press>; })}
      {!goals.length && <Empty title="Ponle un destino a tu dinero" text="Elige una foto, un monto y una fecha. Verás cuánto guardar cada mes." action="Crear meta" onClick={() => sheet({ t: 'meta' })} />}</div>
  </div>;
}
export function Meta({ id }: { id: string }) {
  const g = useRows('goal').find((x) => x.id === id); const all = useRows('goalMove'); const list = useMemo(() => all.filter((m) => m.goalId === id).sort((a, b) => b.at - a.at), [all, id]); const ref = useScroll(`meta-${id}`);
  useEffect(() => { darkTop(true); return () => darkTop(false); }, []);
  if (!g) return null; const saved = goalSaved(id, all); const p = goalPace(g, saved, isoDay(new Date()));
  return <div className="pantalla" ref={ref} style={{ padding: 0, paddingBottom: 40 }}>
    <div className="foto" style={{ height: 392, borderRadius: '0 0 32px 32px', padding: 'calc(var(--top) + 16px) 20px 24px', display: 'flex', flexDirection: 'column' }}><img src={cover(g.cover)} alt="" />
      <div className="fila entre"><Press className="redondo" style={{ color: 'var(--tinta)' }} label="Volver" onClick={back}><CaretLeft size={21} /></Press><Press className="redondo" style={{ color: 'var(--tinta)' }} label="Editar meta" onClick={() => sheet({ t: 'meta', id })}><PencilSimple size={21} /></Press></div>
      <div style={{ marginTop: 'auto' }}><h1 className="t1">{g.name}</h1><p style={{ fontSize: 40, fontWeight: 650, lineHeight: 1.2, marginTop: 6 }}><Money v={saved} short /></p>{g.target ? <><p className="suave" style={{ marginBottom: 12 }}>de {moneyShort(g.target)}, vas {Math.floor(p!.pct * 100)}%</p><Bar v={p!.pct} /></> : <p className="suave">Todavía sin monto</p>}</div></div>
    <div style={{ padding: '18px 20px 0' }}><div className="fila"><Press className="btn" onClick={() => sheet({ t: 'aporte', id, sign: 1 })}>Guardar</Press><Press className="btn claro" onClick={() => sheet({ t: 'aporte', id, sign: -1 })}>Retirar</Press></div>
      {!g.target ? <div style={{ marginTop: 16 }}><Empty title="¿Cuánto necesitas?" text="Con un monto y una fecha te digo cuánto guardar cada mes." action="Poner monto" onClick={() => sheet({ t: 'meta', id })} /></div>
        : p!.left === 0 ? <p className="nota" style={{ marginTop: 22, fontSize: 30 }}>¡Lo lograste!</p> : <div className="tarjeta" style={{ marginTop: 16 }}><p>Te faltan <b className="num">{moneyShort(p!.left)}</b>.{p!.perMonth !== null && p!.days! > 0 && <> Para llegar al {shortDay(g.deadline!)} de {g.deadline!.slice(0, 4)}, guarda <b className="num">{moneyShort(p!.perMonth)}</b> al mes.</>}{p!.days !== null && p!.days <= 0 && ' La fecha ya pasó: puedes moverla.'}</p></div>}
      <section className="sec"><div className="fila"><h2 className="t2">Historial</h2></div>{list.length ? <div className="lista">{list.map((m) => <div className="item" key={m.id}><span className="crece">{m.amount > 0 ? 'Guardaste' : 'Retiraste'}<br /><span className="suave chico">{shortDay(m.date)}</span></span><b className={`num ${m.amount > 0 ? 'ok' : ''}`} style={{ fontWeight: 600 }}>{m.amount > 0 && '+'}{money(m.amount)}</b></div>)}</div> : <p className="suave">Tu primer aporte aparecerá aquí.</p>}</section></div>
  </div>;
}
