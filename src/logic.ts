// Čista logika bez React-a: datumi, brzi unos, raspored blokova i statistika.

export type Goal = { id: string; name: string; color: number; weeklyMinutes: number; created: string };
export type Subtask = { id: string; title: string; done: boolean };
/** date === null: zadatak bez termina. start === null: ima dan, ali nema sat. */
export type Block = {
  id: string;
  title: string;
  goalId: string | null;
  date: string | null;
  start: number | null; // minuti od ponoći
  duration: number;
  subtasks: Subtask[];
  done: boolean;
};
export type Session = { id: string; title: string; goalId: string | null; date: string; minutes: number; quality: number | null };
export type Timer = { blockId: string; startedAt: number | null; banked: number };
export type State = {
  version: 1;
  seasonStart: string;
  goals: Goal[];
  blocks: Block[];
  sessions: Session[];
  timer: Timer | null;
};

export const SEASON_WEEKS = 12;
export const MAX_GOALS = 3;
export const DAY_MINUTES = 24 * 60;

// ---------- Datumi (lokalni, kao 'YYYY-MM-DD') ----------

export function toKey(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Podne umesto ponoći, da letnje računanje vremena ne pomeri dan. */
export function fromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function addDays(key: string, n: number): string {
  const d = fromKey(key);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

export const diffDays = (from: string, to: string) =>
  Math.round((fromKey(to).getTime() - fromKey(from).getTime()) / 86_400_000);

export const mondayOf = (key: string) => addDays(key, -((fromKey(key).getDay() + 6) % 7));

/** Redni broj nedelje u sezoni, počev od 1. Može biti veći od 12 kad sezona istekne. */
export const seasonWeek = (seasonStart: string, day: string) => Math.floor(diffDays(seasonStart, day) / 7) + 1;

// ---------- Ispis ----------

export const formatTime = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

export function formatDuration(min: number): string {
  const total = Math.round(min);
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${m} min`;
}

// ---------- Brzi unos ----------

const plain = (s: string) =>
  s.toLowerCase().replace(/đ/g, 'dj').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const WEEKDAYS: Record<string, number> = {
  ponedeljak: 1, utorak: 2, sreda: 3, sredu: 3, cetvrtak: 4, petak: 5, subota: 6, subotu: 6, nedelja: 0, nedelju: 0,
};

export type QuickAdd = Pick<Block, 'title' | 'goalId' | 'date' | 'start' | 'duration'>;

/**
 * "Pisanje sutra u 14h 90 min #posao" -> naslov, dan, sat, trajanje i cilj.
 * "14h" je sat, a "2h" trajanje: broj do 6 bez "u" ispred čita se kao trajanje.
 */
export function parseQuickAdd(text: string, goals: Goal[], today: string): QuickAdd {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const kept: string[] = [];
  let goalId: string | null = null;
  let date: string | null = null;
  let start: number | null = null;
  let duration = 60;

  const afterPreposition = () => ['u', 'od'].includes(plain(kept.at(-1) ?? ''));
  const dropPreposition = () => {
    if (afterPreposition()) kept.pop();
  };
  const setDuration = (min: number) => {
    duration = Math.min(720, Math.max(5, Math.round(min)));
  };

  for (let i = 0; i < words.length; i++) {
    const w = plain(words[i]).replace(/[,.;]+$/, '');
    const next = plain(words[i + 1] ?? '').replace(/[,.;]+$/, '');

    if (w.length > 1 && w.startsWith('#')) {
      const goal = goals.find((g) => plain(g.name).replace(/\s/g, '').startsWith(w.slice(1)));
      if (goal) {
        goalId = goal.id;
        continue;
      }
    }

    const relative = { danas: 0, sutra: 1, prekosutra: 2 }[w];
    if (relative !== undefined) {
      date = addDays(today, relative);
      continue;
    }
    if (Object.hasOwn(WEEKDAYS, w)) {
      // Uvek sledeći takav dan, nikad današnji.
      const ahead = (WEEKDAYS[w] - fromKey(today).getDay() + 7) % 7 || 7;
      date = addDays(today, ahead);
      dropPreposition();
      continue;
    }

    const clock = /^(\d|[01]\d|2[0-3]):([0-5]\d)h?$/.exec(w);
    if (clock) {
      start = Number(clock[1]) * 60 + Number(clock[2]);
      dropPreposition();
      continue;
    }

    const joined = /^(\d+(?:[.,]\d+)?)(h|min)$/.exec(w);
    const amount = joined ? joined[1] : /^\d+(?:[.,]\d+)?$/.test(w) ? w : null;
    const unit = joined ? joined[2] : /^(min|minut|minuta)$/.test(next) ? 'min' : /^(h|sat|sata|sati)$/.test(next) ? 'h' : null;
    if (amount && unit) {
      const n = Number(amount.replace(',', '.'));
      const isClock = unit === 'h' && Number.isInteger(n) && n < 24 && (afterPreposition() || (joined !== null && n >= 7));
      if (isClock) {
        start = n * 60;
        dropPreposition();
      } else {
        setDuration(unit === 'h' ? n * 60 : n);
      }
      if (!joined) i++;
      continue;
    }

    kept.push(words[i]);
  }

  if (start !== null) {
    date ??= today;
    duration = Math.min(duration, DAY_MINUTES - start);
  }
  return { title: kept.join(' '), goalId, date, start, duration };
}

// ---------- Raspored ----------

export type Placed = { block: Block; start: number; lane: number; lanes: number };

/** Blokovi koji se preklapaju dele širinu dana, svaki u svojoj traci. */
export function layoutDay(blocks: Block[]): Placed[] {
  const sorted = blocks
    .flatMap((block) => (block.start === null ? [] : [{ block, start: block.start }]))
    .sort((a, b) => a.start - b.start || b.block.duration - a.block.duration);
  const result: Placed[] = [];
  let group: Placed[] = [];
  let laneEnds: number[] = [];

  const closeGroup = () => {
    for (const p of group) p.lanes = laneEnds.length;
    result.push(...group);
    group = [];
    laneEnds = [];
  };

  for (const { block, start } of sorted) {
    if (group.length > 0 && laneEnds.every((end) => end <= start)) closeGroup();
    let lane = laneEnds.findIndex((end) => end <= start);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = start + block.duration;
    group.push({ block, start, lane, lanes: 1 });
  }
  closeGroup();
  return result;
}

// ---------- Fokus ----------

export const elapsedMs = (t: Timer, now: number) => t.banked + (t.startedAt === null ? 0 : Math.max(0, now - t.startedAt));

// ---------- Statistika ----------

export const focusedMinutes = (sessions: Session[], from: string, to: string, goalId?: string) =>
  sessions
    .filter((s) => s.date >= from && s.date <= to && (goalId === undefined || s.goalId === goalId))
    .reduce((sum, s) => sum + s.minutes, 0);

/** Planirano, a još neurađeno vreme od danas do kraja nedelje. */
export const plannedAhead = (blocks: Block[], goalId: string, today: string) =>
  blocks
    .filter((b) => b.goalId === goalId && !b.done && b.date !== null && b.date >= today && b.date <= addDays(mondayOf(today), 6))
    .reduce((sum, b) => sum + b.duration, 0);

export type Status = 'new' | 'on' | 'adjust' | 'off';

/** Ostvareno vreme od početka sezone prema onome što bi do juče trebalo da bude urađeno. */
export function goalStatus(state: State, goal: Goal, today: string): Status {
  const from = goal.created > state.seasonStart ? goal.created : state.seasonStart;
  const seasonEnd = addDays(state.seasonStart, SEASON_WEEKS * 7);
  const days = diffDays(from, today < seasonEnd ? today : seasonEnd);
  if (days < 3) return 'new';
  const expected = (goal.weeklyMinutes * days) / 7;
  const ratio = focusedMinutes(state.sessions, from, today, goal.id) / expected;
  return ratio >= 0.9 ? 'on' : ratio >= 0.6 ? 'adjust' : 'off';
}
