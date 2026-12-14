import { createFileRoute } from "@tanstack/react-router";
import { Leaderboard } from "@/components/Leaderboard";
import { RankedArena } from "@/components/RankedArena";
import { useRanked } from "@/lib/ranked";

export const Route = createFileRoute("/ranked")({
  head: () => ({
    meta: [
      { title: "Ranked — Modulo" },
      { name: "description", content: "Timed AMC and AIME matches that move your rating up or down." },
      { property: "og:title", content: "Ranked — Modulo" },
      { property: "og:description", content: "Race the clock on competition math and climb the tiers." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: RankedPage,
});

function RankedPage() {
  const inMatch = useRanked().active !== null;
  return (
    <div className="space-y-10">
      <RankedArena />
      {!inMatch && <Leaderboard />}
    </div>
  );
}
