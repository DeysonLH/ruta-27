export const DAY = 86_400_000;
export const pad = (n: number) => String(n).padStart(2, '0');
export const isoDay = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseDay = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s: string, n: number) => { const d = parseDay(s); d.setDate(d.getDate() + n); return isoDay(d); };
export const daysBetween = (a: string, b: string) => Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / DAY);
/** Lunes de la semana de un día. */
export const monday = (s: string) => addDays(s, -((parseDay(s).getDay() + 6) % 7));
/** Minutos desde la medianoche del día indicado; pasa de 1440 si ya es el día siguiente. */
export const minuteOf = (t: number, day: string) => (t - parseDay(day).getTime()) / 60_000;
export const timeAt = (day: string, min: number) => parseDay(day).getTime() + min * 60_000;
export const hhmm = (min: number) => { const m = Math.round(min) % 1440; return `${Math.floor(m / 60)}:${pad(m % 60)}`; };
export const span = (min: number) => {
  const m = Math.max(0, Math.round(min)); const h = Math.floor(m / 60); const r = m % 60;
  return h ? (r ? `${h} h ${r} min` : `${h} h`) : `${r} min`;
};
export const clock = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000)); const h = Math.floor(s / 3600);
  return `${h ? `${h}:` : ''}${h ? pad(Math.floor(s / 60) % 60) : Math.floor(s / 60)}:${pad(s % 60)}`;
};
export const WEEK = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const monthName = (ym: string) => MONTHS[Number(ym.slice(5, 7)) - 1];
export const monthTitle = (ym: string) => `${cap(monthName(ym))} ${ym.slice(0, 4)}`;
export const shiftMonth = (ym: string, n: number) => { const d = new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)) - 1 + n, 1); return isoDay(d).slice(0, 7); };
export const longDay = (s: string) => { const d = parseDay(s); return `${['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][d.getDay()]} ${d.getDate()} de ${MONTHS[d.getMonth()]}`; };
export const shortDay = (s: string) => { const d = parseDay(s); return `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`; };
export const lastOfMonth = (ym: string) => new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate();
/** El día del horario cambia a las 3 a. m., para que un bloque corrido no se corte a medianoche. */
export const planDay = (now: number) => isoDay(new Date(now - 3 * 3_600_000));
