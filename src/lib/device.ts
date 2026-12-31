import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';
import { StatusBar, Style } from '@capacitor/status-bar';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { buildNotices } from './notices';
import { planOf, dayOf, getSettings, rows, useApp } from './store';

export const native = Capacitor.isNativePlatform();
const quiet = (p: Promise<unknown>) => void p.catch(() => undefined);
export const tap = () => native && quiet(Haptics.impact({ style: ImpactStyle.Light }));
export const thump = () => { if (native) quiet(Haptics.impact({ style: ImpactStyle.Medium })); else navigator.vibrate?.([80, 60, 80]); };
export const success = () => native && quiet(Haptics.notification({ type: NotificationType.Success }));
let lock: WakeLockSentinel | null = null; let want = false;
export const awake = (on: boolean) => {
  if (native) { quiet(on ? KeepAwake.keepAwake() : KeepAwake.allowSleep()); return; }
  want = on; if (!on) { quiet(lock?.release() ?? Promise.resolve()); lock = null; return; }
  if (!document.hidden) navigator.wakeLock?.request('screen').then((l) => { if (want) lock = l; else void l.release(); }).catch(() => undefined);
};
if (!native && typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (want && !document.hidden) awake(true); });

/** Copia al portapapeles. El segundo camino cubre celulares con un WebView antiguo. */
export async function copy(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* sigue abajo */ }
  const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select();
  const ok = document.execCommand('copy'); t.remove(); return ok;
}

/** Hora y batería en blanco sobre fotos oscuras, en negro sobre fondo claro. */
export const darkTop = (on: boolean) => { if (native) quiet(StatusBar.setStyle({ style: on ? Style.Dark : Style.Light })); else document.querySelector('meta[name=theme-color]')?.setAttribute('content', on ? '#0A1613' : '#F3F2EE'); };
/** La app ocupa toda la pantalla, también detrás de la barra de estado. */
export const fullScreen = () => { if (native) quiet(StatusBar.setOverlaysWebView({ overlay: true })); };

export async function askNotifications() {
  if (!native) return false;
  const p = await LocalNotifications.requestPermissions(); if (p.display !== 'granted') return false;
  await LocalNotifications.createChannel({ id: 'bloques', name: 'Horario', description: 'Aviso antes de cada bloque', importance: 5, vibration: true, visibility: 1 });
  await LocalNotifications.createChannel({ id: 'pasos', name: 'Cambio de tarea', description: 'Dentro del bloque que está corriendo', importance: 3, vibration: true, visibility: 1 });
  await LocalNotifications.createChannel({ id: 'pagos', name: 'Pagos fijos', description: 'Suscripciones y recibos por vencer', importance: 4, vibration: true, visibility: 0 });
  await reschedule(); return true;
}
let queue: Promise<void> = Promise.resolve();
export const reschedule = () => (queue = queue.then(run).catch((e) => console.warn('avisos', e)));
async function run() {
  if (!native || (await LocalNotifications.checkPermissions()).display !== 'granted') return;
  const { db } = useApp.getState(); const plan = planOf(useApp.getState());
  const list = buildNotices({ now: Date.now(), plan, customs: rows(db, 'custom'), day: (d) => dayOf(db, d), recurring: rows(db, 'recurring'), set: getSettings(db) });
  const { notifications } = await LocalNotifications.getPending();
  if (notifications.length) await LocalNotifications.cancel({ notifications: notifications.map(({ id }) => ({ id })) });
  if (list.length) await LocalNotifications.schedule({ notifications: list.map((n) => ({ id: n.id, title: n.title, body: n.body, channelId: n.channel, smallIcon: 'ic_stat_cumbre', schedule: { at: new Date(n.at), allowWhileIdle: true } })) });
}
