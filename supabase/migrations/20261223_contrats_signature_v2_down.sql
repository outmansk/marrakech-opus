-- Annulation de 20261223_contrats_signature_v2.sql : retour à la version précédente
-- (signataires qui voient l'autre partie et le PDF final, pièce d'identité obligatoire à la signature).
-- ATTENTION : supprime le résumé et le PDF d'origine des contrats (colonnes resume, document_*).
-- La contrainte « pièce obligatoire » est remise sans vérifier les signatures déjà faites (NOT VALID).
BEGIN;
DROP FUNCTION IF EXISTS public.contrat_document(TEXT);

-- creer_contrat : version du lien de suivi (sans résumé ni document).
DROP FUNCTION IF EXISTS public.creer_contrat(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INT, TEXT, BYTEA, TEXT[]);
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
REVOKE ALL ON FUNCTION public.creer_contrat(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.creer_contrat(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INT) TO service_role;

-- contrat_public : version d'origine (l'autre partie et, une fois signé, tout le contenu du PDF).
CREATE OR REPLACE FUNCTION public.contrat_public(p_jeton TEXT)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_moi public.contrat_signataires;
  v_c public.contrats;
  v_complet BOOLEAN;
BEGIN
  IF p_jeton IS NULL OR p_jeton !~ '^[a-z2-9]{16}$' THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_moi FROM public.contrat_signataires s WHERE s.jeton = p_jeton;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_c FROM public.contrats c WHERE c.id = v_moi.contrat_id;
  v_complet := v_c.statut = 'signe';
  RETURN jsonb_build_object(
    'numero', v_c.numero, 'titre', v_c.titre, 'texte', v_c.texte, 'empreinte_texte', v_c.empreinte_texte,
    'cree_le', v_c.created_at, 'expire_le', v_c.expire_le,
    'expire', v_c.statut <> 'signe' AND v_moi.signe_le IS NULL AND now() > v_c.expire_le,
    'statut', v_c.statut, 'signe_le', v_c.signe_le, 'empreinte_finale', v_c.empreinte_finale, 'mon_role', v_moi.role,
    'signataires', (
      SELECT jsonb_agg(
        CASE WHEN v_complet OR s.id = v_moi.id THEN jsonb_build_object(
          'role', s.role, 'nom_prevu', s.nom_prevu, 'signe', s.signe_le IS NOT NULL,
          'nom', s.nom, 'piece_identite', s.piece_identite, 'signature', s.signature,
          'signe_le', s.signe_le, 'user_agent', s.user_agent, 'empreinte', s.empreinte)
        ELSE jsonb_build_object('role', s.role, 'nom_prevu', s.nom_prevu, 'signe', s.signe_le IS NOT NULL, 'signe_le', s.signe_le)
        END
        ORDER BY s.role DESC)
      FROM public.contrat_signataires s WHERE s.contrat_id = v_c.id
    )
  );
END;
$$;

-- contrat_suivi : version d'origine (signatures seulement une fois le contrat complet).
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
    'numero', v_c.numero, 'titre', v_c.titre, 'texte', v_c.texte, 'empreinte_texte', v_c.empreinte_texte,
    'cree_le', v_c.created_at, 'expire_le', v_c.expire_le, 'expire', v_c.statut <> 'signe' AND now() > v_c.expire_le,
    'statut', v_c.statut, 'signe_le', v_c.signe_le, 'empreinte_finale', v_c.empreinte_finale,
    'signataires', (
      SELECT jsonb_agg(
        CASE WHEN v_complet THEN jsonb_build_object(
          'role', s.role, 'nom_prevu', s.nom_prevu, 'signe', s.signe_le IS NOT NULL,
          'nom', s.nom, 'piece_identite', s.piece_identite, 'signature', s.signature,
          'signe_le', s.signe_le, 'user_agent', s.user_agent, 'empreinte', s.empreinte)
        ELSE jsonb_build_object('role', s.role, 'nom_prevu', s.nom_prevu, 'signe', s.signe_le IS NOT NULL, 'signe_le', s.signe_le)
        END
        ORDER BY s.role DESC)
      FROM public.contrat_signataires s WHERE s.contrat_id = v_c.id
    )
  );
END;
$$;

-- signer_contrat : version d'origine (pièce obligatoire, empreintes sans document ni résumé).
CREATE OR REPLACE FUNCTION public.signer_contrat(
  p_jeton TEXT, p_nom TEXT, p_piece_identite TEXT, p_accepte BOOLEAN, p_empreinte_texte TEXT, p_signature TEXT
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_moi public.contrat_signataires;
  v_c public.contrats;
  v_nom TEXT := regexp_replace(btrim(coalesce(p_nom, '')), '\s+', ' ', 'g');
  v_piece TEXT := upper(regexp_replace(btrim(coalesce(p_piece_identite, '')), '\s+', ' ', 'g'));
  v_now TIMESTAMPTZ := clock_timestamp();
  v_headers JSONB;
  v_ua TEXT;
  v_ip TEXT;
  v_empreinte TEXT;
  v_restants INT;
BEGIN
  IF p_jeton IS NULL OR p_jeton !~ '^[a-z2-9]{16}$' THEN RAISE EXCEPTION 'contrat_introuvable'; END IF;
  SELECT * INTO v_moi FROM public.contrat_signataires s WHERE s.jeton = p_jeton;
  IF NOT FOUND THEN RAISE EXCEPTION 'contrat_introuvable'; END IF;
  SELECT * INTO v_c FROM public.contrats c WHERE c.id = v_moi.contrat_id FOR UPDATE;
  SELECT * INTO v_moi FROM public.contrat_signataires s WHERE s.id = v_moi.id FOR UPDATE;
  IF v_moi.signe_le IS NOT NULL OR v_c.statut = 'signe' THEN RAISE EXCEPTION 'deja_signe'; END IF;
  IF v_now > v_c.expire_le THEN RAISE EXCEPTION 'contrat_expire'; END IF;
  IF p_empreinte_texte IS NULL OR lower(p_empreinte_texte) <> v_c.empreinte_texte THEN RAISE EXCEPTION 'texte_different'; END IF;
  IF p_accepte IS NOT TRUE THEN RAISE EXCEPTION 'acceptation_requise'; END IF;
  IF length(v_nom) NOT BETWEEN 2 AND 120 OR v_nom ~ '[<>{}\\]' THEN RAISE EXCEPTION 'nom_invalide'; END IF;
  IF v_piece !~ '^[A-Z0-9][A-Z0-9 -]{2,23}[A-Z0-9]$' OR v_piece !~ '[0-9]' THEN RAISE EXCEPTION 'piece_invalide'; END IF;
  IF p_signature IS NULL OR p_signature !~ '^data:image/png;base64,[A-Za-z0-9+/]+={0,2}$' OR length(p_signature) NOT BETWEEN 200 AND 400000 THEN
    RAISE EXCEPTION 'signature_invalide';
  END IF;
  BEGIN
    v_headers := nullif(current_setting('request.headers', true), '')::jsonb;
  EXCEPTION WHEN others THEN
    v_headers := NULL;
  END;
  v_ua := left(coalesce(v_headers ->> 'user-agent', ''), 500);
  v_ip := left(btrim(split_part(coalesce(v_headers ->> 'x-forwarded-for', v_headers ->> 'x-real-ip', ''), ',', 1)), 64);
  v_empreinte := encode(sha256(convert_to(concat_ws('|',
    'contrat', v_c.numero, v_c.empreinte_texte, v_moi.role, v_nom, v_piece, p_signature,
    to_char(v_now AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), v_ua), 'UTF8')), 'hex');
  PERFORM set_config('app.signature_contrat', 'oui', true);
  UPDATE public.contrat_signataires s SET nom = v_nom, piece_identite = v_piece, signature = p_signature, signe_le = v_now,
    user_agent = nullif(v_ua, ''), ip = nullif(v_ip, ''), empreinte = v_empreinte
  WHERE s.id = v_moi.id;
  SELECT count(*) INTO v_restants FROM public.contrat_signataires s WHERE s.contrat_id = v_c.id AND s.signe_le IS NULL;
  IF v_restants = 0 THEN
    UPDATE public.contrats c SET statut = 'signe', signe_le = v_now,
      empreinte_finale = (
        SELECT encode(sha256(convert_to(concat_ws('|', 'contrat', v_c.numero, v_c.empreinte_texte,
          string_agg(s.role || ':' || s.empreinte, '|' ORDER BY s.role DESC)), 'UTF8')), 'hex')
        FROM public.contrat_signataires s WHERE s.contrat_id = v_c.id)
    WHERE c.id = v_c.id;
  END IF;
  PERFORM set_config('app.signature_contrat', '', true);
  RETURN public.contrat_public(p_jeton);
END;
$$;

-- Verrous et insertion : versions d'origine.
CREATE OR REPLACE FUNCTION public.contrats_avant_insertion()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.texte := btrim(replace(replace(replace(NEW.texte, chr(65279), ''), E'\r\n', E'\n'), E'\r', E'\n'), E' \n\t');
  NEW.titre := btrim(NEW.titre);
  NEW.empreinte_texte := encode(sha256(convert_to(NEW.texte, 'UTF8')), 'hex');
  NEW.statut := 'envoye';
  NEW.signe_le := NULL;
  NEW.empreinte_finale := NULL;
  NEW.created_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.contrats_verrou()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF OLD.statut = 'signe' OR EXISTS (
      SELECT 1 FROM public.contrat_signataires s WHERE s.contrat_id = OLD.id AND s.signe_le IS NOT NULL
    ) THEN
      RAISE EXCEPTION 'contrat_signe_non_supprimable' USING HINT = 'Un contrat signé (même par une seule partie) est conservé.';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.statut = 'signe' THEN
    RAISE EXCEPTION 'contrat_verrouille' USING HINT = 'Un contrat signé par les deux parties ne peut plus être modifié.';
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.numero IS DISTINCT FROM OLD.numero OR NEW.titre IS DISTINCT FROM OLD.titre
     OR NEW.texte IS DISTINCT FROM OLD.texte OR NEW.empreinte_texte IS DISTINCT FROM OLD.empreinte_texte
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'contrat_fige' USING HINT = 'Le texte d’un contrat envoyé ne change plus. Créez un nouveau contrat.';
  END IF;
  IF NEW.statut IS DISTINCT FROM OLD.statut AND coalesce(current_setting('app.signature_contrat', true), '') <> 'oui' THEN
    RAISE EXCEPTION 'signature_reservee' USING HINT = 'Seuls les signataires, depuis leur lien, finalisent le contrat.';
  END IF;
  RETURN NEW;
END;
$$;

ALTER TABLE public.contrat_signataires DROP CONSTRAINT IF EXISTS contrat_signataires_etat_coherent;
ALTER TABLE public.contrat_signataires ADD CONSTRAINT contrat_signataires_etat_coherent CHECK (
  (signe_le IS NULL AND nom IS NULL AND piece_identite IS NULL AND signature IS NULL AND empreinte IS NULL AND user_agent IS NULL AND ip IS NULL)
  OR (signe_le IS NOT NULL AND nom IS NOT NULL AND piece_identite IS NOT NULL AND signature IS NOT NULL AND empreinte IS NOT NULL)
) NOT VALID;

ALTER TABLE public.contrats DROP CONSTRAINT IF EXISTS contrats_document_pages_valides;
ALTER TABLE public.contrats DROP CONSTRAINT IF EXISTS contrats_document_coherent;
ALTER TABLE public.contrats DROP CONSTRAINT IF EXISTS contrats_resume_longueur;
ALTER TABLE public.contrats DROP COLUMN IF EXISTS document_pages;
ALTER TABLE public.contrats DROP COLUMN IF EXISTS document_sha256;
ALTER TABLE public.contrats DROP COLUMN IF EXISTS document_pdf;
ALTER TABLE public.contrats DROP COLUMN IF EXISTS resume;
DROP FUNCTION IF EXISTS public.contrat_pages_valides(TEXT[]);

GRANT EXECUTE ON FUNCTION public.contrat_public(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.contrat_suivi(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.signer_contrat(TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT) TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
