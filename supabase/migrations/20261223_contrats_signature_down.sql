-- Annulation de 20261223_contrats_signature.sql. ATTENTION : supprime aussi les contrats déjà signés.
-- Téléchargez d'abord les PDF à conserver depuis les liens des signataires.
BEGIN;
DROP FUNCTION IF EXISTS public.signer_contrat(TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.contrat_public(TEXT);
DROP FUNCTION IF EXISTS public.creer_contrat(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INT);
DROP TABLE IF EXISTS public.contrat_signataires;
DROP TABLE IF EXISTS public.contrats;
DROP FUNCTION IF EXISTS public.contrat_signataires_verrou();
DROP FUNCTION IF EXISTS public.contrats_verrou();
DROP FUNCTION IF EXISTS public.contrats_avant_insertion();
DROP FUNCTION IF EXISTS public.jeton_contrat();
NOTIFY pgrst, 'reload schema';
COMMIT;
