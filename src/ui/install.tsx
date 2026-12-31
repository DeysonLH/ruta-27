import { DeviceMobile } from '@phosphor-icons/react';
import { install, isApple, useInstall } from '../lib/install';
import { Press } from './kit';

export function InstallCard() {
  const { ask, done } = useInstall(); if (done) return null;
  return <section className="tarjeta fila" style={{ marginTop: 26, padding: 18, gap: 14 }}><span className="ico"><DeviceMobile size={22} /></span><span className="crece"><b style={{ fontWeight: 600 }}>Instala Cumbre en tu celular</b><br /><span className="suave chico">{ask ? 'Abre como una app y funciona sin internet' : isApple ? 'En Safari toca Compartir y luego «Agregar a inicio»' : 'En Chrome abre el menú de 3 puntos y toca «Instalar app»'}</span></span>{ask && <Press className="btn menor" style={{ minHeight: 44, flex: 'none' }} onClick={() => void install()}>Instalar</Press>}</section>;
}
