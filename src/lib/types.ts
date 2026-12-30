export type Kind = 'ingles' | 'trabajo' | 'programacion' | 'proyecto' | 'examen' | 'gym' | 'rutina' | 'domingo' | 'cita' | 'libre';
export interface Step { from: number; to: number; text: string; sub: string[] }
export interface Block {
  id: string; start: number; end: number; title: string; kind: Kind;
  steps: Step[]; today: string[]; notes: string[]; goal: string; fixed?: boolean;
  /** Mensaje listo para pegar en la IA al empezar el bloque. */
  prompt?: string;
}
export interface PlanFile {
  v: number; strs: string[];
  days: Record<string, { s: number; e: number; t: number; k: Kind; p: [number, number, number, number[]][]; h: number[]; n: number[]; g: number; m?: number }[]>;
  milestones: Record<string, [string, string]>;
  /** Trabajos registrados en la app. Los agrega el celular; nunca vienen en el archivo. */
  jobs?: Job[];
  seed: { name: string; goals: { id: string; name: string; target: number | null; deadline: string; cover: string }[]; categories: [string, string, string][] };
}
export interface Job {
  id: string; from: string; to: string | null; type: 'completo' | 'medio' | 'otro';
  /** 0 es lunes y 6 es domingo. Las horas van en minutos desde medianoche. */
  days: number[]; start: number; end: number; lunchAt: number | null; lunchMin: number;
  english: number; evening: 'mixto' | 'ingles' | 'codigo' | 'nada'; gym: boolean; soft: boolean;
  school: { from: string; days: number[]; start: number; end: number } | null;
}
export interface Pause { from: number; to: number }
export interface Active { blockId: string; startedAt: number; endsAt: number; title: string; kind: Kind; pauses: Pause[]; free?: boolean }
export interface Log { blockId: string; title: string; kind: Kind; minutes: number; planned: number; achieved: boolean | null; at: number; rubric?: number[] }
/** Lo que pasó un día. offset: minutos que se corrió el horario, desde el bloque que empieza en `since`. trims: minutos recortados por bloque. */
export interface DayState { offset: number; since?: number; trims: Record<string, number>; active: Active | null; logs: Log[]; skipped: string[] }

export type Currency = 'PEN' | 'USD';
export interface Account { name: string; type: 'efectivo' | 'digital' | 'banco'; currency: Currency; initial: number; order: number }
export interface Category { name: string; icon: string; type: 'expense' | 'income'; limit: number | null; order: number }
export interface Tx {
  type: 'expense' | 'income' | 'transfer'; amount: number; accountId: string; toAccountId?: string; toAmount?: number;
  categoryId?: string; note: string; date: string; at: number; recurringId?: string; debtId?: string;
}
export interface Recurring { name: string; amount: number; currency: Currency; accountId: string; categoryId: string; day: number; paid: string | null; since: string }
export interface Goal { name: string; target: number | null; deadline: string | null; cover: string; order: number }
export interface GoalMove { goalId: string; amount: number; date: string; at: number }
export interface Debt { person: string; dir: 'meDeben' | 'debo'; amount: number; paid: number; note: string; due: string | null; at: number }
export interface Custom { date: string; title: string; start: number; end: number; note: string }
export interface Settings {
  name: string; usdRate: number | null; usdRateAt: number | null; split: Record<string, number>;
  notifyBlocks: boolean; notifyBills: boolean; bedtime: number; jobs: Job[];
}
export interface Tables {
  account: Account; category: Category; tx: Tx; recurring: Recurring; goal: Goal; goalMove: GoalMove;
  debt: Debt; day: DayState; custom: Custom; settings: Settings;
}
export type TableName = keyof Tables;
export interface Rec<T> { d: T; u: number; x?: 1 }
export type Db = { [K in TableName]: Record<string, Rec<Tables[K]>> };
export type Row<T> = T & { id: string };
