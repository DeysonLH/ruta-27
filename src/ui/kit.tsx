import { AnimatePresence, animate, motion, useDragControls, useMotionValue, useReducedMotion, useTransform } from 'motion/react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { BagSimple, Bank, Barbell, BookOpenText, Briefcase, Bus, CalendarCheck, Code, Coffee, DeviceMobile, DotsThree, Exam, ForkKnife, GameController, Gift, GraduationCap, HandCoins, Heartbeat, House, Laptop, Leaf, MusicNotes, NotePencil, Robot, Sparkle, TShirt, WifiHigh, type Icon } from '@phosphor-icons/react';
import type { Kind } from '../lib/types';
import { tap } from '../lib/device';
import { money, moneyShort } from '../lib/money';
import type { Currency } from '../lib/types';

export const spring = { type: 'spring', stiffness: 420, damping: 38, mass: 0.9 } as const;
export const ICONS: Record<string, Icon> = { wifi: WifiHigh, phone: DeviceMobile, spark: Sparkle, dots: DotsThree, work: Briefcase, laptop: Laptop, coins: HandCoins, food: ForkKnife, bus: Bus, health: Heartbeat, gift: Gift, study: GraduationCap, house: House, bank: Bank, shirt: TShirt, game: GameController, music: MusicNotes, coffee: Coffee, bag: BagSimple };
export const CatIcon = ({ name, size = 21 }: { name: string; size?: number }) => { const I = ICONS[name] ?? DotsThree; return <I size={size} />; };
const KIND: Record<Kind, Icon> = { ingles: BookOpenText, trabajo: Briefcase, programacion: Code, proyecto: Robot, examen: Exam, gym: Barbell, rutina: Coffee, domingo: NotePencil, cita: CalendarCheck, libre: Leaf };
export const KindIcon = ({ kind, size = 21 }: { kind: Kind; size?: number }) => { const I = KIND[kind]; return <I size={size} />; };

export function Press({ children, onClick, className, label, disabled, pressed, style }: { children: ReactNode; onClick?: () => void; className?: string; label?: string; disabled?: boolean; pressed?: boolean; style?: React.CSSProperties }) {
  return <motion.button type="button" className={className} aria-label={label} aria-pressed={pressed} disabled={disabled} style={style} whileTap={disabled ? undefined : { scale: 0.965 }} transition={spring} onClick={() => { tap(); onClick?.(); }}>{children}</motion.button>;
}
/** Número que corre hasta su nuevo valor. */
export function Money({ v, cur = 'PEN', short }: { v: number; cur?: Currency; short?: boolean }) {
  const still = useReducedMotion(); const m = useMotionValue(v); const f = short ? moneyShort : money;
  const text = useTransform(m, (x) => f(Math.round(x), cur));
  useEffect(() => { if (still) { m.set(v); return; } const a = animate(m, v, { duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }); return () => a.stop(); }, [v, m, still]);
  return <motion.span className="num">{text}</motion.span>;
}
export const Bar = ({ v, color }: { v: number; color?: string }) => <div className="barra"><motion.div initial={{ scaleX: 0 }} animate={{ scaleX: Math.min(1, Math.max(0, v)) }} transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }} style={{ background: color }} /></div>;

export function Segment<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  const id = useId();
  return <div className="segm">{options.map(([v, l]) => <button type="button" key={v} aria-pressed={v === value} onClick={() => { tap(); onChange(v); }}>{v === value && <motion.i layoutId={id} transition={spring} />}<span>{l}</span></button>)}</div>;
}
export function Sheet({ onClose, title, children }: { onClose: () => void; title?: string; children: ReactNode }) {
  const drag = useDragControls(); const y = useMotionValue(0); const fade = useTransform(y, [0, 420], [1, 0.2]); const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const prev = document.activeElement as HTMLElement | null; ref.current?.focus({ preventScroll: true }); return () => prev?.focus?.({ preventScroll: true }); }, []);
  return <>
    <motion.div className="velo" style={{ opacity: fade }} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
    <motion.div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="hoja" style={{ y, outline: 'none' }} initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} transition={{ type: 'spring', stiffness: 360, damping: 38 }}
      drag="y" dragControls={drag} dragListener={false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.04, bottom: 1 }} onDragEnd={(_, i) => { if (i.offset.y > 110 || i.velocity.y > 600) onClose(); }}>
      <div className="asa" onPointerDown={(e) => drag.start(e)}>{title && <h2 className="t2" style={{ marginTop: 14, justifySelf: 'start', padding: '0 20px' }}>{title}</h2>}</div>
      <div className="cuerpo">{children}</div>
    </motion.div>
  </>;
}
export const Empty = ({ title, text, action, onClick }: { title: string; text: string; action?: string; onClick?: () => void }) =>
  <div className="tarjeta"><p style={{ fontWeight: 600 }}>{title}</p><p className="suave" style={{ marginTop: 4 }}>{text}</p>{action && <Press className="btn claro" style={{ marginTop: 14 }} onClick={onClick}>{action}</Press>}</div>;
export { AnimatePresence, motion };
