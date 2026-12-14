import { getProblem } from "@/lib/problems";
import { bestStreak, type Game } from "@/lib/game";

export type Badge = { id: string; name: string; hint: string; have: number; need: number; earned: boolean };

export function badgesFor(game: Game): Badge[] {
  const solved = Object.keys(game.awarded).filter((id) => (game.awarded[id] ?? 0) > 0);
  const problems = solved.map(getProblem).filter((p) => p !== undefined);
  const contests = new Set(problems.map((p) => p.contest)).size;
  const topics = new Set(problems.flatMap((p) => p.topics)).size;
  const aime = problems.filter((p) => p.contest === "AIME").length;
  const streak = bestStreak(game);
  const rows: [string, string, string, number, number][] = [
    ["first", "First Solve", "Solve your first problem", solved.length, 1],
    ["ten", "Warmed Up", "Solve 10 problems", solved.length, 10],
    ["fifty", "Half Century", "Solve 50 problems", solved.length, 50],
    ["hundred", "Centurion", "Solve 100 problems", solved.length, 100],
    ["five-hundred", "Problem Machine", "Solve 500 problems", solved.length, 500],
    ["combo-5", "Sharp", "5 first-try solves in a row", game.bestCombo, 5],
    ["combo-10", "Flawless", "10 first-try solves in a row", game.bestCombo, 10],
    ["streak-3", "Habit", "Solve on 3 days in a row", streak, 3],
    ["streak-7", "Full Week", "Solve on 7 days in a row", streak, 7],
    ["streak-30", "Residue Class", "Solve on 30 days in a row", streak, 30],
    ["contests", "Full Set", "Solve one from every contest", contests, 4],
    ["topics", "Explorer", "Solve problems in 10 topics", topics, 10],
    ["aime", "AIME Ace", "Solve 10 AIME problems", aime, 10],
  ];
  return rows.map(([id, name, hint, have, need]) => ({ id, name, hint, have: Math.min(have, need), need, earned: have >= need }));
}
