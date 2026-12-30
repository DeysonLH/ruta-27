import { ArrowSquareOut, CopySimple } from '@phosphor-icons/react';
import { copy } from '../lib/device';
import { promptText } from '../lib/engine';
import type { Block } from '../lib/types';
import { Press } from './kit';
import { toast } from './state';

const URL_AT = /(https?:\/\/[^\s)]+[^\s).,;:])/g;
/** Texto con sus enlaces tocables; se abren fuera de la app. */
export const Txt = ({ t }: { t: string }) => <>{t.split(URL_AT).map((x, i) => (i % 2 ? <a key={i} href={x} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>{x.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}</a> : x))}</>;
export function Ask({ b, day, dark }: { b: Block; day: string; dark?: boolean }) {
  if (!b.prompt) return null;
  return <div className="fila" style={{ gap: 8, marginTop: 14 }}>
    <Press className={`btn ${dark ? 'vidrio' : 'claro'}`} style={{ minHeight: 46, padding: '0 12px', whiteSpace: 'nowrap' }} onClick={() => void copy(promptText(b, day)).then((ok) => toast(ok ? 'Copiado. Pégalo en tu chat de hoy' : 'No se pudo copiar'))}><CopySimple size={18} />Copiar prompt</Press>
    <a className={`btn menor ${dark ? 'borde' : 'papel'}`} style={{ minHeight: 46, flex: 'none', textDecoration: 'none' }} href="https://claude.ai/new" target="_blank" rel="noreferrer">Claude<ArrowSquareOut size={17} /></a>
  </div>;
}
