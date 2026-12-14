CREATE TABLE public.ranked_scores (
  user_id uuid PRIMARY KEY,
  display_name text NOT NULL CHECK (char_length(btrim(display_name)) BETWEEN 2 AND 24),
  rating integer NOT NULL DEFAULT 1000 CHECK (rating BETWEEN 0 AND 4000),
  peak integer NOT NULL DEFAULT 1000 CHECK (peak BETWEEN 0 AND 4000),
  matches integer NOT NULL DEFAULT 0 CHECK (matches >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ranked_scores_rating_idx ON public.ranked_scores (rating DESC);

GRANT SELECT ON public.ranked_scores TO anon;
GRANT SELECT, INSERT, UPDATE ON public.ranked_scores TO authenticated;
GRANT ALL ON public.ranked_scores TO service_role;

ALTER TABLE public.ranked_scores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view the leaderboard" ON public.ranked_scores
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Players add their own score" ON public.ranked_scores
  FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Players update their own score" ON public.ranked_scores
  FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));