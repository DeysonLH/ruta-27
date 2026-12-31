import { App as Phone } from '@capacitor/app';
import { CalendarBlank, House, Mountains, Plus, Wallet } from '@phosphor-icons/react';
import { MotionConfig } from 'motion/react';
import { useEffect } from 'react';
import { native, reschedule } from './lib/device';
import { flush, useApp } from './lib/store';
import { syncNow } from './lib/sync';
import { AnimatePresence, motion, Press, spring } from './ui/kit';
import { goBack, sheet, useUi, type Tab } from './ui/state';
import { closeOldDays } from './screens/actions';
import { refreshPlan, refreshRate } from './screens/activate';
import { Dinero } from './screens/Dinero';
import { Ajustes, Bienvenida, Progreso } from './screens/Extras';
import { Foco } from './screens/Foco';
import { Horario } from './screens/Horario';
import { Hoy } from './screens/Hoy';
import { Meta, Metas } from './screens/Metas';
import { Trabajo } from './screens/Trabajo';
import { Sheets } from './screens/Sheets';

const NAV: [Tab, string, typeof House][] = [['hoy', 'Hoy', House], ['horario', 'Horario', CalendarBlank], ['dinero', 'Dinero', Wallet], ['metas', 'Metas', Mountains]];
const VIEW = { hoy: Hoy, horario: Horario, dinero: Dinero, metas: Metas };
const wake = () => { if (!useApp.getState().onboarded) return; closeOldDays(); void reschedule(); void refreshRate(); void refreshPlan(); void syncNow(); };

export function App() {
  const onboarded = useApp((s) => s.onboarded); const { tab, dir, layers, toast } = useUi(); const View = VIEW[tab];
  useEffect(() => {
    if (!onboarded) return;
    wake(); let a: ReturnType<typeof setTimeout>, b: ReturnType<typeof setTimeout>;
    const un = useApp.subscribe((s, p) => {
      if (s.db.day !== p.db.day || s.db.custom !== p.db.custom || s.db.recurring !== p.db.recurring || s.db.settings !== p.db.settings || s.plan !== p.plan) { clearTimeout(a); a = setTimeout(() => void reschedule(), 400); }
      if (s.db !== p.db) { clearTimeout(b); b = setTimeout(() => void syncNow(), 6000); }
    });
    const vis = () => { if (document.hidden) { void flush(); void syncNow(); } else wake(); }; document.addEventListener('visibilitychange', vis); window.addEventListener('online', wake);
    return () => { un(); clearTimeout(a); clearTimeout(b); document.removeEventListener('visibilitychange', vis); window.removeEventListener('online', wake); };
  }, [onboarded]);
  useEffect(() => { if (!native) return; const h = Phone.addListener('backButton', () => { if (!goBack()) void flush().then(() => Phone.minimizeApp()); }); return () => { void h.then((x) => x.remove()); }; }, []);
  // En la web, «atrás» cierra lo que esté abierto antes de salir de la app.
  useEffect(() => { if (native || !onboarded) return; history.pushState({ cumbre: 1 }, ''); const f = () => { if (goBack()) history.pushState({ cumbre: 1 }, ''); else history.back(); }; window.addEventListener('popstate', f); return () => window.removeEventListener('popstate', f); }, [onboarded]);
  if (!onboarded) return <MotionConfig reducedMotion="user"><Bienvenida /></MotionConfig>;
  return <MotionConfig reducedMotion="user">
    <AnimatePresence initial={false} custom={dir}><motion.main key={tab} custom={dir} variants={{ in: (d: number) => ({ x: `${d * 28}%`, opacity: 0 }), on: { x: 0, opacity: 1 }, out: (d: number) => ({ x: `${d * -18}%`, opacity: 0 }) }} initial="in" animate="on" exit="out" transition={{ x: { type: 'spring', stiffness: 380, damping: 40 }, opacity: { duration: 0.16 } }} style={{ position: 'absolute', inset: 0 }}><View /></motion.main></AnimatePresence>
    <nav className="nav" aria-label="Secciones"><div>{NAV.map(([id, l, I]) => <button type="button" key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => useUi.getState().go(id)}>{tab === id && <motion.i layoutId="nav" transition={spring} />}<I size={22} weight={tab === id ? 'fill' : 'regular'} /><span>{l}</span></button>)}</div><Press className="mas" label="Agregar" onClick={() => sheet({ t: 'crear' })}><Plus size={26} /></Press></nav>
    <AnimatePresence>{layers.map((l) => l.t === 'foco' ? <Foco key="foco" /> : <motion.div key={l.t} className="capa" initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', stiffness: 340, damping: 38 }}>{l.t === 'progreso' ? <Progreso /> : l.t === 'ajustes' ? <Ajustes /> : l.t === 'trabajo' ? <Trabajo /> : <Meta id={l.id} />}</motion.div>)}</AnimatePresence>
    <Sheets />
    <AnimatePresence>{toast && <motion.div key={toast.k} className="aviso" role="status" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 20, opacity: 0 }} transition={spring}><span>{toast.text}</span>{toast.undo && <button type="button" onClick={() => { toast.undo!(); useUi.setState({ toast: null }); }}>{toast.label}</button>}</motion.div>}</AnimatePresence>
  </MotionConfig>;
}
