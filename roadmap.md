# Topic Drills workspace
- [x] Add saved, deterministic topic practice conversations with AMC/AIME answer controls.
- [x] Match the reference layout with topic navigation, progress, and difficulty-ordered named tiles.
- [x] Verify answering, history restoration, and topic separation.

# Navigation
- [x] Make Topic Drills the default home page (random topic on every visit).
- [x] Move Contest Practice to its own sidebar page at /contests.
- [x] Verify sidebar highlighting, home redirect, and contest-chip random draw.

# Missing answers
- [x] Repair answer keys erased during solution backfill and prevent blank overwrites.
- [x] Verify restored answers with on-page solutions and resume both download tracks.

# Safe scraping
- [x] Resume both tracks with validation that keeps unverified answers out of practice and preserves them for repair.
- [x] Verify answer protection and confirm both processes are running (16 tests passed; both fetch processes confirmed).

# Random Math solution source
- [x] Inspect Random Math pages and compare retrieval with the existing source: direct browser access, no archive.
- [x] Build a local solutions-only AMC 10 scraper with identity/TeX validation and 19 passing safeguard tests.
- [x] Run a bounded live trial: 38 of 52 solutions saved in 54 seconds; 14 diagram-containing solutions skipped safely. Verified all non-solution fields unchanged. Preview completion controls did not respond in automated browser checks, so on-page display remains unverified.

# All-contest Random Math backfill
- [x] Extend the safe downloader to all supported contest identities (14 safeguard tests passed).
- [x] Start the full missing-solution pass across AMC 8, AMC 10, AMC 12, and AIME; verify initial saves preserve questions, answers, and existing solutions. The temporary workspace download is not guaranteed to survive a workspace restart; completion is not yet confirmed.

# Solution diagrams
- [x] Save Random Math solution diagrams as project assets and preserve their position in worked solutions.
- [x] Verify diagrams render after completion and restart all-contest missing-solution downloads. Verified AMC 10B 2007 #18 with a loaded 500×489 diagram; 13 safeguard tests passed. Full download completion remains subject to source availability and workspace lifetime.

# Game layer
- [x] Points, levels, daily streak, daily goal, combo and badges in the Modulo theme with dashboard-style panels (6 requirement tests pass; checked in preview).
- [x] Add the rest of the example's ideas without removing anything: draggable 3D rank emblem with rank ladder, daily goal slider and pop-up switch, numbered daily path.

# Ranked mode
- [x] Timed ranked matches with a rating and tiers (Ranked page, sidebar entry).
- [x] Online leaderboard against other players: Lovable Cloud on, Google and Lovable sign-in, ratings saved online, leaderboard on the Ranked page. Access rules tested; a real sign-in was not exercised. Ratings are computed in the browser, so they are not cheat-proof.
