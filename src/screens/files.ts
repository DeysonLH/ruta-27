import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { native } from '../lib/device';
import { csv } from '../lib/money';
import { rows, useApp } from '../lib/store';
import { merge, syncNow, type Remote } from '../lib/sync';
import type { TableName } from '../lib/types';
import { isoDay } from '../lib/time';
import { toast } from '../ui/state';

async function give(name: string, data: string, type: string) {
  try {
    if (native) { const { uri } = await Filesystem.writeFile({ path: name, data, directory: Directory.Cache, encoding: Encoding.UTF8 }); await Share.share({ title: name, files: [uri] }); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  } catch (e) { if (!/cancel/i.test(String(e))) toast('No se pudo exportar. Inténtalo de nuevo.'); }
}
const d = () => isoDay(new Date());
export const exportCsv = () => { const { db } = useApp.getState(); return give(`cumbre-movimientos-${d()}.csv`, csv(rows(db, 'tx'), rows(db, 'account'), rows(db, 'category')), 'text/csv'); };
export const exportAll = () => give(`cumbre-copia-${d()}.json`, JSON.stringify({ app: 'cumbre', v: 1, db: useApp.getState().db }), 'application/json');
/** Trae una copia guardada. Luego vuelve a subir todo: la nube se queda con lo más reciente de cada registro. */
export async function importAll(f: File): Promise<string | null> {
  try {
    const j = JSON.parse(await f.text()); if (j.app !== 'cumbre' || typeof j.db !== 'object') throw new Error('formato');
    await syncNow(); const { db } = useApp.getState();
    const list = Object.entries(j.db as Record<string, Record<string, { d: unknown; u: number; x?: 1 }>>).filter(([k]) => k in db).flatMap(([kind, t]) => Object.entries(t).filter(([, r]) => r && typeof r.d === 'object' && Number.isFinite(r.u)).map(([id, r]): Remote => ({ kind: kind as TableName, id, data: r.d, deleted: !!r.x, updated_at: r.u, synced_at: '' })));
    if (!list.length) return 'Esa copia está vacía.';
    useApp.setState((s) => ({ db: merge(s.db, list), sync: { ...s.sync, pushed: 0 } })); void syncNow(); return null;
  } catch { return 'Ese archivo no es una copia de Cumbre.'; }
}
