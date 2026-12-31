# Mantenimiento de Cumbre

| Pieza | Dónde está |
|---|---|
| App | https://cumbre-deyson.netlify.app (proyecto `cumbre-deyson` en Netlify) |
| Código | Este repositorio, rama `main` |
| Cuenta y datos | Proyecto `Cumbre` en Supabase, tabla `records` |
| Horario | `public/horario.bin`, cifrado |
| Clave del horario | Supabase, tabla `plan_access`. Nunca se sube aquí |

## Cambiar el horario (no gasta publicaciones de Netlify)

1. Prepara `horario-nuevo.json` con `strs`, `days` y `milestones`. Git ya lo ignora.
2. Lee la clave en Supabase: `select key, v from public.plan_access;`
3. `PLAN_KEY=<clave> node scripts/actualizar-plan.mjs horario-nuevo.json public/horario.bin`. El script muestra la versión nueva.
4. Sube solo `public/horario.bin` a `main`.
5. Avisa a la app: `update public.plan_access set v = <versión nueva>;`

La app trae el horario nuevo la próxima vez que se abre con internet.

## Cambiar la app

1. `npm test` y `npm run build`.
2. Sube a `main`. Netlify publica solo si cambió la app; el horario, los textos y Android no gastan créditos (regla `ignore` de `netlify.toml`).

La app instalada se actualiza sola al abrirla.

## Olvidé mi contraseña

Con la sesión abierta en algún equipo: Ajustes, Tu cuenta, Cambiar contraseña. Si no, se crea un enlace de un solo uso:

1. Genera un código al azar de 32 bytes en base64url.
2. Guarda solo su huella: `insert into private.invites (code_hash, email, expires_at) values ('<sha256 del código>', '<correo>', now() + interval '2 days');`
3. Abre `https://cumbre-deyson.netlify.app/#activar=<código>` y escribe la contraseña nueva.

## Si no sincroniza

Supabase pausa los proyectos gratis tras una semana sin uso. Entra a su panel y toca «Restore project». Mientras tanto la app sigue funcionando y sube los cambios después.
