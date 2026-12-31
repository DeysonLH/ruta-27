import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';

/** Escribe en sw.js qué archivos guardar; la versión cambia solo si cambia alguno. */
const offline = (): Plugin => ({ name: 'sin-internet', apply: 'build', closeBundle() {
  const all = readdirSync('dist', { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => `${f.parentPath}/${f.name}`.replace(/^dist/, '')).filter((f) => !/(\.bin|sw\.js)$/.test(f)).sort();
  const hash = createHash('sha256'); all.forEach((f) => hash.update(f).update(readFileSync(`dist${f}`)));
  const list = ['/', ...all.filter((f) => f !== '/index.html')];
  writeFileSync('dist/sw.js', readFileSync('public/sw.js', 'utf8').replace('/*ARCHIVOS*/', list.map((f) => JSON.stringify(f)).join(',')).replace('/*VERSION*/', hash.digest('hex').slice(0, 12)));
} });
export default defineConfig({ base: './', plugins: [react(), offline()], build: { target: 'es2022', chunkSizeWarningLimit: 900 } });
