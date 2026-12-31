// Cambia los días del horario y conserva lo demás (nombre, metas y apartados iniciales).
// Uso: PLAN_KEY=<clave base64url> node scripts/actualizar-plan.mjs horario-nuevo.json public/horario.bin
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
const [, , from, bin] = process.argv; const key = Buffer.from(process.env.PLAN_KEY ?? '', 'base64url');
if (key.length !== 32 || !from || !bin) { console.error('Falta PLAN_KEY (32 bytes) o las rutas.'); process.exit(1); }
const data = readFileSync(bin); const d = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12)); d.setAuthTag(data.subarray(-16));
const old = JSON.parse(gunzipSync(Buffer.concat([d.update(data.subarray(12, -16)), d.final()])));
const { strs, days, milestones } = JSON.parse(readFileSync(from, 'utf8'));
const next = { ...old, v: old.v + 1, strs, days, milestones };
const iv = randomBytes(12); const c = createCipheriv('aes-256-gcm', key, iv);
writeFileSync(bin, Buffer.concat([iv, c.update(gzipSync(JSON.stringify(next), { level: 9 })), c.final(), c.getAuthTag()]));
console.log(`Horario v${next.v}: ${Object.keys(days).length} días`);
