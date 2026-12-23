-- Contrats de location signés à distance par le propriétaire et le locataire.
--
-- Parcours :
--   1. L'agence rédige le contrat complet en texte (français). Il est enregistré avec
--      public.creer_contrat(...), réservé au rôle serveur (éditeur SQL Supabase / MCP) :
--      aucune page d'admin, aucune création possible depuis le navigateur.
--      Le texte est figé à l'enregistrement : empreinte SHA-256 calculée par la base, plus aucune modification.
--   2. Deux liens secrets courts (/contrat/<jeton de 16 caractères, 80 bits aléatoires>) : propriétaire et locataire.
--   3. Chaque signataire lit le contrat, saisit son nom et son numéro de CIN / passeport, coche
--      « J'ai lu et j'accepte », signe au doigt. Le navigateur renvoie l'empreinte du texte qu'il a affiché :
--      si elle diffère de celle de la base, la signature est refusée. Date et heure prises par le serveur,
--      navigateur (user-agent) et adresse IP lus dans les en-têtes de la requête, jamais fournis par la page.
--   4. Quand les deux ont signé : statut « signe », empreinte finale, plus rien ne peut changer (triggers).
--      Un contrat déjà signé par une partie ne peut plus être supprimé.
--
-- Sécurité : RLS activée, aucun droit pour anon ni authenticated sur les tables ; les signataires
-- passent uniquement par contrat_public(jeton) et signer_contrat(...), SECURITY DEFINER.
-- Les admins peuvent seulement lire (suivi).
--
-- À coller dans Supabase → SQL Editor. Idempotent. Annulation : 20261223_contrats_signature_down.sql
-- ════════════════════════════════════════════════════════════════════════
BEGIN;

-- Jeton de lien : 16 caractères (alphabet de 32 signes sans 0/o/1/l), 80 bits aléatoires.
CREATE OR REPLACE FUNCTION public.jeton_contrat()
RETURNS TEXT LANGUAGE plpgsql VOLATILE SET search_path = public AS $$
DECLARE
  alphabet CONSTANT TEXT := 'abcdefghijkmnpqrstuvwxyz23456789';
  -- Octets entièrement aléatoires de deux UUID v4 (on évite ceux qui portent la version et la variante : 6 et 8).
  octets BYTEA := uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid());
  positions CONSTANT INT[] := ARRAY[0, 1, 2, 3, 4, 5, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17];
  resultat TEXT := '';
  i INT;
BEGIN
  FOREACH i IN ARRAY positions LOOP
    resultat := resultat || substr(alphabet, (get_byte(octets, i) % 32) + 1, 1);
  END LOOP;
  RETURN resultat;
END;
$$;

CREATE TABLE IF NOT EXISTS public.contrats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  numero BIGINT GENERATED ALWAYS AS IDENTITY UNIQUE,
  titre TEXT NOT NULL CHECK (length(btrim(titre)) BETWEEN 3 AND 200),
  texte TEXT NOT NULL CHECK (length(texte) BETWEEN 200 AND 200000),
  empreinte_texte TEXT NOT NULL CHECK (empreinte_texte ~ '^[0-9a-f]{64}$'),
  statut TEXT NOT NULL DEFAULT 'envoye' CHECK (statut IN ('envoye', 'signe')),
  expire_le TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '30 days'),
  signe_le TIMESTAMPTZ,
  empreinte_finale TEXT CHECK (empreinte_finale IS NULL OR empreinte_finale ~ '^[0-9a-f]{64}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT contrats_etat_coherent CHECK (
    (statut = 'envoye' AND signe_le IS NULL AND empreinte_finale IS NULL)
    OR (statut = 'signe' AND signe_le IS NOT NULL AND empreinte_finale IS NOT NULL)
  ),
  CONSTRAINT contrats_expiration CHECK (expire_le > created_at)
);

CREATE TABLE IF NOT EXISTS public.contrat_signataires (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  contrat_id UUID NOT NULL REFERENCES public.contrats (id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('proprietaire', 'locataire')),
  jeton TEXT NOT NULL UNIQUE DEFAULT public.jeton_contrat() CHECK (jeton ~ '^[a-z2-9]{16}$'),
  -- Préparé par l'agence
  nom_prevu TEXT NOT NULL CHECK (length(btrim(nom_prevu)) BETWEEN 2 AND 120),
  telephone TEXT CHECK (telephone IS NULL OR telephone ~ '^\+[0-9]{6,15}$'),
  -- Saisi au moment de la signature
  nom TEXT,
  piece_identite TEXT,
  signature TEXT,
  signe_le TIMESTAMPTZ,
  user_agent TEXT,
  ip TEXT,
  empreinte TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT contrat_signataires_role_unique UNIQUE (contrat_id, role),
  CONSTRAINT contrat_signataires_etat_coherent CHECK (
    (signe_le IS NULL AND nom IS NULL AND piece_identite IS NULL AND signature IS NULL AND empreinte IS NULL AND user_agent IS NULL AND ip IS NULL)
    OR (signe_le IS NOT NULL AND nom IS NOT NULL AND piece_identite IS NOT NULL AND signature IS NOT NULL AND empreinte IS NOT NULL)
  ),
  CONSTRAINT contrat_signataires_signature_format CHECK (
    signature IS NULL OR (signature LIKE 'data:image/png;base64,%' AND length(signature) BETWEEN 200 AND 400000)
  )
);

CREATE INDEX IF NOT EXISTS contrats_created_at_idx ON public.contrats (created_at DESC);
CREATE INDEX IF NOT EXISTS contrat_signataires_contrat_idx ON public.contrat_signataires (contrat_id);

ALTER TABLE public.contrats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contrat_signataires ENABLE ROW LEVEL SECURITY;

-- Suivi par les admins : lecture seule. Création uniquement par creer_contrat() (rôle serveur).
DROP POLICY IF EXISTS "Admins read contracts" ON public.contrats;
CREATE POLICY "Admins read contracts" ON public.contrats
  FOR SELECT TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS "Admins read contract signers" ON public.contrat_signataires;
CREATE POLICY "Admins read contract signers" ON public.contrat_signataires
  FOR SELECT TO authenticated USING (public.is_admin());

REVOKE ALL ON public.contrats FROM anon, authenticated;
REVOKE ALL ON public.contrat_signataires FROM anon, authenticated;
GRANT SELECT ON public.contrats TO authenticated;
GRANT SELECT ON public.contrat_signataires TO authenticated;

-- ── Verrous ──────────────────────────────────────────────────────────────

-- Le texte est normalisé (fins de ligne, BOM) et son empreinte calculée par la base, jamais fournie.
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

DROP TRIGGER IF EXISTS contrats_avant_insertion ON public.contrats;
CREATE TRIGGER contrats_avant_insertion
  BEFORE INSERT ON public.contrats
  FOR EACH ROW EXECUTE FUNCTION public.contrats_avant_insertion();

-- Texte figé dès l'envoi ; seule signer_contrat() peut passer le contrat à « signe » ; ensuite plus rien.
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

DROP TRIGGER IF EXISTS contrats_verrou ON public.contrats;
CREATE TRIGGER contrats_verrou
  BEFORE UPDATE OR DELETE ON public.contrats
  FOR EACH ROW EXECUTE FUNCTION public.contrats_verrou();

-- Une signature ne change plus ; seule signer_contrat() peut signer ; le lien d'un signataire ne change pas.
CREATE OR REPLACE FUNCTION public.contrat_signataires_verrou()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.signe_le IS NOT NULL THEN
      RAISE EXCEPTION 'signature_reservee';
    END IF;
    NEW.nom_prevu := btrim(NEW.nom_prevu);
    RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' THEN
    IF OLD.signe_le IS NOT NULL THEN
      RAISE EXCEPTION 'contrat_signe_non_supprimable';
    END IF;
    RETURN OLD;
  END IF;
  IF OLD.signe_le IS NOT NULL THEN
    RAISE EXCEPTION 'deja_signe' USING HINT = 'Une signature enregistrée ne peut plus être modifiée.';
  END IF;
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.contrat_id IS DISTINCT FROM OLD.contrat_id OR NEW.role IS DISTINCT FROM OLD.role
     OR NEW.jeton IS DISTINCT FROM OLD.jeton OR NEW.nom_prevu IS DISTINCT FROM OLD.nom_prevu OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'contrat_fige';
  END IF;
  IF NEW.signe_le IS NOT NULL AND coalesce(current_setting('app.signature_contrat', true), '') <> 'oui' THEN
    RAISE EXCEPTION 'signature_reservee';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS contrat_signataires_verrou ON public.contrat_signataires;
CREATE TRIGGER contrat_signataires_verrou
  BEFORE INSERT OR UPDATE OR DELETE ON public.contrat_signataires
  FOR EACH ROW EXECUTE FUNCTION public.contrat_signataires_verrou();

-- ── Création (rôle serveur uniquement) ───────────────────────────────────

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

-- ── Lecture par un signataire ────────────────────────────────────────────
-- Avant la double signature, chacun ne voit de l'autre partie que son nom prévu et s'il a signé.
-- Une fois le contrat signé par les deux, tout ce qui figure dans le PDF est renvoyé aux deux.
-- Jamais renvoyés : téléphones, adresses IP, identifiants internes, l'autre jeton.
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
    'numero', v_c.numero,
    'titre', v_c.titre,
    'texte', v_c.texte,
    'empreinte_texte', v_c.empreinte_texte,
    'cree_le', v_c.created_at,
    'expire_le', v_c.expire_le,
    'expire', v_c.statut <> 'signe' AND v_moi.signe_le IS NULL AND now() > v_c.expire_le,
    'statut', v_c.statut,
    'signe_le', v_c.signe_le,
    'empreinte_finale', v_c.empreinte_finale,
    'mon_role', v_moi.role,
    'signataires', (
      SELECT jsonb_agg(
        CASE WHEN v_complet OR s.id = v_moi.id THEN jsonb_build_object(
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
  v_piece TEXT := upper(regexp_replace(btrim(coalesce(p_piece_identite, '')), '\s+', ' ', 'g'));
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
  IF v_piece !~ '^[A-Z0-9][A-Z0-9 -]{2,23}[A-Z0-9]$' OR v_piece !~ '[0-9]' THEN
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
    'contrat', v_c.numero, v_c.empreinte_texte, v_moi.role, v_nom, v_piece, p_signature,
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
        SELECT encode(sha256(convert_to(concat_ws('|', 'contrat', v_c.numero, v_c.empreinte_texte,
          string_agg(s.role || ':' || s.empreinte, '|' ORDER BY s.role DESC)), 'UTF8')), 'hex')
        FROM public.contrat_signataires s WHERE s.contrat_id = v_c.id
      )
    WHERE c.id = v_c.id;
  END IF;
  PERFORM set_config('app.signature_contrat', '', true);

  RETURN public.contrat_public(p_jeton);
END;
$$;

-- Droits : lecture et signature pour tous (avec un jeton), création réservée au rôle serveur,
-- fonctions internes jamais appelables par l'API.
REVOKE ALL ON FUNCTION public.jeton_contrat() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.contrats_avant_insertion() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.contrats_verrou() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.contrat_signataires_verrou() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.creer_contrat(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.contrat_public(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.signer_contrat(TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.contrat_public(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.signer_contrat(TEXT, TEXT, TEXT, BOOLEAN, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.creer_contrat(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, INT) TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
