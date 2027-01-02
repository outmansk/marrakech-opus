-- Annule 20261228_visibilite_ia.sql (supprime les questions et les réponses enregistrées).
BEGIN;
DROP VIEW IF EXISTS public.ai_visibilite_derniere;
DROP TABLE IF EXISTS public.ai_reponses;
DROP TABLE IF EXISTS public.ai_questions;
NOTIFY pgrst, 'reload schema';
COMMIT;
