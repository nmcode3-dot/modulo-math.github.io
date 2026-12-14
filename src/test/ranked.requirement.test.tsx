import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RankedArena } from "@/components/RankedArena";
import { getProblem } from "@/lib/problems";
import { getRanked, setRanked } from "@/lib/ranked";
import { setGame } from "@/lib/game";

beforeEach(() => {
  localStorage.clear();
  setRanked(null);
  setGame(null, {});
});
afterEach(() => vi.useRealTimers());

function playSprint(pick: (correct: string) => string | null) {
  render(<RankedArena />);
  fireEvent.click(screen.getByRole("button", { name: /Start ranked match/ }));
  const ids = getRanked().active?.ids ?? [];
  ids.forEach((id, i) => {
    const letter = pick(getProblem(id)?.answer ?? "A");
    if (letter) fireEvent.click(screen.getByRole("button", { name: `Answer ${letter}` }));
    if (i < ids.length - 1) fireEvent.click(screen.getByRole("button", { name: /Next/ }));
  });
  fireEvent.click(screen.getByRole("button", { name: /Finish match/ }));
  return ids;
}

describe("Ranked matches are timed and move a rating up or down", () => {
  it("A player starting an AMC 8 sprint gets 5 problems and 8 minutes on the clock", () => {
    render(<RankedArena />);
    fireEvent.click(screen.getByRole("button", { name: /Start ranked match/ }));
    expect(getRanked().active?.ids).toHaveLength(5);
    expect(screen.getByRole("timer")).toHaveTextContent("08:00");
  });

  it("A player rated 1000 who answers every sprint problem correctly gains rating", () => {
    playSprint((correct) => correct);
    expect(screen.getByText(/^\+\d+ rating$/)).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();
    expect(getRanked().rating).toBeGreaterThan(1000);
  });

  it("A player rated 1000 who answers every sprint problem wrong loses rating", () => {
    playSprint((correct) => (correct === "A" ? "B" : "A"));
    expect(screen.getByText(/^−\d+ rating$/)).toBeInTheDocument();
    expect(getRanked().rating).toBeLessThan(1000);
  });

  it("A player is not told whether an answer is right until the match ends", () => {
    render(<RankedArena />);
    fireEvent.click(screen.getByRole("button", { name: /Start ranked match/ }));
    fireEvent.click(screen.getByRole("button", { name: "Answer A" }));
    expect(screen.queryByText(/correct|incorrect/i)).not.toBeInTheDocument();
  });

  it("A match ends by itself and is scored when the 8 minutes run out", () => {
    vi.useFakeTimers();
    render(<RankedArena />);
    fireEvent.click(screen.getByRole("button", { name: /Start ranked match/ }));
    act(() => { vi.advanceTimersByTime(8 * 60_000 + 1000); });
    expect(screen.getByText("Time's up.")).toBeInTheDocument();
    expect(getRanked().active).toBeNull();
  });
});
