import { useSyncExternalStore } from "react";

/** Points, levels, streak and combo. Kept apart from progress so retrying a problem never loses or re-awards points. */
export type Game = {
  xp: number;
  /** Points already paid out per problem; a retry only pays the difference to a better result. */
  awarded: Record<string, number>;
  /** Solves per local day (YYYY-MM-DD). */
  days: Record<string, number>;
  /** First-try solves per local day. */
  firsts: Record<string, number>;
  combo: number;
  bestCombo: number;
  /** Solves the player aims for each day, 1–10. */
  goal: number;
  /** Whether points pop up after a solve. */
  popups: boolean;
};
export type Gain = { id: string; xp: number; level: number; leveledUp: boolean };

const KEY = "modulo-game-v1";
const PROGRESS_KEY = "modulo-progress-v1";
export const DAILY_GOAL = 3;
const EMPTY: Game = { xp: 0, awarded: {}, days: {}, firsts: {}, combo: 0, bestCombo: 0, goal: DAILY_GOAL, popups: true };
const ATTEMPT_SHARE = [1, 0.6, 0.3];
let cache: Game | null = null;
const listeners = new Set<() => void>();
const gainListeners = new Set<(gain: Gain) => void>();

export const basePoints = (id: string) =>
  id.startsWith("aime") ? 25 : id.startsWith("amc12") ? 20 : id.startsWith("amc10") ? 15 : 10;
export const pointsFor = (id: string, attempt: number) =>
  Math.round(basePoints(id) * (ATTEMPT_SHARE[attempt - 1] ?? 0.3));

/** Total points needed to reach a level: 0, 50, 150, 300, 500… */
export const levelStart = (level: number) => 25 * level * (level - 1);
export const levelOf = (xp: number) => Math.floor((1 + Math.sqrt(1 + (4 * Math.max(0, xp)) / 25)) / 2);
/** Rank names and the level each one starts at, lowest first. */
export const RANKS: readonly { level: number; name: string }[] = [
  { level: 1, name: "Counter" }, { level: 3, name: "Solver" }, { level: 6, name: "Prover" },
  { level: 10, name: "Olympian" }, { level: 15, name: "Theorist" }, { level: 20, name: "Grandmaster" },
];
export const rankIndex = (level: number) => Math.max(0, RANKS.filter((r) => level >= r.level).length - 1);
export const rankOf = (level: number) => RANKS[rankIndex(level)]?.name ?? "Counter";

export function levelInfo(xp: number) {
  const level = levelOf(xp);
  const start = levelStart(level);
  const span = levelStart(level + 1) - start;
  return { level, rank: rankOf(level), into: xp - start, span, percent: Math.round(((xp - start) / span) * 100) };
}

export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const shift = (key: string, by: number) => {
  const [y = 0, m = 1, d = 1] = key.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d + by));
};

/** Consecutive days with a solve, ending today (or yesterday, so a streak survives until midnight). */
export function currentStreak(game: Game, today = dayKey()): number {
  let day = game.days[today] ? today : shift(today, -1);
  let n = 0;
  while (game.days[day]) { n++; day = shift(day, -1); }
  return n;
}
export function bestStreak(game: Game): number {
  let best = 0;
  for (const day of Object.keys(game.days)) {
    if (game.days[shift(day, -1)]) continue;
    let n = 0;
    for (let d = day; game.days[d]; d = shift(d, 1)) n++;
    best = Math.max(best, n);
  }
  return best;
}

function valid(data: unknown): data is Game {
  const g = data as Game | null;
  return !!g && typeof g === "object" && typeof g.xp === "number" && typeof g.awarded === "object" && !!g.awarded && typeof g.days === "object" && !!g.days;
}

/** Rebuild points from saved progress, for people who practised before points existed or import an older file. */
export function fromProgress(progress: unknown): Game {
  const game: Game = { ...EMPTY, awarded: {}, days: {}, firsts: {} };
  if (!progress || typeof progress !== "object") return game;
  for (const [id, entry] of Object.entries(progress as Record<string, { attempts?: unknown[]; status?: string }>)) {
    if (entry?.status !== "solved" || !Array.isArray(entry.attempts)) continue;
    const xp = pointsFor(id, entry.attempts.length);
    game.awarded[id] = xp;
    game.xp += xp;
  }
  return game;
}

function read(): Game {
  if (cache) return cache;
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    cache = valid(saved)
      ? { ...EMPTY, ...saved }
      : fromProgress(JSON.parse(localStorage.getItem(PROGRESS_KEY) ?? "{}"));
  } catch {
    cache = { ...EMPTY };
  }
  return cache;
}
function write(next: Game) {
  cache = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* keep playing in memory */ }
  listeners.forEach((l) => l());
}

export const getGame = read;
export function setGame(data: unknown, progress?: unknown) {
  write(valid(data) ? { ...EMPTY, ...data } : fromProgress(progress));
}
export function setDailyGoal(goal: number) {
  write({ ...read(), goal: Math.min(10, Math.max(1, Math.round(goal) || DAILY_GOAL)) });
}
export function setPopups(popups: boolean) {
  write({ ...read(), popups });
}
export function useGame(): Game {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    read,
    () => EMPTY,
  );
}
export function onGain(listener: (gain: Gain) => void) {
  gainListeners.add(listener);
  return () => { gainListeners.delete(listener); };
}

/** Called once per finished problem. `attempt` is the try it was solved on, or 0 when it was not solved. */
export function recordResult(id: string, attempt: number): Gain {
  const game = read();
  const before = levelOf(game.xp);
  if (attempt < 1) {
    write({ ...game, combo: 0 });
    return { id, xp: 0, level: before, leveledUp: false };
  }
  const paid = game.awarded[id] ?? 0;
  const xp = Math.max(0, pointsFor(id, attempt) - paid);
  const fresh = paid === 0;
  const combo = !fresh ? game.combo : attempt === 1 ? game.combo + 1 : 0;
  const today = dayKey();
  const next: Game = {
    ...game,
    xp: game.xp + xp,
    awarded: { ...game.awarded, [id]: paid + xp },
    days: fresh ? { ...game.days, [today]: (game.days[today] ?? 0) + 1 } : game.days,
    firsts: fresh && attempt === 1 ? { ...game.firsts, [today]: (game.firsts[today] ?? 0) + 1 } : game.firsts,
    combo,
    bestCombo: Math.max(game.bestCombo, combo),
  };
  write(next);
  const level = levelOf(next.xp);
  const gain: Gain = { id, xp, level, leveledUp: level > before };
  gainListeners.forEach((l) => l(gain));
  return gain;
}
