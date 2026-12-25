import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { native } from '../lib/device';
import { csv } from '../lib/money';
import { rows, useApp } from '../lib/store';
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
