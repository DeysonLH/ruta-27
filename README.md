<img src="docs/icono.png" width="88" alt="Icono de Cumbre">

# Cumbre

App personal que une dos cosas que suelen ir separadas: **finanzas** y **horario con temporizador**. Es una web que se instala en el celular, funciona sin internet y guarda tus datos en una nube privada.

### [Abrir la app](https://cumbre-deyson.netlify.app)

Puedes probarla con «Probar sin cuenta»: los datos se quedan solo en tu equipo.

![Pantallas con datos de demostración](docs/pantallas.jpg)

## Instalar en el celular

- **Android:** abre el enlace en Chrome y toca «Instalar». También está en el menú de 3 puntos, «Instalar app».
- **iPhone:** abre el enlace en Safari, toca Compartir y «Agregar a inicio».

Se actualiza sola. No hay archivos que descargar ni versiones que firmar.

## Qué hace

**Dinero**
- Cuentas en soles y dólares, gastos, ingresos y traspasos.
- Límites por apartado, pagos fijos con aviso, deudas con abonos y comparación de 6 meses.
- Metas de ahorro con foto, fecha y cuánto guardar al mes. Cada ingreso puede repartirse solo.
- Exporta a CSV y guarda copias completas.

**Horario**
- «Iniciar» abre el contador con la tarea del momento y lo que viene después.
- Si empiezas tarde, el día se corre. Si eso te acuesta tarde, propone qué recortar.
- Pomodoro según el bloque: el reloj cuenta cada tramo, abre la pausa sola y te devuelve a la tarea que sigue.
- Pausas extra de 2, 3 o 5 minutos, una cada 45, que no mueven el horario.
- «Copiar prompt»: lleva los pasos del bloque y el pedido listo para pegar en tu asistente de IA.
- La pantalla queda encendida mientras corre un bloque y el celular vibra en cada pausa.
- «Conseguí trabajo»: dices tu jornada y rehace el horario completo, con lo que quieras mantener. Avisa si las clases chocan con la salida.
- Rúbrica de código con IA: 10 criterios de 0 a 2 al terminar cada sesión, con el punto más flojo y cómo subirlo.

## Decisiones técnicas

| Problema | Solución |
|---|---|
| El celular cierra apps en segundo plano | El contador guarda horas, no segundos: al volver siempre es exacto |
| `0.1 + 0.2` no da `0.3` | Todo el dinero se guarda en céntimos enteros |
| Usarla sin internet | El celular manda; la nube recibe cambios y gana el más reciente |
| Repositorio público, datos privados | Seguridad por fila en Postgres, registro cerrado con enlace de un solo uso y horario cifrado con AES-256-GCM; la clave la lee solo su dueño |
| Cambiar el horario sin volver a publicar | La app lee el horario cifrado desde este repositorio y guarda una copia para usarla sin internet |
| Cada jornada laboral es distinta | El horario con trabajo se calcula con reglas, no se guarda día por día; una prueba recorre miles de combinaciones buscando choques |
| Excel ejecuta fórmulas de un CSV | Los textos que empiezan con `=`, `+`, `-` o `@` se neutralizan |

React 19, TypeScript, Vite, Motion, Zustand, Supabase, Netlify y GitHub Actions.

## Correrla

```bash
npm install     # Node 24
npm run dev
npm test
npm run build   # la web queda en dist/
```

El respaldo necesita tu propio Supabase: aplica `supabase/migrations`, despliega `supabase/functions/activar` y cambia `src/lib/cloud.ts`.

Cómo publicar, cambiar el horario o recuperar la contraseña: [docs/MANTENIMIENTO.md](docs/MANTENIMIENTO.md).

La versión anterior para Android sigue en el código (Capacitor) y se compila a mano desde [GitHub Actions](.github/workflows/apk.yml).

## Fotos

Unsplash y Pexels, desde la colección de [elementary OS](https://github.com/elementary/wallpapers): Peter Thomas, David Emrich, Ashim D'Silva, Martin Adams, Nattu Adnan, SpaceX, Aniket Doele, Viktor Forgacs, Tj Holowaychuk y otros. Iconos de Phosphor. Tipografías Onest y Caveat.

Desarrollada con ayuda de Claude.
