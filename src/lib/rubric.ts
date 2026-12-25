import type { Log } from './types';
/** Rúbrica de código con IA: 10 criterios de 0 a 2. Mide lo que hoy se evalúa en entrevistas con IA permitida. */
export const RUBRIC: [string, string, string][] = [
  ['Problema claro', 'Dije qué, para quién y cómo sabré que está listo', 'Escribe una frase de «listo cuando...» antes de abrir la IA.'],
  ['Pedido preciso', 'Escribí casos normales y casos que deben fallar', 'Lista 3 casos normales y 2 malos antes del primer pedido.'],
  ['Partes pequeñas', 'Pedí un plan y avancé una parte a la vez', 'Si un cambio no cabe en tu pantalla, pártelo.'],
  ['Buen contexto', 'Di archivos, reglas y ejemplos útiles', 'Actualiza tu AGENTS.md con lo que la IA hizo mal hoy.'],
  ['Leí todo', 'Puedo explicar cada línea que acepté', 'Antes de aceptar, di en voz alta qué hace cada línea.'],
  ['Pruebas', 'Probé lo normal, lo vacío y el error', 'Escribe 1 prueba antes de pedir el código.'],
  ['Encontré fallos', 'Descubrí la causa de un error y lo corregí', 'Escribe la causa antes de pedir el arreglo.'],
  ['Seguridad', 'Revisé entradas, permisos, claves y librerías', 'Intenta romper tu app 5 minutos.'],
  ['Entrega limpia', 'Commit pequeño y PR con qué, por qué y cómo lo probé', 'Escribe el PR como si lo leyera tu jefe.'],
  ['Sé explicarlo', 'Lo cuento en 2 minutos, sin abrir el código', 'Grábate explicándolo en inglés.'],
];
export const score = (r: number[]) => r.reduce((n, x) => n + x, 0);
/** Meta según la semana de enero; desde febrero se mantiene en 16. */
export const target = (day: string) => (day < '2027-01-11' ? 10 : day < '2027-01-18' ? 12 : day < '2027-01-25' ? 14 : 16);
export const level = (n: number) => (n >= 18 ? 'Listo para defenderlo en una entrevista' : n >= 14 ? 'Trabajas como en un equipo' : n >= 10 ? 'Vas dirigiendo a la IA' : 'Todavía manda la IA');
export function weakest(logs: Log[]) {
  const l = logs.filter((x) => x.rubric?.length === RUBRIC.length); if (!l.length) return null;
  const avg = RUBRIC.map((_, i) => l.reduce((n, x) => n + x.rubric![i], 0) / l.length); const i = avg.indexOf(Math.min(...avg));
  return avg[i] >= 2 ? null : { i, avg: avg[i] };
}
