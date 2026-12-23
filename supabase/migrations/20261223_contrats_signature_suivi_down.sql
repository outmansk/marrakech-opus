-- Annulation de 20261223_contrats_signature_suivi.sql : supprime les liens de suivi de l'agence.
-- Les contrats et les signatures restent intacts.
BEGIN;
DROP FUNCTION IF EXISTS public.contrat_suivi(TEXT);

-- creer_contrat revient à sa version d'origine (sans la ligne « suivi-agence »).
CREATE OR REPLACE FUNCTION public.creer_contrat(
  p_titre TEXT, p_texte TEXT,
  p_proprietaire_nom TEXT, p_proprietaire_telephone TEXT,
  p_locataire_nom TEXT, p_locataire_telephone TEXT,
  p_validite_jours INT DEFAULT 30
)
RETURNS TABLE (numero BIGINT, empreinte_texte TEXT, expire_le TIMESTAMPTZ, role TEXT, nom_prevu TEXT, telephone TEXT, jeton TEXT)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
#variable_conflict use_column
DECLARE
  v_id UUID;
BEGIN
  IF p_validite_jours IS NULL OR p_validite_jours NOT BETWEEN 1 AND 90 THEN
    RAISE EXCEPTION 'validite_invalide' USING HINT = 'Entre 1 et 90 jours.';
  END IF;
  INSERT INTO public.contrats (titre, texte, empreinte_texte, expire_le)
  VALUES (p_titre, p_texte, repeat('0', 64), now() + make_interval(days => p_validite_jours))
  RETURNING id INTO v_id;
  INSERT INTO public.contrat_signataires (contrat_id, role, nom_prevu, telephone) VALUES
    (v_id, 'proprietaire', p_proprietaire_nom, nullif(regexp_replace(coalesce(p_proprietaire_telephone, ''), '[^0-9+]', '', 'g'), '')),
    (v_id, 'locataire', p_locataire_nom, nullif(regexp_replace(coalesce(p_locataire_telephone, ''), '[^0-9+]', '', 'g'), ''));
  RETURN QUERY
    SELECT c.numero, c.empreinte_texte, c.expire_le, s.role, s.nom_prevu, s.telephone, s.jeton
    FROM public.contrats c JOIN public.contrat_signataires s ON s.contrat_id = c.id
    WHERE c.id = v_id ORDER BY s.role DESC;
END;
$$;
REVOKE ALL ON FUNCTION public.creer_contrat(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.creer_contrat(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INT) TO service_role;

ALTER TABLE public.contrats DROP CONSTRAINT IF EXISTS contrats_jeton_suivi_format;
ALTER TABLE public.contrats DROP CONSTRAINT IF EXISTS contrats_jeton_suivi_key;
ALTER TABLE public.contrats DROP COLUMN IF EXISTS jeton_suivi;
NOTIFY pgrst, 'reload schema';
COMMIT;
