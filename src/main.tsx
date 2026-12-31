import { createRoot } from 'react-dom/client';
import './styles.css';
import { App } from './App';
import { darkTop, fullScreen } from './lib/device';
import { watchInstall } from './lib/install';
import { load } from './lib/store';

const root = createRoot(document.getElementById('root')!);
fullScreen(); darkTop(false); watchInstall();
load().then(() => root.render(<App />)).catch((e) => { console.error(e); root.render(<div style={{ padding: 32 }}><h1 className="t2">No se pudieron leer tus datos</h1><p style={{ marginTop: 8 }}>Cierra la app y ábrela otra vez. Tus datos siguen guardados.</p></div>); });
