import { useEffect, useRef, useState, type PointerEvent } from "react";
import { Check, Lock, Pause, Play } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { dayKey, levelInfo, rankIndex, RANKS, setDailyGoal, setPopups, useGame } from "@/lib/game";

type Vec = [number, number, number];
type Solid = { name: string; points: Vec[]; edges: [number, number][] };
const PHI = (1 + Math.sqrt(5)) / 2;
const SIGNS = [1, -1];
const cyclic = (a: number, b: number, c: number): Vec[] => [[a, b, c], [c, a, b], [b, c, a]];
const cube: Vec[] = SIGNS.flatMap((x) => SIGNS.flatMap((y) => SIGNS.map((z): Vec => [x, y, z])));

/** Unit-radius solid whose edges join every pair of nearest vertices. */
function solid(name: string, raw: Vec[]): Solid {
  const points = raw.map(([x, y, z]): Vec => { const r = Math.hypot(x, y, z); return [x / r, y / r, z / r]; });
  const gap = (i: number, j: number) => { const a = points[i]!, b = points[j]!; return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); };
  const pairs: [number, number][] = [];
  for (let i = 0; i < points.length; i++) for (let j = i + 1; j < points.length; j++) pairs.push([i, j]);
  const shortest = Math.min(...pairs.map(([i, j]) => gap(i, j)));
  return { name, points, edges: pairs.filter(([i, j]) => gap(i, j) < shortest * 1.01) };
}
function join(name: string, a: Solid, b: Solid): Solid {
  const shift = a.points.length;
  return { name, points: [...a.points, ...b.points], edges: [...a.edges, ...b.edges.map(([i, j]): [number, number] => [i + shift, j + shift])] };
}
const ICOSA = solid("Icosahedron", SIGNS.flatMap((s) => SIGNS.flatMap((t) => cyclic(0, s, t * PHI))));
const DODECA = solid("Dodecahedron", [...cube, ...SIGNS.flatMap((s) => SIGNS.flatMap((t) => cyclic(0, s / PHI, t * PHI)))]);
/** One solid per rank, in the order of RANKS. */
const SOLIDS: Solid[] = [
  solid("Tetrahedron", [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]]),
  solid("Cube", cube),
  solid("Octahedron", SIGNS.flatMap((s) => cyclic(s, 0, 0))),
  DODECA,
  ICOSA,
  join("Icosahedron–dodecahedron compound", ICOSA, DODECA),
];

const pad = (n: number) => String(n).padStart(2, "0");
const fix = (n: number) => Number(n.toFixed(3));

function Wireframe({ shape, yaw, pitch }: { shape: Solid; yaw: number; pitch: number }) {
  const [cy, sy, cx, sx] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
  const seen = shape.points.map(([x, y, z]) => {
    const x1 = x * cy + z * sy, z1 = z * cy - x * sy;
    const y2 = y * cx - z1 * sx, z2 = z1 * cx + y * sx;
    const zoom = 3 / (3 - z2);
    return { x: fix(x1 * zoom), y: fix(-y2 * zoom), z: z2 };
  });
  return (
    <g stroke="currentColor" fill="currentColor" strokeLinecap="round">
      {shape.edges.map(([i, j]) => {
        const a = seen[i]!, b = seen[j]!;
        return <line key={`${i}-${j}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} strokeWidth={0.018} opacity={fix(0.25 + 0.75 * ((a.z + b.z) / 2 + 1) / 2)} />;
      })}
      {seen.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={0.028} stroke="none" opacity={fix(0.3 + 0.7 * (p.z + 1) / 2)} />)}
    </g>
  );
}

/** Draggable 3D emblem for each rank, with the rank ladder beside it. */
export function RankStudio() {
  const game = useGame();
  const info = levelInfo(game.xp);
  const mine = rankIndex(info.level);
  const [picked, setPicked] = useState<number | null>(null);
  const [spin, setSpin] = useState(true);
  const [angle, setAngle] = useState({ yaw: 0.6, pitch: 0.45 });
  const drag = useRef<{ x: number; y: number } | null>(null);
  const shown = picked ?? mine;
  const shape = SOLIDS[shown] ?? SOLIDS[0]!;
  const rank = RANKS[shown] ?? RANKS[0]!;
  const unlocked = shown <= mine;

  useEffect(() => {
    if (!spin || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0, last = performance.now();
    const tick = (now: number) => {
      if (!drag.current) setAngle((a) => ({ ...a, yaw: a.yaw + (now - last) * 0.0005 }));
      last = now;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [spin]);

  const move = (e: PointerEvent<SVGSVGElement>) => {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.x, dy = e.clientY - drag.current.y;
    drag.current = { x: e.clientX, y: e.clientY };
    setAngle((a) => ({ yaw: a.yaw + dx * 0.01, pitch: Math.max(-1.5, Math.min(1.5, a.pitch + dy * 0.01)) }));
  };

  return (
    <section className="studio" aria-label="Rank emblems">
      <div className="studio-view">
        <svg
          viewBox="-1.7 -1.7 3.4 3.4"
          role="img"
          aria-label={`${rank.name} emblem: a rotating ${shape.name.toLowerCase()}`}
          className={unlocked ? "text-primary" : "text-muted-foreground"}
          onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={move}
          onPointerUp={() => { drag.current = null; }}
          onPointerCancel={() => { drag.current = null; }}
        >
          <Wireframe shape={shape} yaw={angle.yaw} pitch={angle.pitch} />
        </svg>
        <div className="pointer-events-none absolute left-4 top-4 flex flex-col items-start gap-2">
          <p className="hud-label"><span className="hud-dot" /> Rank emblem / {pad(shown + 1)}</p>
          <p className="hud-label normal-case tracking-wider">{shape.name} · {shape.points.length} vertices · {shape.edges.length} edges</p>
        </div>
        <button type="button" className="icon-btn absolute right-3 top-3" aria-pressed={spin} aria-label={spin ? "Pause spin" : "Spin emblem"} onClick={() => setSpin(!spin)}>
          {spin ? <Pause className="size-4" /> : <Play className="size-4" />}
        </button>
        <p className="hud-label pointer-events-none absolute bottom-4 left-4">Drag to orbit</p>
        <p className="hud-label pointer-events-none absolute bottom-4 right-4">{unlocked ? (shown === mine ? "Your rank" : "Unlocked") : `Unlocks at level ${pad(rank.level)}`}</p>
      </div>
      <div className="studio-side">
        <div className="mb-2 flex items-baseline justify-between">
          <p className="hud-label">Rank ladder</p>
          <p className="hud-label text-primary">Level {pad(info.level)}</p>
        </div>
        {RANKS.map((r, i) => (
          <button key={r.name} type="button" className="rank-row" aria-pressed={i === shown} onClick={() => setPicked(i)}>
            <span className={`hud-label ${i <= mine ? "text-primary" : ""}`}>{pad(i + 1)}</span>
            <span className="min-w-0 flex-1">
              <strong className={i <= mine ? "" : "text-muted-foreground"}>{r.name}</strong>
              <span className="hud-label mt-1">Level {pad(r.level)}</span>
            </span>
            {i <= mine ? <Check className="size-3.5 shrink-0 text-primary" /> : <Lock className="size-3.5 shrink-0 text-muted-foreground" />}
          </button>
        ))}
      </div>
    </section>
  );
}

/** Today's goal with its slider and the pop-up switch. */
export function GoalControl() {
  const game = useGame();
  const today = game.days[dayKey()] ?? 0;
  return (
    <div className="space-y-4">
      <div>
        <p className="hud-label">Today&apos;s goal</p>
        <p className="hud-value mt-2">{Math.min(today, game.goal)}<small> / {game.goal} {game.goal === 1 ? "solve" : "solves"}</small></p>
        <div className="hud-bar mt-3"><span style={{ width: `${Math.min(100, (today / game.goal) * 100)}%` }} /></div>
      </div>
      <div>
        <label htmlFor="daily-goal" className="hud-label">Daily goal</label>
        <input id="daily-goal" type="range" min={1} max={10} step={1} value={game.goal} onChange={(e) => setDailyGoal(Number(e.target.value))} className="mt-2 block w-full accent-primary" />
        <div className="flex justify-between"><span className="hud-label">1 solve</span><span className="hud-label">10 solves</span></div>
      </div>
      <label className="flex items-center justify-between gap-3 text-sm">
        XP pop-ups
        <Switch checked={game.popups} onCheckedChange={setPopups} aria-label="XP pop-ups" />
      </label>
    </div>
  );
}

/** Three numbered steps to finish each day. */
export function DailyPath() {
  const game = useGame();
  const today = game.days[dayKey()] ?? 0;
  const firsts = game.firsts[dayKey()] ?? 0;
  const steps = [
    { kicker: "Warm up", title: "Solve one.", text: "Finish any problem today to keep your streak alive.", have: today, need: 1 },
    { kicker: "Goal", title: "Hit your goal.", text: `Solve ${game.goal} problem${game.goal === 1 ? "" : "s"} today.`, have: today, need: game.goal },
    { kicker: "Sharp", title: "First try.", text: "Solve a new problem on your first attempt today.", have: firsts, need: 1 },
  ];
  const complete = steps.filter((s) => s.have >= s.need).length;
  return (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="hud-label">Today&apos;s path</p>
          <h2 className="mt-1 font-display text-2xl">From warm-up to streak.</h2>
        </div>
        <span className="hud-label">{pad(complete)} / {pad(steps.length)} complete</span>
      </div>
      <div className="path-grid">
        {steps.map((s, i) => {
          const done = s.have >= s.need;
          return (
            <div key={s.kicker} className="path-card" data-done={done}>
              <div className="flex items-center justify-between">
                <span className="hud-label"><span className={done ? "text-success" : "text-primary"}>{pad(i + 1)}</span> / {s.kicker}</span>
                {done && <Check className="size-4 text-success" />}
              </div>
              <h3>{s.title}</h3>
              <p className="text-xs leading-relaxed text-muted-foreground">{s.text}</p>
              <div className="mt-auto flex items-center gap-2 pt-2">
                <div className="hud-bar flex-1"><span style={{ width: `${Math.min(100, (s.have / s.need) * 100)}%` }} /></div>
                <span className="hud-label">{Math.min(s.have, s.need)}/{s.need}</span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
