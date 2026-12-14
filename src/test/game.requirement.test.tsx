import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DailyPath, GoalControl } from "@/components/GameStudio";
import { ProblemView } from "@/components/ProblemView";
import { currentStreak, getGame, levelOf, setGame } from "@/lib/game";
import { submitAnswer } from "@/lib/progress";
import type { Problem } from "@/lib/problems";

const amc8: Problem = {
  id: "amc8-test-1", contest: "AMC 8", year: 2020, version: "", number: 1,
  statementLatex: "What is 1 + 1?", choices: ["1", "2", "3", "4", "5"], answer: "B",
  solutionUrl: "https://example.com", topics: [],
};
const choice = (letter: string) => screen.getByRole("button", { name: new RegExp(`^\\(${letter}\\)`) });

beforeEach(() => {
  localStorage.clear();
  setGame(null, {});
});
afterEach(() => vi.useRealTimers());

describe("Solving problems earns points, levels and a daily streak", () => {
  it("A player who solves an AMC 8 problem on the first try sees +10 XP", () => {
    render(<ProblemView problem={amc8} />);
    fireEvent.click(choice("B"));
    expect(screen.getByText("+10 XP")).toBeInTheDocument();
  });

  it("A player who solves an AMC 8 problem on the second try sees +6 XP", () => {
    render(<ProblemView problem={{ ...amc8, id: "amc8-test-2" }} />);
    fireEvent.click(choice("A"));
    fireEvent.click(choice("B"));
    expect(screen.getByText("+6 XP")).toBeInTheDocument();
  });

  it("A player who retries a problem they already solved first try earns no extra points", () => {
    render(<ProblemView problem={{ ...amc8, id: "amc8-test-3" }} />);
    fireEvent.click(choice("B"));
    fireEvent.click(screen.getByRole("button", { name: /Retry problem/ }));
    fireEvent.click(choice("B"));
    expect(getGame().xp).toBe(10);
  });

  it("A player who runs out of attempts earns no points", () => {
    render(<ProblemView problem={{ ...amc8, id: "amc8-test-4" }} />);
    for (const letter of ["A", "C", "D"]) fireEvent.click(choice(letter));
    expect(getGame().xp).toBe(0);
  });

  it("A player who solves two AIME problems first try reaches level 2 with 50 XP", () => {
    submitAnswer("aime-test-1", "7", "007");
    submitAnswer("aime-test-2", "12", "012");
    expect(getGame().xp).toBe(50);
    expect(levelOf(getGame().xp)).toBe(2);
  });

  it("A player who solves on two days in a row has a 2-day streak, and loses it after a missed day", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 10, 12));
    submitAnswer("amc8-test-5", "A", "A");
    vi.setSystemTime(new Date(2026, 0, 11, 12));
    submitAnswer("amc8-test-6", "A", "A");
    expect(currentStreak(getGame())).toBe(2);
    vi.setSystemTime(new Date(2026, 0, 13, 12));
    expect(currentStreak(getGame())).toBe(0);
  });

  it("A player who sets the daily goal to 5 sees today's goal as 0 / 5 solves", () => {
    render(<GoalControl />);
    fireEvent.change(screen.getByLabelText("Daily goal"), { target: { value: "5" } });
    expect(screen.getByText(/\/ 5 solves/)).toBeInTheDocument();
  });

  it("A player who solves one problem first try completes two of today's three steps with a goal of 3", () => {
    submitAnswer("amc8-test-7", "A", "A");
    render(<DailyPath />);
    expect(screen.getByText("02 / 03 complete")).toBeInTheDocument();
  });
});
