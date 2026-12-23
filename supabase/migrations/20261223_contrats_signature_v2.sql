-- Signature des contrats, version simplifiée (demandée par l'agence le 23/12/2026).
--
-- 1. Le contrat reste celui de l'agence, sans rien changer : son PDF d'origine est conservé (document_pdf,
--    empreinte SHA-256 calculée par la base) et ses pages sont montrées aux signataires en images (document_pages),
--    à la demande (« Voir le contrat complet », fonction contrat_document). La page de signature commence par
--    un résumé de 2 ou 3 règles (resume) puis va droit à la signature.
-- 2. Plus de numéro de pièce d'identité à saisir : il figure déjà dans le contrat (piece_identite devient facultatif).
-- 3. Les signataires ne reçoivent rien : contrat_public ne renvoie que leur propre statut (ni l'autre partie,
--    ni signatures, ni PDF). Seule l'agence, par son lien de suivi (contrat_suivi), voit chaque signature dès
--    qu'elle est faite, pour la télécharger en image et la placer dans son contrat.
-- 4. L'empreinte de chaque signature et l'empreinte finale incluent aussi l'empreinte du PDF d'origine et du résumé.
-- Le texte, le résumé et le document restent figés dès la création (triggers).
--
-- À coller dans Supabase → SQL Editor après 20261223_contrats_signature_suivi.sql. Idempotent.
-- Annulation : 20261223_contrats_signature_v2_down.sql
-- ════════════════════════════════════════════════════════════════════════
BEGIN;

ALTER TABLE public.contrats ADD COLUMN IF NOT EXISTS resume TEXT;
ALTER TABLE public.contrats ADD COLUMN IF NOT EXISTS document_pdf BYTEA;
ALTER TABLE public.contrats ADD COLUMN IF NOT EXISTS document_sha256 TEXT;
ALTER TABLE public.contrats ADD COLUMN IF NOT EXISTS document_pages TEXT[];

-- Pages du document : images PNG ou JPEG en data URL, 1 à 30 pages.
CREATE OR REPLACE FUNCTION public.contrat_pages_valides(p_pages TEXT[])
RETURNS BOOLEAN LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT p_pages IS NULL OR (
    cardinality(p_pages) BETWEEN 1 AND 30
    AND NOT EXISTS (
      SELECT 1 FROM unnest(p_pages) AS p(page)
      WHERE p.page IS NULL OR length(p.page) > 3000000
         OR p.page !~ '^data:image/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$'
    )
  );
$$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.contrats'::regclass AND conname = 'contrats_resume_longueur') THEN
    ALTER TABLE public.contrats ADD CONSTRAINT contrats_resume_longueur CHECK (resume IS NULL OR length(btrim(resume)) BETWEEN 10 AND 2000);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.contrats'::regclass AND conname = 'contrats_document_coherent') THEN
    ALTER TABLE public.contrats ADD CONSTRAINT contrats_document_coherent CHECK (
      (document_pdf IS NULL AND document_sha256 IS NULL)
      OR (document_pdf IS NOT NULL AND octet_length(document_pdf) BETWEEN 100 AND 10000000 AND document_sha256 ~ '^[0-9a-f]{64}$')
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.contrats'::regclass AND conname = 'contrats_document_pages_valides') THEN
    ALTER TABLE public.contrats ADD CONSTRAINT contrats_document_pages_valides CHECK (public.contrat_pages_valides(document_pages));
  END IF;
END $$;

-- La pièce d'identité n'est plus demandée au signataire.
ALTER TABLE public.contrat_signataires DROP CONSTRAINT IF EXISTS contrat_signataires_etat_coherent;
ALTER TABLE public.contrat_signataires ADD CONSTRAINT contrat_signataires_etat_coherent CHECK (
  (signe_le IS NULL AND nom IS NULL AND piece_identite IS NULL AND signature IS NULL AND empreinte IS NULL AND user_agent IS NULL AND ip IS NULL)
  OR (signe_le IS NOT NULL AND nom IS NOT NULL AND signature IS NOT NULL AND empreinte IS NOT NULL)
);

-- ── Verrous ──────────────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.contrats_avant_insertion()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.texte := btrim(replace(replace(replace(NEW.texte, chr(65279), ''), E'\r\n', E'\n'), E'\r', E'\n'), E' \n\t');
  NEW.titre := btrim(NEW.titre);
  NEW.resume := nullif(btrim(replace(replace(coalesce(NEW.resume, ''), E'\r\n', E'\n'), E'\r', E'\n'), E' \n\t'), '');
  NEW.empreinte_texte := encode(sha256(convert_to(NEW.texte, 'UTF8')), 'hex');
  -- Empreinte du PDF d'origine calculée par la base, jamais fournie.
  NEW.document_sha256 := CASE WHEN NEW.document_pdf IS NULL THEN NULL ELSE encode(sha256(NEW.document_pdf), 'hex') END;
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
     OR NEW.resume IS DISTINCT FROM OLD.resume OR NEW.document_pdf IS DISTINCT FROM OLD.document_pdf
     OR NEW.document_sha256 IS DISTINCT FROM OLD.document_sha256 OR NEW.document_pages IS DISTINCT FROM OLD.document_pages
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'contrat_fige' USING HINT = 'Le contenu d’un contrat envoyé ne change plus. Créez un nouveau contrat.';
  END IF;
  IF NEW.statut IS DISTINCT FROM OLD.statut AND coalesce(current_setting('app.signature_contrat', true), '') <> 'oui' THEN
    RAISE EXCEPTION 'signature_reservee' USING HINT = 'Seuls les signataires, depuis leur lien, finalisent le contrat.';
  END IF;
  RETURN NEW;
END;
$$;

-- ── Création (rôle serveur uniquement) ───────────────────────────────────
DROP FUNCTION IF EXISTS public.creer_contrat(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INT);
CREATE OR REPLACE FUNCTION public.creer_contrat(
  p_titre TEXT, p_texte TEXT,
  p_proprietaire_nom TEXT, p_proprietaire_telephone TEXT,
  p_locataire_nom TEXT, p_locataire_telephone TEXT,
  p_validite_jours INT DEFAULT 30,
  p_resume TEXT DEFAULT NULL,
  p_document_pdf BYTEA DEFAULT NULL,
  p_document_pages TEXT[] DEFAULT NULL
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
  IF (p_document_pdf IS NULL) <> (p_document_pages IS NULL) THEN
    RAISE EXCEPTION 'document_incomplet' USING HINT = 'Le PDF d’origine et ses pages en images vont ensemble.';
  END IF;
  INSERT INTO public.contrats (titre, texte, empreinte_texte, expire_le, resume, document_pdf, document_pages)
  VALUES (p_titre, p_texte, repeat('0', 64), now() + make_interval(days => p_validite_jours), p_resume, p_document_pdf, p_document_pages)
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

-- ── Lecture par un signataire ────────────────────────────────────────────
-- Ce qu'il signe (titre, résumé, texte pour l'empreinte, nombre de pages) et son propre statut. Rien d'autre.
CREATE OR REPLACE FUNCTION public.contrat_public(p_jeton TEXT)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_moi public.contrat_signataires;
  v_c public.contrats;
BEGIN
  IF p_jeton IS NULL OR p_jeton !~ '^[a-z2-9]{16}$' THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_moi FROM public.contrat_signataires s WHERE s.jeton = p_jeton;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_c FROM public.contrats c WHERE c.id = v_moi.contrat_id;

  RETURN jsonb_build_object(
    'numero', v_c.numero,
    'titre', v_c.titre,
    'resume', v_c.resume,
    'texte', v_c.texte,
    'empreinte_texte', v_c.empreinte_texte,
    'document_sha256', v_c.document_sha256,
    'nb_pages', coalesce(cardinality(v_c.document_pages), 0),
    'cree_le', v_c.created_at,
    'expire_le', v_c.expire_le,
    'expire', v_moi.signe_le IS NULL AND now() > v_c.expire_le,
    'mon_role', v_moi.role,
    'signataires', jsonb_build_array(jsonb_build_object(
      'role', v_moi.role, 'nom_prevu', v_moi.nom_prevu, 'signe', v_moi.signe_le IS NOT NULL,
      'signe_le', v_moi.signe_le, 'nom', v_moi.nom))
  );
END;
$$;

-- Pages du contrat d'origine, chargées seulement quand le signataire veut lire le contrat complet.
CREATE OR REPLACE FUNCTION public.contrat_document(p_jeton TEXT)
RETURNS TEXT[]
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT c.document_pages
  FROM public.contrats c JOIN public.contrat_signataires s ON s.contrat_id = c.id
  WHERE p_jeton ~ '^[a-z2-9]{16}$' AND s.jeton = p_jeton;
$$;

-- ── Signature ────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.signer_contrat(
  p_jeton TEXT, p_nom TEXT, p_piece_identite TEXT, p_accepte BOOLEAN, p_empreinte_texte TEXT, p_signature TEXT
)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_moi public.contrat_signataires;
  v_c public.contrats;
  v_nom TEXT := regexp_replace(btrim(coalesce(p_nom, '')), '\s+', ' ', 'g');
  v_piece TEXT := nullif(upper(regexp_replace(btrim(coalesce(p_piece_identite, '')), '\s+', ' ', 'g')), '');
  v_now TIMESTAMPTZ := clock_timestamp();
  v_headers JSONB;
  v_ua TEXT;
  v_ip TEXT;
  v_empreinte TEXT;
  v_restants INT;
BEGIN
  IF p_jeton IS NULL OR p_jeton !~ '^[a-z2-9]{16}$' THEN
    RAISE EXCEPTION 'contrat_introuvable';
  END IF;
  SELECT * INTO v_moi FROM public.contrat_signataires s WHERE s.jeton = p_jeton;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'contrat_introuvable';
  END IF;
  -- Verrou sur le contrat d'abord : deux signatures simultanées sont traitées l'une après l'autre.
  SELECT * INTO v_c FROM public.contrats c WHERE c.id = v_moi.contrat_id FOR UPDATE;
  SELECT * INTO v_moi FROM public.contrat_signataires s WHERE s.id = v_moi.id FOR UPDATE;

  IF v_moi.signe_le IS NOT NULL OR v_c.statut = 'signe' THEN
    RAISE EXCEPTION 'deja_signe';
  END IF;
  IF v_now > v_c.expire_le THEN
    RAISE EXCEPTION 'contrat_expire';
  END IF;
  IF p_empreinte_texte IS NULL OR lower(p_empreinte_texte) <> v_c.empreinte_texte THEN
    RAISE EXCEPTION 'texte_different';
  END IF;
  IF p_accepte IS NOT TRUE THEN
    RAISE EXCEPTION 'acceptation_requise';
  END IF;
  IF length(v_nom) NOT BETWEEN 2 AND 120 OR v_nom ~ '[<>{}\\]' THEN
    RAISE EXCEPTION 'nom_invalide';
  END IF;
  -- Pièce d'identité facultative (elle figure dans le contrat) ; contrôlée si elle est fournie.
  IF v_piece IS NOT NULL AND (v_piece !~ '^[A-Z0-9][A-Z0-9 -]{2,23}[A-Z0-9]$' OR v_piece !~ '[0-9]') THEN
    RAISE EXCEPTION 'piece_invalide';
  END IF;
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
    'contrat', v_c.numero, v_c.empreinte_texte, coalesce(v_c.document_sha256, ''),
    encode(sha256(convert_to(coalesce(v_c.resume, ''), 'UTF8')), 'hex'),
    v_moi.role, v_nom, coalesce(v_piece, ''), p_signature,
    to_char(v_now AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'), v_ua), 'UTF8')), 'hex');

  PERFORM set_config('app.signature_contrat', 'oui', true);
  UPDATE public.contrat_signataires s SET
    nom = v_nom,
    piece_identite = v_piece,
    signature = p_signature,
    signe_le = v_now,
    user_agent = nullif(v_ua, ''),
    ip = nullif(v_ip, ''),
    empreinte = v_empreinte
  WHERE s.id = v_moi.id;

  SELECT count(*) INTO v_restants FROM public.contrat_signataires s WHERE s.contrat_id = v_c.id AND s.signe_le IS NULL;
  IF v_restants = 0 THEN
    UPDATE public.contrats c SET
      statut = 'signe',
      signe_le = v_now,
      empreinte_finale = (
        SELECT encode(sha256(convert_to(concat_ws('|', 'contrat', v_c.numero, v_c.empreinte_texte, coalesce(v_c.document_sha256, ''),
          string_agg(s.role || ':' || s.empreinte, '|' ORDER BY s.role DESC)), 'UTF8')), 'hex')
        FROM public.contrat_signataires s WHERE s.contrat_id = v_c.id
      )
    WHERE c.id = v_c.id;
  END IF;
  PERFORM set_config('app.signature_contrat', '', true);

  RETURN public.contrat_public(p_jeton);
END;
$$;

-- ── Lecture par l'agence (lien de suivi) ─────────────────────────────────
-- Chaque signature dès qu'elle est faite (image, nom saisi, date, navigateur, empreinte), pour la placer
-- dans le contrat de l'agence. Ni téléphones, ni adresses IP, ni jetons des signataires.
CREATE OR REPLACE FUNCTION public.contrat_suivi(p_jeton TEXT)
RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_c public.contrats;
BEGIN
  IF p_jeton IS NULL OR p_jeton !~ '^[a-z2-9]{16}$' THEN
    RETURN NULL;
  END IF;
  SELECT * INTO v_c FROM public.contrats c WHERE c.jeton_suivi = p_jeton;
  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  RETURN jsonb_build_object(
    'numero', v_c.numero,
    'titre', v_c.titre,
    'resume', v_c.resume,
    'empreinte_texte', v_c.empreinte_texte,
    'document_sha256', v_c.document_sha256,
    'cree_le', v_c.created_at,
    'expire_le', v_c.expire_le,
    'expire', v_c.statut <> 'signe' AND now() > v_c.expire_le,
    'statut', v_c.statut,
    'signe_le', v_c.signe_le,
    'empreinte_finale', v_c.empreinte_finale,
    'signataires', (
      SELECT jsonb_agg(
        CASE WHEN s.signe_le IS NOT NULL THEN jsonb_build_object(
          'role', s.role, 'nom_prevu', s.nom_prevu, 'signe', true,
          'nom', s.nom, 'piece_identite', s.piece_identite, 'signature', s.signature,
          'signe_le', s.signe_le, 'user_agent', s.user_agent, 'empreinte', s.empreinte)
        ELSE jsonb_build_object('role', s.role, 'nom_prevu', s.nom_prevu, 'signe', false, 'signe_le', NULL)
        END
        ORDER BY s.role DESC)
      FROM public.contrat_signataires s WHERE s.contrat_id = v_c.id
    )
  );
END;
$$;

-- ── Droits ───────────────────────────────────────────────────────────────
REVOKE ALL ON FUNCTION public.contrat_pages_valides(TEXT[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.creer_contrat(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INT, TEXT, BYTEA, TEXT[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.creer_contrat(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INT, TEXT, BYTEA, TEXT[]) TO service_role;
REVOKE ALL ON FUNCTION public.contrat_public(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.contrat_document(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.signer_contrat(TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.contrat_suivi(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.contrat_public(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.contrat_document(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.signer_contrat(TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.contrat_suivi(TEXT) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
