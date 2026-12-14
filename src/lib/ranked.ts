import { useSyncExternalStore } from "react";
import { recordResult } from "@/lib/game";
import { getProblem, isAime, PROBLEMS, type Problem } from "@/lib/problems";

/** Timed ranked matches and the personal rating they move. Kept apart from practice progress: a match never uses up practice attempts. */
export type Match = { contest: string; ids: string[]; answers: Record<string, string>; startedAt: number; endsAt: number };
export type MatchResult = {
  at: number; contest: string; ids: string[]; answers: Record<string, string>;
  correct: number; delta: number; rating: number; timedOut: boolean;
};
/** `played` counts every finished match; `history` keeps only the latest ones. */
export type Ranked = { rating: number; peak: number; played: number; active: Match | null; history: MatchResult[] };

const KEY = "modulo-ranked-v1";
export const START_RATING = 1000;
const EMPTY: Ranked = { rating: START_RATING, peak: START_RATING, played: 0, active: null, history: [] };
const restore = (saved: Ranked): Ranked => ({ ...EMPTY, ...saved, played: saved.played ?? saved.history.length });
/** Real contest length and time limit; shorter matches get the same time per problem. */
export const FORMATS: Record<string, { total: number; minutes: number; base: number }> = {
  "AMC 8": { total: 25, minutes: 40, base: 800 },
  "AMC 10": { total: 25, minutes: 75, base: 1100 },
  "AMC 12": { total: 25, minutes: 75, base: 1300 },
  AIME: { total: 15, minutes: 180, base: 1600 },
};
export const SPRINT = 5;
const TIERS: [number, string][] = [[1900, "Master"], [1700, "Diamond"], [1500, "Platinum"], [1300, "Gold"], [1100, "Silver"], [0, "Bronze"]];
export const tierOf = (rating: number) => TIERS.find(([min]) => rating >= min)?.[1] ?? "Bronze";
export const nextTier = (rating: number) => [...TIERS].reverse().find(([min]) => min > rating);

const format = (contest: string) => FORMATS[contest] ?? { total: 25, minutes: 75, base: 1100 };
export const matchMinutes = (contest: string, count: number) => Math.round((format(contest).minutes * count) / format(contest).total);
/** Later problems in harder contests are rated higher. */
export const difficulty = (contest: string, number: number) =>
  format(contest).base + Math.round(((number - 1) / (format(contest).total - 1)) * 600);
const expected = (rating: number, level: number) => 1 / (1 + 10 ** ((level - rating) / 400));
/** Rating change for a match: beating problems rated above you pays more, and one match moves the rating by at most 80. */
export function ratingDelta(rating: number, items: { difficulty: number; correct: boolean }[]): number {
  if (items.length === 0) return 0;
  const sum = items.reduce((total, item) => total + (item.correct ? 1 : 0) - expected(rating, item.difficulty), 0);
  return Math.round((80 / items.length) * sum);
}

const tidy = (answer: string) => (/^\d+$/.test(answer.trim()) ? String(parseInt(answer, 10)) : answer.trim().toUpperCase());
const gradable = (p: Problem) => (isAime(p) ? /^\d{1,3}$/.test(p.answer) : /^[A-E]$/.test(p.answer));
export const isCorrect = (p: Problem, answer: string | undefined) => !!answer && tidy(answer) === tidy(p.answer);

/** One problem from each stretch of the contest, easiest to hardest. */
export function pickProblems(contest: string, count: number): Problem[] {
  const { total } = format(contest);
  const pool = PROBLEMS.filter((p) => p.contest === contest && gradable(p));
  const picked: Problem[] = [];
  for (let i = 0; i < count; i++) {
    const low = Math.floor((i * total) / count) + 1, high = Math.floor(((i + 1) * total) / count);
    const options = pool.filter((p) => p.number >= low && p.number <= high && !picked.includes(p));
    const choice = options[Math.floor(Math.random() * options.length)];
    if (choice) picked.push(choice);
  }
  return picked;
}

let cache: Ranked | null = null;
const listeners = new Set<() => void>();
function valid(data: unknown): data is Ranked {
  const r = data as Ranked | null;
  return !!r && typeof r === "object" && typeof r.rating === "number" && Array.isArray(r.history);
}
function read(): Ranked {
  if (cache) return cache;
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    cache = valid(saved) ? restore(saved) : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache;
}
function write(next: Ranked) {
  cache = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* keep playing in memory */ }
  listeners.forEach((l) => l());
}
export const getRanked = read;
export function setRanked(data: unknown) {
  write(valid(data) ? restore(data) : EMPTY);
}
/** Take over a rating saved online, for a player who has played more matches on another device. */
export function adoptOnline(online: { rating: number; peak: number; matches: number }) {
  write({ ...read(), rating: online.rating, peak: Math.max(online.peak, online.rating), played: online.matches });
}
export function useRanked(): Ranked {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    read,
    () => EMPTY,
  );
}

export function startMatch(contest: string, count: number): Match | null {
  const problems = pickProblems(contest, count);
  if (problems.length === 0) return null;
  const startedAt = Date.now();
  const active: Match = {
    contest, ids: problems.map((p) => p.id), answers: {}, startedAt,
    endsAt: startedAt + matchMinutes(contest, problems.length) * 60_000,
  };
  write({ ...read(), active });
  return active;
}

export function answerMatch(id: string, answer: string) {
  const state = read();
  if (!state.active) return;
  const { [id]: _, ...rest } = state.active.answers;
  write({ ...state, active: { ...state.active, answers: answer ? { ...rest, [id]: answer } : rest } });
}

export function finishMatch(timedOut = false): MatchResult | null {
  const state = read();
  const match = state.active;
  if (!match) return null;
  const items = match.ids.map((id) => {
    const p = getProblem(id);
    return { id, difficulty: difficulty(match.contest, p?.number ?? 1), correct: !!p && isCorrect(p, match.answers[id]) };
  });
  const delta = ratingDelta(state.rating, items);
  const rating = Math.max(0, state.rating + delta);
  const result: MatchResult = {
    at: Date.now(), contest: match.contest, ids: match.ids, answers: match.answers,
    correct: items.filter((i) => i.correct).length, delta: rating - state.rating, rating, timedOut,
  };
  write({ rating, peak: Math.max(state.peak, rating), played: state.played + 1, active: null, history: [result, ...state.history].slice(0, 50) });
  for (const item of items) if (item.correct) recordResult(item.id, 1);
  return result;
}
