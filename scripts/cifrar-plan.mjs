// Uso: PLAN_KEY=<clave base64url> node scripts/cifrar-plan.mjs plan.json public/horario.bin
import { createCipheriv, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const [, , from, to] = process.argv; const key = Buffer.from(process.env.PLAN_KEY ?? '', 'base64url');
if (key.length !== 32 || !from || !to) { console.error('Falta PLAN_KEY (32 bytes) o las rutas.'); process.exit(1); }
JSON.parse(readFileSync(from, 'utf8'));
const iv = randomBytes(12); const c = createCipheriv('aes-256-gcm', key, iv);
writeFileSync(to, Buffer.concat([iv, c.update(gzipSync(readFileSync(from), { level: 9 })), c.final(), c.getAuthTag()]));
