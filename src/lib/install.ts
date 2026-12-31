import { create } from 'zustand';
import { native } from './device';

/** Instalar la web como app. Chrome avisa cuándo se puede; en iPhone se hace desde Compartir. */
interface Prompt extends Event { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
const installed = () => native || matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
export const useInstall = create<{ ask: Prompt | null; done: boolean }>(() => ({ ask: null, done: installed() }));
export const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent);
export function watchInstall() {
  if (native) return;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); useInstall.setState({ ask: e as Prompt }); });
  addEventListener('appinstalled', () => useInstall.setState({ ask: null, done: true }));
  if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('sw', e)));
  void navigator.storage?.persist?.();
}
export async function install() { const { ask } = useInstall.getState(); if (!ask) return; await ask.prompt(); const { outcome } = await ask.userChoice; useInstall.setState({ ask: null, ...(outcome === 'accepted' ? { done: true } : {}) }); }
