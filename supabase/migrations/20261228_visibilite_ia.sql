-- ════════════════════════════════════════════════════════════════════════
-- Visibilité dans les assistants IA (ChatGPT, Gemini, Perplexity…)
--
-- ai_questions : les questions que posent les clients (FR/EN/ES), par thème.
-- ai_reponses  : chaque test d'une question dans un assistant (date, mode,
--                réponse copiée, site cité ou non, sources et concurrents).
-- Réservé aux administrateurs (aucun accès anonyme).
--
-- Idempotent. Annulation : 20261228_visibilite_ia_down.sql
-- ════════════════════════════════════════════════════════════════════════
BEGIN;

CREATE TABLE IF NOT EXISTS public.ai_questions (
  id          BIGSERIAL PRIMARY KEY,
  question    TEXT NOT NULL,
  langue      TEXT NOT NULL CHECK (langue IN ('fr', 'en', 'es')),
  theme       TEXT NOT NULL CHECK (theme IN (
                'location-longue', 'achat', 'sous-location', 'quartiers',
                'expatriation', 'agence', 'prix', 'juridique', 'courte-duree', 'proprietaire')),
  intention   TEXT NOT NULL DEFAULT 'commerciale'
              CHECK (intention IN ('transactionnelle', 'commerciale', 'informationnelle')),
  priorite    SMALLINT NOT NULL DEFAULT 2 CHECK (priorite BETWEEN 1 AND 3),
  page_cible  TEXT,             -- page du site qui doit répondre (/location-longue-duree…)
  actif       BOOLEAN NOT NULL DEFAULT true,
  notes       TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (question, langue)
);

CREATE TABLE IF NOT EXISTS public.ai_reponses (
  id              BIGSERIAL PRIMARY KEY,
  question_id     BIGINT NOT NULL REFERENCES public.ai_questions(id) ON DELETE CASCADE,
  assistant       TEXT NOT NULL CHECK (assistant IN ('chatgpt', 'gemini', 'perplexity', 'copilot', 'claude', 'google-ai')),
  mode            TEXT,         -- « déconnecté », « temporaire »…
  modele          TEXT,
  teste_le        TIMESTAMPTZ NOT NULL DEFAULT now(),
  reponse         TEXT,
  site_cite       BOOLEAN NOT NULL DEFAULT false,   -- liveinmarrakech.com nommé ou en source
  position_site   SMALLINT,     -- rang parmi les acteurs cités (1 = premier), NULL si absent
  sources         TEXT[] NOT NULL DEFAULT '{}',     -- domaines cités en source
  concurrents     TEXT[] NOT NULL DEFAULT '{}',     -- agences / portails nommés
  recherche_web   BOOLEAN,      -- l'assistant a cherché sur le web
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Thème « proprietaire » ajouté le 02/01/2027 (bases créées avant).
ALTER TABLE public.ai_questions DROP CONSTRAINT IF EXISTS ai_questions_theme_check;
ALTER TABLE public.ai_questions ADD CONSTRAINT ai_questions_theme_check CHECK (theme IN (
  'location-longue', 'achat', 'sous-location', 'quartiers', 'expatriation', 'agence', 'prix', 'juridique', 'courte-duree', 'proprietaire'));

CREATE INDEX IF NOT EXISTS ai_reponses_question_idx ON public.ai_reponses (question_id, teste_le DESC);
CREATE INDEX IF NOT EXISTS ai_reponses_assistant_idx ON public.ai_reponses (assistant, teste_le DESC);

ALTER TABLE public.ai_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_reponses  ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "ai_questions admin" ON public.ai_questions;
CREATE POLICY "ai_questions admin" ON public.ai_questions
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "ai_reponses admin" ON public.ai_reponses;
CREATE POLICY "ai_reponses admin" ON public.ai_reponses
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

REVOKE ALL ON public.ai_questions, public.ai_reponses FROM anon;

-- Vue de synthèse : dernier résultat par question et par assistant.
CREATE OR REPLACE VIEW public.ai_visibilite_derniere
WITH (security_invoker = true) AS
SELECT DISTINCT ON (r.question_id, r.assistant)
  q.id AS question_id, q.question, q.langue, q.theme, q.priorite, q.page_cible,
  r.assistant, r.teste_le, r.site_cite, r.position_site, r.sources, r.concurrents
FROM public.ai_reponses r
JOIN public.ai_questions q ON q.id = r.question_id
ORDER BY r.question_id, r.assistant, r.teste_le DESC;

REVOKE ALL ON public.ai_visibilite_derniere FROM anon;

NOTIFY pgrst, 'reload schema';
COMMIT;
