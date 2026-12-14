import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const players = [
  { user_id: "u1", display_name: "Ada", rating: 1540, peak: 1540, matches: 12 },
  { user_id: "u2", display_name: "Bo", rating: 1010, peak: 1100, matches: 3 },
];
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: null } }), signOut: async () => ({}) },
    from: () => ({ select: () => ({ order: () => ({ limit: async () => ({ data: players, error: null }) }) }) }),
  },
}));
vi.mock("@/integrations/lovable", () => ({ lovable: { auth: { signInWithOAuth: async () => ({}) } } }));

import { Leaderboard } from "@/components/Leaderboard";

describe("Players compete on an online leaderboard", () => {
  it("A signed-out visitor sees players listed with their tier and rating, and is invited to sign in", async () => {
    render(<QueryClientProvider client={new QueryClient()}><Leaderboard /></QueryClientProvider>);
    const first = (await screen.findByText("Ada")).closest("tr")!;
    expect(within(first).getByText("Platinum")).toBeInTheDocument();
    expect(within(first).getByText("1540")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeInTheDocument();
  });
});
