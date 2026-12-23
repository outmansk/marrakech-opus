-- Lien de suivi pour l'agence : /contrat/suivi/<jeton>, en lecture seule.
--
-- Un troisième jeton secret par contrat (16 caractères, 80 bits aléatoires), en plus de ceux des deux signataires.
-- Il montre qui a signé et quand ; une fois le contrat signé par les deux, il donne tout ce qu'il faut pour
-- télécharger le même PDF que les signataires. Il ne permet pas de signer (signer_contrat ne connaît que les
-- jetons des signataires) et ne renvoie ni téléphones, ni adresses IP, ni les jetons des signataires.
-- creer_contrat renvoie désormais aussi ce lien (troisième ligne, rôle « suivi-agence »).
-- Les contrats déjà créés reçoivent chacun leur jeton de suivi.
--
-- À coller dans Supabase → SQL Editor après 20261223_contrats_signature.sql. Idempotent.
-- Annulation : 20261223_contrats_signature_suivi_down.sql
-- ════════════════════════════════════════════════════════════════════════
BEGIN;

-- Valeur par défaut volatile : chaque contrat existant reçoit son propre jeton (réécriture de la table, sans déclencheur).
ALTER TABLE public.contrats ADD COLUMN IF NOT EXISTS jeton_suivi TEXT NOT NULL DEFAULT public.jeton_contrat();

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.contrats'::regclass AND conname = 'contrats_jeton_suivi_key') THEN
    ALTER TABLE public.contrats ADD CONSTRAINT contrats_jeton_suivi_key UNIQUE (jeton_suivi);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.contrats'::regclass AND conname = 'contrats_jeton_suivi_format') THEN
    ALTER TABLE public.contrats ADD CONSTRAINT contrats_jeton_suivi_format CHECK (jeton_suivi ~ '^[a-z2-9]{16}$');
  END IF;
END $$;

-- ── Lecture par l'agence ─────────────────────────────────────────────────
-- Avant la double signature : pour chaque partie, son nom prévu, si elle a signé et quand.
-- Une fois le contrat signé par les deux : les mêmes données que celles des signataires (PDF identique).
CREATE OR REPLACE FUNCTION public.contrat_suivi(p_jeton TEXT)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_c public.contrats;
  v_complet BOOLEAN;
BEGIN
  IF p_jeton IS NULL OR p_jeton !~ '^[a-z2-9]{16}$' THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_c FROM public.contrats c WHERE c.jeton_suivi = p_jeton;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  v_complet := v_c.statut = 'signe';

  RETURN jsonb_build_object(
    'numero', v_c.numero,
    'titre', v_c.titre,
    'texte', v_c.texte,
    'empreinte_texte', v_c.empreinte_texte,
    'cree_le', v_c.created_at,
    'expire_le', v_c.expire_le,
    'expire', v_c.statut <> 'signe' AND now() > v_c.expire_le,
    'statut', v_c.statut,
    'signe_le', v_c.signe_le,
    'empreinte_finale', v_c.empreinte_finale,
    'signataires', (
      SELECT jsonb_agg(
        CASE WHEN v_complet THEN jsonb_build_object(
          'role', s.role, 'nom_prevu', s.nom_prevu, 'signe', s.signe_le IS NOT NULL,
          'nom', s.nom, 'piece_identite', s.piece_identite, 'signature', s.signature,
          'signe_le', s.signe_le, 'user_agent', s.user_agent, 'empreinte', s.empreinte)
        ELSE jsonb_build_object(
          'role', s.role, 'nom_prevu', s.nom_prevu, 'signe', s.signe_le IS NOT NULL, 'signe_le', s.signe_le)
        END
        ORDER BY s.role DESC)
      FROM public.contrat_signataires s WHERE s.contrat_id = v_c.id
    )
  );
END;
$$;

-- ── Création : renvoie aussi le lien de suivi ────────────────────────────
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
    SELECT t.numero, t.empreinte_texte, t.expire_le, t.role, t.nom_prevu, t.telephone, t.jeton
    FROM (
      SELECT c.numero, c.empreinte_texte, c.expire_le, s.role, s.nom_prevu, s.telephone, s.jeton,
             CASE s.role WHEN 'proprietaire' THEN 1 ELSE 2 END AS ordre
      FROM public.contrats c JOIN public.contrat_signataires s ON s.contrat_id = c.id
      WHERE c.id = v_id
      UNION ALL
      SELECT c.numero, c.empreinte_texte, c.expire_le, 'suivi-agence', 'Live In Marrakech', NULL, c.jeton_suivi, 3
      FROM public.contrats c
      WHERE c.id = v_id
    ) t
    ORDER BY t.ordre;
END;
$$;

REVOKE ALL ON FUNCTION public.contrat_suivi(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.contrat_suivi(TEXT) TO anon, authenticated;
REVOKE ALL ON FUNCTION public.creer_contrat(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.creer_contrat(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INT) TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
