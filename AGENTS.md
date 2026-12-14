<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Problems are static JSON in src/data loaded via import.meta.glob, and practice progress, points and ranked history live in localStorage; Lovable Cloud is used only for sign-in and the ranked leaderboard — the user wants everything else to work without an account.
- Normalize source-specific math commands in the shared Latex rendering path and render display-only environments as display math; preserve unsupported notation in a neutral fallback so both practice views avoid red parser diagnostics without changing saved problems.
- Topic keywords live in src/data/topic-tags.json and are applied both by scripts/scrape.ts and at app load, so manual edits take effect without re-scraping.
- Topic practice uses a client-only deterministic transcript per topic, storing problem snapshots and replies separately from shared progress so history stays reviewable without AI or server dependencies.
- Scraper answer keys are validated through scripts/answer-keys.ts and merged without overwriting a valid saved answer with a missing key; solution backfills must preserve grading data.
- Scraper writes only validated, gradable rows to app data atomically; incomplete rows stay in per-contest pending files for repair, and parallel tracks use separate error and coverage reports.
- Strict solution backfills use --solutions-only to visit saved problem URLs without index or answer-key requests and change only solutionLatex; this isolates solution work from grading and topic changes.
- Random Math backfills run locally in a separate contest-selectable browser script, validate exact problem identity and original TeX, and change only missing solutionLatex; this prevents alternate-source downloads from changing grading or topic data.
- Random Math solution figures are rasterized from loaded source images, uploaded through lovable-assets with pointers in src/assets/solution-diagrams, and embedded using the shared Latex image tokens; every diagram must succeed before saving its solution.
- Points, levels, streak and combo live in their own localStorage store (src/lib/game.ts), fed only by progress.ts when a problem finishes; badges are derived, never stored — retries must not lose or re-award points.
- Ranked mode keeps its own localStorage store (src/lib/ranked.ts) separate from practice progress; a match never spends practice attempts, and correct answers feed points through game.ts.
- The leaderboard (ranked_scores, public read, owner-only write) is published from the browser by src/components/Leaderboard.tsx, kept out of RankedArena so matches work signed out and offline.
