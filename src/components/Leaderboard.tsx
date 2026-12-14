import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { LogOut } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { adoptOnline, tierOf, useRanked } from "@/lib/ranked";

const pad = (n: number) => String(n).padStart(2, "0");
const USER_KEY = ["auth-user"] as const;
const BOARD_KEY = ["leaderboard"] as const;

function GoogleLogo() {
  return (
    <svg aria-hidden="true" width="18" height="18" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
  );
}

/** Online leaderboard: anyone can read it; signed-in players publish their own rating. */
export function Leaderboard() {
  const queryClient = useQueryClient();
  const ranked = useRanked();
  const [name, setName] = useState("");

  const user = useQuery({
    queryKey: USER_KEY,
    queryFn: async () => (await supabase.auth.getUser()).data.user ?? null,
    staleTime: 60_000,
  });
  const uid = user.data?.id;
  const board = useQuery({
    queryKey: BOARD_KEY,
    queryFn: async () => {
      const { data, error } = await supabase.from("ranked_scores").select("user_id, display_name, rating, peak, matches").order("rating", { ascending: false }).limit(50);
      if (error) throw error;
      return data;
    },
  });
  const mine = useQuery({
    queryKey: ["my-score", uid],
    enabled: !!uid,
    queryFn: async () => {
      const { data, error } = await supabase.from("ranked_scores").select("display_name, rating, peak, matches").eq("user_id", uid ?? "").maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const save = useMutation({
    mutationFn: async (displayName: string) => {
      if (!uid) return;
      const { error } = await supabase.from("ranked_scores").upsert({
        user_id: uid, display_name: displayName.trim(), rating: ranked.rating, peak: ranked.peak, matches: ranked.played, updated_at: new Date().toISOString(),
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      await Promise.all([queryClient.invalidateQueries({ queryKey: BOARD_KEY }), queryClient.invalidateQueries({ queryKey: ["my-score", uid] })]);
    },
    onError: () => toast.error("Your rating couldn't be saved online. Check your name is 2–24 characters."),
  });

  const meta = user.data?.user_metadata as Record<string, unknown> | undefined;
  const given = typeof meta?.["full_name"] === "string" ? meta["full_name"] : typeof meta?.["name"] === "string" ? meta["name"] : "";
  const fallbackName = (given.split(" ")[0] ?? "").slice(0, 24).padEnd(2, "·").trim() || "Player";
  const online = mine.data;
  const { mutate, isPending, isError } = save;

  // Keep the online row in step with this device, or take the online rating when another device has played more.
  useEffect(() => {
    if (!uid || !mine.isSuccess || mine.isFetching || isPending || isError || ranked.active) return;
    if (online && online.matches > ranked.played) { adoptOnline(online); return; }
    if (!online || online.rating !== ranked.rating || online.peak !== ranked.peak || online.matches !== ranked.played) mutate(online?.display_name ?? fallbackName);
  }, [uid, mine.isSuccess, mine.isFetching, online, ranked.rating, ranked.peak, ranked.played, ranked.active, isPending, isError, mutate, fallbackName]);
  useEffect(() => { if (online?.display_name) setName(online.display_name); }, [online?.display_name]);

  async function signIn(provider: "google" | "lovable") {
    const result = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
    if (result.error) toast.error("Sign-in didn't complete. Please try again.");
  }
  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await queryClient.invalidateQueries();
  }

  const rows = board.data ?? [];
  return (
    <section className="space-y-4" aria-label="Online leaderboard">
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="hud-label"><span className="hud-dot" /> Online</p>
          <h2 className="mt-1 font-display text-2xl">Leaderboard</h2>
        </div>
        {rows.length > 0 && <span className="hud-label">Top {pad(rows.length)} players</span>}
      </div>

      {uid ? (
        <form className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 rounded-lg border bg-card p-4 sm:flex" onSubmit={(e) => { e.preventDefault(); save.reset(); mutate(name); }}>
          <label className="min-w-0 flex-1 space-y-1.5">
            <span className="hud-label">Your leaderboard name</span>
            <Input value={name} maxLength={24} onChange={(e) => setName(e.target.value)} />
          </label>
          <Button type="submit" variant="outline" disabled={isPending || name.trim().length < 2}>Save name</Button>
          <Button type="button" variant="ghost" className="col-span-full" onClick={signOut}><LogOut className="size-4" /> Sign out</Button>
        </form>
      ) : (
        <div className="space-y-3 rounded-lg border bg-card p-4">
          <p className="text-sm text-muted-foreground">Sign in to put your rating on the leaderboard. Ranked still works without an account.</p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" className="google-btn" disabled={user.isLoading} onClick={() => signIn("google")}><GoogleLogo /> Continue with Google</button>
            <Button type="button" variant="outline" className="h-10" disabled={user.isLoading} onClick={() => signIn("lovable")}><LovableMark className="size-[18px]" /> Continue with Lovable</Button>
          </div>
        </div>
      )}

      <div className="overflow-x-auto rounded-lg border bg-card">
        <table className="w-full text-sm">
          <thead className="text-left text-muted-foreground">
            <tr><th className="p-3">#</th><th className="p-3">Player</th><th className="p-3">Tier</th><th className="p-3">Rating</th><th className="p-3">Matches</th></tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row, i) => (
              <tr key={row.user_id} className="board-row" data-me={row.user_id === uid}>
                <td className="p-3 font-mono text-xs text-muted-foreground">{pad(i + 1)}</td>
                <td className="p-3">{row.display_name}{row.user_id === uid && <span className="hud-label ml-2 text-primary">You</span>}</td>
                <td className="p-3 text-muted-foreground">{tierOf(row.rating)}</td>
                <td className="p-3 tabular-nums">{row.rating}</td>
                <td className="p-3 tabular-nums">{row.matches}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={5} className="p-6 text-center text-muted-foreground">{board.isLoading ? "Loading leaderboard…" : board.isError ? "The leaderboard couldn't be loaded." : "No players yet — be the first."}</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
