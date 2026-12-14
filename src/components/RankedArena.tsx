import { useEffect, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Flag, Swords, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Latex } from "@/components/Latex";
import { CONTESTS, getProblem, isAime, label, type Problem } from "@/lib/problems";
import {
  answerMatch, finishMatch, FORMATS, isCorrect, matchMinutes, nextTier, SPRINT, startMatch, tierOf, useRanked,
  type Match, type MatchResult,
} from "@/lib/ranked";

const LETTERS = ["A", "B", "C", "D", "E"];
const pad = (n: number) => String(n).padStart(2, "0");
const signed = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(n)}`;
function clock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`;
}

/** Ranked mode: lobby, timed match, then the result. */
export function RankedArena() {
  const ranked = useRanked();
  const [result, setResult] = useState<MatchResult | null>(null);
  if (ranked.active) return <MatchView match={ranked.active} onDone={setResult} />;
  if (result) return <ResultView result={result} onClose={() => setResult(null)} />;
  return <Lobby />;
}

function Lobby() {
  const ranked = useRanked();
  const [contest, setContest] = useState<string>("AMC 8");
  const [full, setFull] = useState(false);
  const total = FORMATS[contest]?.total ?? 25;
  const count = full ? total : SPRINT;
  const wins = ranked.history.filter((m) => m.delta > 0).length;
  const next = nextTier(ranked.rating);
  return (
    <div className="space-y-10">
      <div>
        <p className="hud-label"><span className="hud-dot" /> Ranked</p>
        <h1 className="mt-2 font-display text-4xl">Beat the clock.</h1>
      </div>

      <section className="hud-board" aria-label="Rating and match setup">
        <div className="hud-board-main">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="hud-label">Rating / {tierOf(ranked.rating)}</p>
              <p className="mt-2 font-display text-6xl leading-none tabular-nums">{ranked.rating}</p>
            </div>
            <p className="hud-label">{next ? `${next[0] - ranked.rating} to ${next[1]}` : "Top tier"}</p>
          </div>
          <div className="hud-readouts">
            <div><strong>{ranked.peak}</strong><span className="hud-label mt-1.5">Peak rating</span></div>
            <div><strong>{ranked.played}</strong><span className="hud-label mt-1.5">Matches</span></div>
            <div><strong>{wins}</strong><span className="hud-label mt-1.5">Rating gains</span></div>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            One answer per problem, no feedback until the match ends. Solving problems rated above you gains the most; a match moves your rating by at most 80. Correct answers also earn XP.
          </p>
        </div>
        <div className="hud-board-side">
          <div className="space-y-2">
            <p className="hud-label">Contest</p>
            <div className="flex flex-wrap gap-2">
              {CONTESTS.map((c) => (
                <button key={c} type="button" aria-pressed={contest === c} onClick={() => setContest(c)} className={`chip ${contest === c ? "chip-active" : ""}`}>{c}</button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <p className="hud-label">Length</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" aria-pressed={!full} onClick={() => setFull(false)} className={`chip ${full ? "" : "chip-active"}`}>Sprint · {SPRINT}</button>
              <button type="button" aria-pressed={full} onClick={() => setFull(true)} className={`chip ${full ? "chip-active" : ""}`}>Full · {total}</button>
            </div>
          </div>
          <p className="hud-value">{matchMinutes(contest, count)}<small> min / {count} problems</small></p>
          <Button size="lg" className="w-full" onClick={() => startMatch(contest, count)}><Swords className="size-4" /> Start ranked match</Button>
        </div>
      </section>

      {ranked.history.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-display text-2xl">Recent matches</h2>
          <div className="overflow-x-auto rounded-lg border bg-card">
            <table className="w-full text-sm">
              <thead className="text-left text-muted-foreground">
                <tr><th className="p-3">Contest</th><th className="p-3">Score</th><th className="p-3">Change</th><th className="p-3">Rating</th></tr>
              </thead>
              <tbody className="divide-y divide-border">
                {ranked.history.slice(0, 8).map((m) => (
                  <tr key={m.at}>
                    <td className="p-3 font-medium">{m.contest}</td>
                    <td className="p-3 tabular-nums">{m.correct}/{m.ids.length}</td>
                    <td className={`p-3 tabular-nums ${m.delta >= 0 ? "text-success" : "text-destructive"}`}>{signed(m.delta)}</td>
                    <td className="p-3 tabular-nums">{m.rating}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

function MatchView({ match, onDone }: { match: Match; onDone: (result: MatchResult | null) => void }) {
  const [now, setNow] = useState(() => Date.now());
  const [index, setIndex] = useState(0);
  const left = match.endsAt - now;
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (left <= 0) onDone(finishMatch(true));
  }, [left, onDone]);

  const id = match.ids[index] ?? match.ids[0] ?? "";
  const problem = getProblem(id);
  const given = match.answers[id] ?? "";
  const answered = match.ids.filter((x) => match.answers[x]).length;
  const span = match.endsAt - match.startedAt;
  if (!problem) return null;

  return (
    <div className="space-y-6">
      <div className="match-bar">
        <div>
          <p className="hud-label"><span className="hud-dot" /> {match.contest} ranked / {pad(index + 1)} of {pad(match.ids.length)}</p>
          <p role="timer" aria-label="Time left" className={`match-clock ${left < 60_000 ? "text-destructive" : ""}`}>{clock(left)}</p>
        </div>
        <Button variant="outline" onClick={() => onDone(finishMatch())}><Flag className="size-4" /> Finish match</Button>
        <div className="hud-bar col-span-full"><span style={{ width: `${Math.max(0, Math.min(100, (left / span) * 100))}%` }} /></div>
      </div>

      <div className="flex flex-wrap gap-1.5" aria-label="Problems in this match">
        {match.ids.map((x, i) => (
          <button key={x} type="button" aria-label={`Problem ${i + 1}${match.answers[x] ? ", answered" : ""}`} aria-current={i === index ? "step" : undefined} data-answered={!!match.answers[x]} onClick={() => setIndex(i)} className="match-dot">{i + 1}</button>
        ))}
      </div>

      <div className="problem-card">
        <Latex className="text-lg leading-relaxed">{problem.statementLatex}</Latex>
      </div>

      {isAime(problem) ? (
        <Input aria-label="Your answer" inputMode="numeric" maxLength={3} placeholder="000–999" value={given} onChange={(e) => answerMatch(id, e.target.value.replace(/\D/g, ""))} className="max-w-40 text-lg" />
      ) : (
        <div className="grid gap-2 sm:grid-cols-5">
          {LETTERS.map((letter, i) => (
            <button key={letter} type="button" aria-label={`Answer ${letter}`} aria-pressed={given === letter} onClick={() => answerMatch(id, given === letter ? "" : letter)} className={`choice-btn ${given === letter ? "choice-picked" : ""}`}>
              <span className="shrink-0 font-semibold">({letter})</span>{" "}
              {problem.choices[i] && <Latex wrap className="min-w-0">{problem.choices[i]}</Latex>}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
        <Button variant="outline" disabled={index === 0} onClick={() => setIndex(index - 1)}><ChevronLeft className="size-4" /> Previous</Button>
        <span className="hud-label">{answered} / {match.ids.length} answered</span>
        <Button disabled={index === match.ids.length - 1} onClick={() => setIndex(index + 1)}>Next <ChevronRight className="size-4" /></Button>
      </div>
    </div>
  );
}

function ResultView({ result, onClose }: { result: MatchResult; onClose: () => void }) {
  const problems = result.ids.map(getProblem).filter((p): p is Problem => p !== undefined);
  return (
    <div className="space-y-8">
      <div>
        <p className="hud-label"><span className="hud-dot" /> {result.contest} ranked / result</p>
        <h1 className="mt-2 font-display text-4xl">{result.timedOut ? "Time's up." : result.delta >= 0 ? "Rating up." : "Rating down."}</h1>
      </div>
      <section className="hud-board" aria-label="Match result">
        <div className="hud-board-main">
          <p className="hud-label">New rating / {tierOf(result.rating)}</p>
          <p className="font-display text-6xl leading-none tabular-nums">{result.rating}</p>
          <p className={`xp-chip ${result.delta >= 0 ? "text-success" : "text-destructive"}`}>{signed(result.delta)} rating</p>
        </div>
        <div className="hud-board-side">
          <p className="hud-label">Score</p>
          <p className="hud-value">{result.correct}<small> / {result.ids.length} correct</small></p>
          <Button className="w-full" onClick={onClose}>Back to ranked</Button>
        </div>
      </section>
      <section className="space-y-3">
        <h2 className="font-display text-2xl">Answers</h2>
        <ul className="divide-y divide-border rounded-lg border bg-card text-sm">
          {problems.map((p, i) => {
            const mine = result.answers[p.id];
            const right = isCorrect(p, mine);
            return (
              <li key={p.id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-3">
                <span className="hud-label">{pad(i + 1)}</span>
                <span className="min-w-0 truncate font-medium">{label(p)}</span>
                <span className={`inline-flex items-center gap-1.5 ${right ? "text-success" : "text-destructive"}`}>
                  {right ? <Check className="size-4" /> : <X className="size-4" />}
                  {mine ? `You: ${mine}` : "Blank"}{!right && ` · Answer: ${isAime(p) ? p.answer.padStart(3, "0") : p.answer}`}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
