import { Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { Flame, Target, Zap } from "lucide-react";
import { toast } from "sonner";
import { currentStreak, dayKey, getGame, levelInfo, onGain, rankOf, useGame } from "@/lib/game";

const pad = (n: number) => String(n).padStart(2, "0");

/** Sidebar readout: level, points bar, streak and today's goal. */
export function PlayerHud() {
  const game = useGame();
  const info = levelInfo(game.xp);
  const streak = currentStreak(game);
  const today = game.days[dayKey()] ?? 0;
  return (
    <Link to="/progress" className="hud-panel" aria-label={`Level ${info.level} ${info.rank}, ${game.xp} points. Open my progress`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="hud-label"><span className="hud-dot" /> Level {pad(info.level)}</span>
        <span className="hud-label text-primary">{info.rank}</span>
      </div>
      <div className="hud-bar" role="progressbar" aria-valuemin={0} aria-valuemax={info.span} aria-valuenow={info.into} aria-label="Points toward next level">
        <span style={{ width: `${info.percent}%` }} />
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="hud-value">{info.into}<small> / {info.span} XP</small></span>
        <span className="hud-label">{game.xp} total</span>
      </div>
      <div className="hud-split">
        <span className={streak ? "text-foreground" : ""}><Flame className="size-3.5" /> {streak}-day streak</span>
        <span className={today >= game.goal ? "text-success" : ""}><Target className="size-3.5" /> {Math.min(today, game.goal)}/{game.goal} today</span>
      </div>
    </Link>
  );
}

/** Compact readout for the mobile top bar. */
export function PlayerChip() {
  const game = useGame();
  const info = levelInfo(game.xp);
  return (
    <Link to="/progress" className="hud-chip ml-auto" aria-label={`Level ${info.level}, ${game.xp} points`}>
      <span><Zap className="size-3.5 text-primary" /> LV {pad(info.level)}</span>
      <span><Flame className="size-3.5" /> {currentStreak(game)}</span>
    </Link>
  );
}

/** Announces points and level-ups wherever a problem is finished. */
export function GainToasts() {
  useEffect(() => onGain((gain) => {
    if (!getGame().popups) return;
    if (gain.leveledUp) toast.success(`Level ${gain.level} — ${rankOf(gain.level)}`, { description: `+${gain.xp} XP pushed you to a new level.` });
    else if (gain.xp > 0) toast(`+${gain.xp} XP`);
  }), []);
  return null;
}
