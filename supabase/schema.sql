-- =====================================================================
-- Live In Marrakech — full database schema (consolidated baseline)
-- Run once on a fresh Supabase project: SQL Editor → paste → Run.
-- Replaces replaying the historical files in supabase/migrations/.
-- =====================================================================

-- ─── Roles ───────────────────────────────────────────────────────────
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own profile" ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);

-- Every new auth user gets a non-admin profile.
CREATE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, role) VALUES (NEW.id, 'user');
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- SECURITY DEFINER avoids RLS recursion when policies check the admin role.
CREATE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin');
$$;

CREATE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ─── Properties ──────────────────────────────────────────────────────
CREATE TABLE public.properties_v2 (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  titre TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('villa', 'appartement', 'riad', 'maison', 'terrain')),
  service TEXT,
  services TEXT[] NOT NULL DEFAULT '{}',
  prix NUMERIC,
  prix_vente NUMERIC,
  prix_location_longue NUMERIC,
  prix_location_courte NUMERIC,
  devise TEXT NOT NULL DEFAULT 'MAD',
  surface_habitable NUMERIC,
  surface_terrain NUMERIC,
  chambres INTEGER,
  salles_de_bain INTEGER,
  quartier TEXT,
  description_courte TEXT,
  description_longue TEXT,
  equipements TEXT[] DEFAULT '{}',
  proximites JSONB DEFAULT '[]'::jsonb,
  photos TEXT[] DEFAULT '{}',
  photo_principale TEXT,
  statut TEXT NOT NULL DEFAULT 'brouillon' CHECK (statut IN ('publie', 'brouillon', 'vendu-loue')),
  disponible_le DATE,
  reference TEXT UNIQUE,
  latitude NUMERIC,
  longitude NUMERIC,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.properties_v2 ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view published properties" ON public.properties_v2
  FOR SELECT USING (statut IN ('publie', 'vendu-loue') OR public.is_admin());
CREATE POLICY "Admins manage properties" ON public.properties_v2
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE TRIGGER properties_v2_updated_at
  BEFORE UPDATE ON public.properties_v2
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─── Blog ────────────────────────────────────────────────────────────
CREATE TABLE public.articles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  content TEXT NOT NULL,
  excerpt TEXT,
  meta_title TEXT,
  meta_description TEXT,
  image_url TEXT,
  est_publie BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view published articles" ON public.articles
  FOR SELECT USING (est_publie = true OR public.is_admin());
CREATE POLICY "Admins manage articles" ON public.articles
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE TRIGGER articles_updated_at
  BEFORE UPDATE ON public.articles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─── Visit requests ──────────────────────────────────────────────────
CREATE TABLE public.visit_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID, -- legacy v1 reference, kept for type compatibility
  property_v2_id UUID REFERENCES public.properties_v2(id) ON DELETE SET NULL,
  client_name TEXT NOT NULL CHECK (length(btrim(client_name)) BETWEEN 2 AND 120),
  client_phone TEXT NOT NULL CHECK (length(client_phone) <= 40),
  requested_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'en-attente',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX visit_requests_property_v2_id_idx ON public.visit_requests(property_v2_id);

ALTER TABLE public.visit_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can create visit requests" ON public.visit_requests
  FOR INSERT TO anon, authenticated
  WITH CHECK (status IN ('en-attente', 'pending') AND property_v2_id IS NOT NULL);
CREATE POLICY "Admins manage visit requests" ON public.visit_requests
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ─── Contact messages ────────────────────────────────────────────────
CREATE TABLE public.contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 120),
  email TEXT NOT NULL CHECK (length(email) <= 254),
  phone TEXT CHECK (phone IS NULL OR length(phone) <= 40),
  message TEXT NOT NULL CHECK (length(message) <= 5000),
  traite BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can send contact messages" ON public.contact_messages
  FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Admins manage contact messages" ON public.contact_messages
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ─── Client leads (CRM + public request form) ────────────────────────
CREATE TABLE public.client_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  source TEXT NOT NULL DEFAULT 'WhatsApp',
  transaction_type TEXT NOT NULL DEFAULT 'location-longue-duree'
    CHECK (transaction_type IN ('location-longue-duree', 'location-courte-duree', 'vente')),
  property_types TEXT[] NOT NULL DEFAULT '{}',
  budget_min NUMERIC,
  budget_max NUMERIC,
  preferred_areas TEXT[] NOT NULL DEFAULT '{}',
  bedrooms_min INTEGER,
  furnishing TEXT NOT NULL DEFAULT 'any' CHECK (furnishing IN ('any', 'furnished', 'unfurnished')),
  available_from DATE,
  reference_location TEXT,
  max_distance_km NUMERIC,
  profession TEXT,
  client_profile TEXT,
  status TEXT NOT NULL DEFAULT 'nouveau'
    CHECK (status IN ('nouveau', 'contacte', 'qualification', 'visite', 'negociation', 'converti', 'perdu')),
  next_follow_up_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  CONSTRAINT client_leads_budget_valid CHECK (budget_min IS NULL OR budget_max IS NULL OR budget_min <= budget_max),
  CONSTRAINT client_leads_distance_positive CHECK (max_distance_km IS NULL OR max_distance_km >= 0),
  CONSTRAINT client_leads_bedrooms_positive CHECK (bedrooms_min IS NULL OR bedrooms_min >= 0)
);

CREATE INDEX client_leads_status_idx ON public.client_leads(status);
CREATE INDEX client_leads_follow_up_idx ON public.client_leads(next_follow_up_at);
CREATE INDEX client_leads_created_at_idx ON public.client_leads(created_at DESC);

ALTER TABLE public.client_leads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins manage client leads" ON public.client_leads
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE POLICY "Public can submit client requests" ON public.client_leads
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    source = 'Site web'
    AND status = 'nouveau'
    AND created_by IS NULL
    AND length(btrim(name)) BETWEEN 2 AND 120
    AND length(regexp_replace(phone, '[^0-9]', '', 'g')) BETWEEN 8 AND 15
    AND (email IS NULL OR length(email) <= 254)
    AND property_types <@ ARRAY['villa', 'appartement', 'riad', 'maison', 'terrain']::text[]
    AND cardinality(property_types) <= 5
    AND cardinality(preferred_areas) <= 8
    AND (budget_min IS NULL OR budget_min BETWEEN 0 AND 100000000)
    AND (budget_max IS NULL OR budget_max BETWEEN 0 AND 100000000)
    AND (bedrooms_min IS NULL OR bedrooms_min BETWEEN 0 AND 20)
    AND (max_distance_km IS NULL OR max_distance_km BETWEEN 0 AND 500)
    AND (profession IS NULL OR length(profession) <= 120)
    AND (client_profile IS NULL OR length(client_profile) <= 250)
    AND (reference_location IS NULL OR length(reference_location) <= 200)
    AND (notes IS NULL OR length(notes) <= 1500)
  );

CREATE TRIGGER client_leads_updated_at
  BEFORE UPDATE ON public.client_leads
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─── Table privileges for the API roles ──────────────────────────────
GRANT SELECT ON public.properties_v2, public.articles TO anon;
GRANT INSERT ON public.visit_requests, public.contact_messages, public.client_leads TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;


-- ─── Agenda & carnet de contacts (propriétaires, agences, clients, partenaires)

CREATE TABLE IF NOT EXISTS public.contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nom TEXT NOT NULL CHECK (length(btrim(nom)) BETWEEN 1 AND 120),
  telephone TEXT CHECK (telephone IS NULL OR length(telephone) <= 40),
  email TEXT CHECK (email IS NULL OR length(email) <= 254),
  role TEXT NOT NULL DEFAULT 'proprietaire'
    CHECK (role IN ('proprietaire', 'intermediaire', 'agence', 'client', 'partenaire', 'autre')),
  societe TEXT CHECK (societe IS NULL OR length(societe) <= 120),
  bien_id UUID REFERENCES public.properties_v2(id) ON DELETE SET NULL,
  notes TEXT CHECK (notes IS NULL OR length(notes) <= 5000),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.taches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT NOT NULL DEFAULT 'appel'
    CHECK (type IN ('appel', 'rendez-vous', 'visite', 'relance', 'prospection', 'note')),
  titre TEXT NOT NULL CHECK (length(btrim(titre)) BETWEEN 1 AND 200),
  echeance TIMESTAMPTZ,            -- vide = note / à faire sans date
  fait BOOLEAN NOT NULL DEFAULT false,
  fait_le TIMESTAMPTZ,
  contact_id UUID REFERENCES public.contacts(id) ON DELETE SET NULL,
  bien_id UUID REFERENCES public.properties_v2(id) ON DELETE SET NULL,
  lead_id UUID REFERENCES public.client_leads(id) ON DELETE SET NULL,
  lieu TEXT CHECK (lieu IS NULL OR length(lieu) <= 200),
  notes TEXT CHECK (notes IS NULL OR length(notes) <= 5000),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS contacts_role_idx ON public.contacts(role);
CREATE INDEX IF NOT EXISTS taches_echeance_idx ON public.taches(fait, echeance);
CREATE INDEX IF NOT EXISTS taches_contact_idx ON public.taches(contact_id);
CREATE INDEX IF NOT EXISTS taches_lead_idx ON public.taches(lead_id);

ALTER TABLE public.contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.taches ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage contacts" ON public.contacts;
CREATE POLICY "Admins manage contacts" ON public.contacts
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins manage tasks" ON public.taches;
CREATE POLICY "Admins manage tasks" ON public.taches
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.contacts, public.taches TO authenticated;

DROP TRIGGER IF EXISTS contacts_updated_at ON public.contacts;
CREATE TRIGGER contacts_updated_at BEFORE UPDATE ON public.contacts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS taches_updated_at ON public.taches;
CREATE TRIGGER taches_updated_at BEFORE UPDATE ON public.taches
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ─── Blog languages (FR / EN / ES) ──────────────────────────────────
-- Each article is written in one language and published at /blog/…, /en/blog/… or /es/blog/….
-- Translations of the same article share a translation_key (used for hreflang links).

ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS lang TEXT NOT NULL DEFAULT 'fr';
ALTER TABLE public.articles DROP CONSTRAINT IF EXISTS articles_lang_check;
ALTER TABLE public.articles ADD CONSTRAINT articles_lang_check CHECK (lang IN ('fr', 'en', 'es'));
ALTER TABLE public.articles ADD COLUMN IF NOT EXISTS translation_key TEXT
  CHECK (translation_key IS NULL OR translation_key ~ '^[a-z0-9-]{1,120}$');

CREATE INDEX IF NOT EXISTS articles_lang_published_idx ON public.articles(lang, est_publie);
CREATE INDEX IF NOT EXISTS articles_translation_key_idx ON public.articles(translation_key);

-- ─── Property translations (EN / ES) and furnished status ────────────
-- Empty translation → the site uses the proposed text of src/content/propertyTranslations.json.
-- meuble: true = furnished, false = unfurnished, NULL = not specified yet.

ALTER TABLE public.properties_v2
  ADD COLUMN IF NOT EXISTS titre_en TEXT,
  ADD COLUMN IF NOT EXISTS titre_es TEXT,
  ADD COLUMN IF NOT EXISTS description_courte_en TEXT,
  ADD COLUMN IF NOT EXISTS description_courte_es TEXT,
  ADD COLUMN IF NOT EXISTS description_longue_en TEXT,
  ADD COLUMN IF NOT EXISTS description_longue_es TEXT,
  ADD COLUMN IF NOT EXISTS traduction_a_relire BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS meuble BOOLEAN;

NOTIFY pgrst, 'reload schema';


-- ════════════════════════════════════════════════════════════════════════
-- Copie de supabase/migrations/20261013_reseaux_sociaux.sql (annulation : …_down.sql)
-- ════════════════════════════════════════════════════════════════════════
-- Réseaux sociaux : suivi de la diffusion des biens (admin /manage-xk92p/reseaux)
-- À coller dans Supabase → SQL Editor. Idempotent : peut être relancé sans risque.
-- Annulation : 20261013_reseaux_sociaux_down.sql
-- Aucun mot de passe ni jeton de réseau social n'est stocké : la section ne publie rien.
-- ════════════════════════════════════════════════════════════════════════

-- ─── Groupes et pages ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.social_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code INTEGER GENERATED BY DEFAULT AS IDENTITY UNIQUE,          -- court, utilisé dans les liens suivis (?g=)
  nom TEXT NOT NULL CHECK (length(btrim(nom)) BETWEEN 1 AND 200),
  lien TEXT CHECK (lien IS NULL OR length(lien) <= 500),
  reseau TEXT NOT NULL DEFAULT 'facebook'
    CHECK (reseau IN ('facebook', 'instagram', 'marketplace', 'whatsapp', 'tiktok', 'linkedin', 'autre')),
  membres INTEGER CHECK (membres IS NULL OR membres >= 0),
  type TEXT NOT NULL DEFAULT 'immo' CHECK (type IN ('immo', 'expat', 'quartier', 'autre')),
  langue TEXT NOT NULL DEFAULT 'fr' CHECK (langue IN ('fr', 'en', 'fr-en', 'autre')),
  regles TEXT CHECK (regles IS NULL OR length(regles) <= 4000),
  agences_interdites BOOLEAN NOT NULL DEFAULT false,
  immobilier_interdit BOOLEAN NOT NULL DEFAULT false,
  approbation_obligatoire BOOLEAN NOT NULL DEFAULT false,
  statut TEXT NOT NULL DEFAULT 'actif' CHECK (statut IN ('actif', 'a-eviter', 'reserve')),
  statut_raison TEXT CHECK (statut_raison IS NULL OR length(statut_raison) <= 500),
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS social_groups_lien_key ON public.social_groups (lower(lien)) WHERE lien IS NOT NULL;

-- ─── Publications ─────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.social_publications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code INTEGER GENERATED BY DEFAULT AS IDENTITY UNIQUE,          -- référence courte « FB-12 » et ?p= des liens suivis
  -- Bien du site. Pas de clé étrangère : les biens encore décrits dans le code (src/content/fileProperties.json)
  -- ont un identifiant qui n'est pas dans properties_v2 tant qu'ils n'y ont pas été insérés.
  bien_id UUID,
  bien_hors_site TEXT CHECK (bien_hors_site IS NULL OR length(bien_hors_site) <= 200),
  groupe_id UUID REFERENCES public.social_groups(id) ON DELETE SET NULL,
  reseau TEXT NOT NULL DEFAULT 'facebook'
    CHECK (reseau IN ('facebook', 'instagram', 'marketplace', 'whatsapp', 'tiktok', 'linkedin', 'autre')),
  publie_le TIMESTAMPTZ NOT NULL DEFAULT now(),
  langue TEXT NOT NULL DEFAULT 'fr' CHECK (langue IN ('fr', 'en', 'fr-en', 'autre')),
  texte_debut TEXT CHECK (texte_debut IS NULL OR length(texte_debut) <= 1000),
  nb_photos INTEGER CHECK (nb_photos IS NULL OR nb_photos BETWEEN 0 AND 100),
  lien TEXT CHECK (lien IS NULL OR length(lien) <= 500),
  publie_par TEXT NOT NULL DEFAULT 'moi' CHECK (publie_par IN ('moi', 'claude', 'autre')),
  statut TEXT NOT NULL DEFAULT 'en-attente' CHECK (statut IN ('en-attente', 'en-ligne', 'refusee', 'supprimee', 'expiree')),
  statut_change_le TIMESTAMPTZ NOT NULL DEFAULT now(),
  remarque TEXT CHECK (remarque IS NULL OR length(remarque) <= 2000),
  origine TEXT NOT NULL DEFAULT 'manuel' CHECK (origine IN ('manuel', 'import', 'api')),
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT social_publications_bien CHECK (bien_id IS NOT NULL OR bien_hors_site IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS social_publications_bien_idx ON public.social_publications (bien_id);
CREATE INDEX IF NOT EXISTS social_publications_groupe_idx ON public.social_publications (groupe_id);
CREATE INDEX IF NOT EXISTS social_publications_date_idx ON public.social_publications (publie_le DESC);
CREATE INDEX IF NOT EXISTS social_publications_statut_idx ON public.social_publications (statut);

-- ─── Clics arrivés par un lien suivi (aucune donnée personnelle) ──────
CREATE TABLE IF NOT EXISTS public.social_clicks (
  id BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  publication_id UUID NOT NULL REFERENCES public.social_publications(id) ON DELETE CASCADE,
  path TEXT CHECK (path IS NULL OR length(path) <= 300),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS social_clicks_publication_idx ON public.social_clicks (publication_id);
CREATE INDEX IF NOT EXISTS social_clicks_date_idx ON public.social_clicks (created_at DESC);

-- ─── Alertes de compte (avertissement, vérification, blocage…) ────────
CREATE TABLE IF NOT EXISTS public.social_account_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  survenue_le TIMESTAMPTZ NOT NULL DEFAULT now(),
  reseau TEXT NOT NULL DEFAULT 'facebook'
    CHECK (reseau IN ('facebook', 'instagram', 'marketplace', 'whatsapp', 'tiktok', 'linkedin', 'autre')),
  type TEXT NOT NULL CHECK (type IN ('avertissement', 'verification', 'blocage', 'publication-refusee')),
  compte TEXT CHECK (compte IS NULL OR length(compte) <= 200),
  remarque TEXT CHECK (remarque IS NULL OR length(remarque) <= 2000),
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS social_account_alerts_date_idx ON public.social_account_alerts (survenue_le DESC);

DROP TRIGGER IF EXISTS social_groups_updated_at ON public.social_groups;
CREATE TRIGGER social_groups_updated_at BEFORE UPDATE ON public.social_groups
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS social_publications_updated_at ON public.social_publications;
CREATE TRIGGER social_publications_updated_at BEFORE UPDATE ON public.social_publications
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- La date de changement de statut suit le statut.
CREATE OR REPLACE FUNCTION public.social_publications_statut_change()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.statut IS DISTINCT FROM OLD.statut THEN NEW.statut_change_le := now(); END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS social_publications_statut ON public.social_publications;
CREATE TRIGGER social_publications_statut BEFORE UPDATE ON public.social_publications
  FOR EACH ROW EXECUTE FUNCTION public.social_publications_statut_change();

ALTER TABLE public.social_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_publications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_clicks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_account_alerts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage social groups" ON public.social_groups;
CREATE POLICY "Admins manage social groups" ON public.social_groups
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins manage social publications" ON public.social_publications;
CREATE POLICY "Admins manage social publications" ON public.social_publications
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins read social clicks" ON public.social_clicks;
CREATE POLICY "Admins read social clicks" ON public.social_clicks
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "Admins manage social alerts" ON public.social_account_alerts;
CREATE POLICY "Admins manage social alerts" ON public.social_account_alerts
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

GRANT SELECT, INSERT, UPDATE, DELETE ON public.social_groups, public.social_publications,
  public.social_clicks, public.social_account_alerts TO authenticated;

-- ─── Origine des clients : colonnes facultatives sur les tables existantes ─
-- Nécessaires pour savoir d'où vient un client, une visite ou un message, et pour quel bien.
-- Toutes nullables : les lignes existantes et les formulaires actuels ne changent pas.
ALTER TABLE public.client_leads
  ADD COLUMN IF NOT EXISTS bien_id UUID,
  ADD COLUMN IF NOT EXISTS origine_reseau TEXT,
  ADD COLUMN IF NOT EXISTS origine_groupe_id UUID REFERENCES public.social_groups(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS origine_publication_id UUID REFERENCES public.social_publications(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS origine_ref TEXT CHECK (origine_ref IS NULL OR origine_ref ~ '^[A-Z]{2}-[0-9]{1,9}$');
ALTER TABLE public.visit_requests
  ADD COLUMN IF NOT EXISTS origine_reseau TEXT,
  ADD COLUMN IF NOT EXISTS origine_groupe_id UUID REFERENCES public.social_groups(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS origine_publication_id UUID REFERENCES public.social_publications(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS origine_ref TEXT CHECK (origine_ref IS NULL OR origine_ref ~ '^[A-Z]{2}-[0-9]{1,9}$');
ALTER TABLE public.contact_messages
  ADD COLUMN IF NOT EXISTS bien_id UUID,
  ADD COLUMN IF NOT EXISTS origine_reseau TEXT,
  ADD COLUMN IF NOT EXISTS origine_groupe_id UUID REFERENCES public.social_groups(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS origine_publication_id UUID REFERENCES public.social_publications(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS origine_ref TEXT CHECK (origine_ref IS NULL OR origine_ref ~ '^[A-Z]{2}-[0-9]{1,9}$');

CREATE INDEX IF NOT EXISTS client_leads_origine_publication_idx ON public.client_leads (origine_publication_id);
CREATE INDEX IF NOT EXISTS client_leads_bien_idx ON public.client_leads (bien_id);
CREATE INDEX IF NOT EXISTS visit_requests_origine_publication_idx ON public.visit_requests (origine_publication_id);

-- Un formulaire du site n'envoie que la référence courte (« FB-12 ») gardée dans le navigateur :
-- on retrouve ici la publication, le groupe et le réseau. Les champs saisis par l'admin ne sont pas écrasés.
CREATE OR REPLACE FUNCTION public.resolve_social_origin()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pub public.social_publications%ROWTYPE;
BEGIN
  IF NEW.origine_ref ~ '^[A-Z]{2}-[0-9]{1,9}$' AND NEW.origine_publication_id IS NULL THEN
    SELECT * INTO pub FROM public.social_publications WHERE code = split_part(NEW.origine_ref, '-', 2)::integer;
    IF FOUND THEN
      NEW.origine_publication_id := pub.id;
      NEW.origine_groupe_id := COALESCE(NEW.origine_groupe_id, pub.groupe_id);
      NEW.origine_reseau := COALESCE(NEW.origine_reseau, pub.reseau);
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS client_leads_social_origin ON public.client_leads;
CREATE TRIGGER client_leads_social_origin BEFORE INSERT ON public.client_leads FOR EACH ROW EXECUTE FUNCTION public.resolve_social_origin();
DROP TRIGGER IF EXISTS visit_requests_social_origin ON public.visit_requests;
CREATE TRIGGER visit_requests_social_origin BEFORE INSERT ON public.visit_requests FOR EACH ROW EXECUTE FUNCTION public.resolve_social_origin();
DROP TRIGGER IF EXISTS contact_messages_social_origin ON public.contact_messages;
CREATE TRIGGER contact_messages_social_origin BEFORE INSERT ON public.contact_messages FOR EACH ROW EXECUTE FUNCTION public.resolve_social_origin();

-- Les formulaires publics ne peuvent envoyer que la référence courte, jamais l'origine résolue.
DROP POLICY IF EXISTS "Public can create visit requests" ON public.visit_requests;
CREATE POLICY "Public can create visit requests" ON public.visit_requests
  FOR INSERT TO anon, authenticated
  WITH CHECK (status IN ('en-attente', 'pending') AND property_v2_id IS NOT NULL
    AND origine_publication_id IS NULL AND origine_groupe_id IS NULL AND origine_reseau IS NULL);
DROP POLICY IF EXISTS "Public can send contact messages" ON public.contact_messages;
CREATE POLICY "Public can send contact messages" ON public.contact_messages
  FOR INSERT TO anon, authenticated
  WITH CHECK (origine_publication_id IS NULL AND origine_groupe_id IS NULL AND origine_reseau IS NULL);
DROP POLICY IF EXISTS "Public can submit client requests" ON public.client_leads;
CREATE POLICY "Public can submit client requests" ON public.client_leads
  FOR INSERT TO anon, authenticated
  WITH CHECK (
    source = 'Site web'
    AND status = 'nouveau'
    AND created_by IS NULL
    AND length(btrim(name)) BETWEEN 2 AND 120
    AND length(regexp_replace(phone, '[^0-9]', '', 'g')) BETWEEN 8 AND 15
    AND (email IS NULL OR length(email) <= 254)
    AND property_types <@ ARRAY['villa', 'appartement', 'riad', 'maison', 'terrain']::text[]
    AND cardinality(property_types) <= 5
    AND cardinality(preferred_areas) <= 8
    AND (budget_min IS NULL OR budget_min BETWEEN 0 AND 100000000)
    AND (budget_max IS NULL OR budget_max BETWEEN 0 AND 100000000)
    AND (bedrooms_min IS NULL OR bedrooms_min BETWEEN 0 AND 20)
    AND (max_distance_km IS NULL OR max_distance_km BETWEEN 0 AND 500)
    AND (profession IS NULL OR length(profession) <= 120)
    AND (client_profile IS NULL OR length(client_profile) <= 250)
    AND (reference_location IS NULL OR length(reference_location) <= 200)
    AND (notes IS NULL OR length(notes) <= 1500)
    AND origine_publication_id IS NULL AND origine_groupe_id IS NULL AND origine_reseau IS NULL
  );

-- ─── Enregistrement d'un clic depuis le site (visiteur anonyme) ───────
-- Le visiteur n'a aucun accès aux tables : il appelle cette fonction avec la référence du lien.
CREATE OR REPLACE FUNCTION public.track_social_click(p_code INTEGER, p_path TEXT DEFAULT NULL)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE pub_id UUID;
BEGIN
  SELECT id INTO pub_id FROM public.social_publications WHERE code = p_code;
  IF pub_id IS NOT NULL THEN
    INSERT INTO public.social_clicks (publication_id, path) VALUES (pub_id, left(p_path, 300));
  END IF;
END $$;
REVOKE ALL ON FUNCTION public.track_social_click(INTEGER, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.track_social_click(INTEGER, TEXT) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';


-- ─── Short property address (/bien/<slug>) ────────────────────────────
-- New properties get a short slug (villa-golf-atlas) instead of <title>-<uuid>.
-- Existing properties keep slug NULL and their current address.

ALTER TABLE public.properties_v2 ADD COLUMN IF NOT EXISTS slug TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS properties_v2_slug_key ON public.properties_v2(slug) WHERE slug IS NOT NULL;

NOTIFY pgrst, 'reload schema';


-- Short, stable property URLs. Run once in the Supabase SQL editor before deployment.
-- Idempotent. Existing non-empty slugs are preserved. All statuses are included.
BEGIN;
LOCK TABLE public.properties_v2 IN SHARE ROW EXCLUSIVE MODE;
ALTER TABLE public.properties_v2 ADD COLUMN IF NOT EXISTS slug TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS properties_v2_slug_key ON public.properties_v2(slug) WHERE slug IS NOT NULL;

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM public.properties_v2 p JOIN (VALUES
      ('ccb89162-f950-4f65-b33b-2d1f7a551153'::uuid, 'villa-machmam'),
      ('f0590681-c07d-4fdb-88b0-b480e958b40a'::uuid, 'riad-medina-touareg'),
      ('5e990dd2-cd67-487b-a201-f0b46b7721e3'::uuid, 'villa-bouzar'),
      ('8e584940-602f-4e2f-8db2-b8cdc28e18c6'::uuid, 'villa-bensilam'),
      ('5909c6c4-a5e9-4502-80c9-be6b944f737b'::uuid, 'maison-route-essaouira'),
      ('76b25b2d-43f5-45a0-bd3e-abf31d386dd3'::uuid, 'appartement-zara-gueliz'),
      ('5ae8e008-1dc3-4e27-8e5f-d056dfd0daca'::uuid, 'villa-golf-atlas')
  ) AS r(id, slug) ON p.slug = r.slug AND p.id <> r.id) THEN
    RAISE EXCEPTION 'A stored property slug conflicts with a reserved file property URL. Resolve the conflict before migration.';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.assign_property_slug()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  base TEXT;
  candidate TEXT;
  suffix INTEGER := 1;
  reserved_slug TEXT;
BEGIN
  -- Titles and prices may change without changing the URL.
  IF TG_OP = 'UPDATE' AND NULLIF(OLD.slug, '') IS NOT NULL THEN
    IF NEW.slug IS DISTINCT FROM OLD.slug THEN
      RAISE EXCEPTION 'The property URL is permanent; keep its existing slug.';
    END IF;
    RETURN NEW;
  END IF;
  -- Serialize slug allocation (including inserts performed outside the admin).
  PERFORM pg_advisory_xact_lock(1818848869, 1936487783);
  SELECT r.slug INTO reserved_slug FROM (VALUES
      ('ccb89162-f950-4f65-b33b-2d1f7a551153'::uuid, 'villa-machmam'),
      ('f0590681-c07d-4fdb-88b0-b480e958b40a'::uuid, 'riad-medina-touareg'),
      ('5e990dd2-cd67-487b-a201-f0b46b7721e3'::uuid, 'villa-bouzar'),
      ('8e584940-602f-4e2f-8db2-b8cdc28e18c6'::uuid, 'villa-bensilam'),
      ('5909c6c4-a5e9-4502-80c9-be6b944f737b'::uuid, 'maison-route-essaouira'),
      ('76b25b2d-43f5-45a0-bd3e-abf31d386dd3'::uuid, 'appartement-zara-gueliz'),
      ('5ae8e008-1dc3-4e27-8e5f-d056dfd0daca'::uuid, 'villa-golf-atlas')
  ) AS r(id, slug) WHERE r.id = NEW.id;
  base := COALESCE(NULLIF(NEW.slug, ''), reserved_slug,
    CASE WHEN NEW.id = 'f15fbf1e-43b1-407d-a275-273457382ae1'::uuid THEN 'villa-apple-garden' END);
  IF base IS NULL THEN
    base := lower(translate(COALESCE(NEW.titre, ''),
      'ÀÂÄÁÃÅàâäáãåÇçÈÉÊËèéêëÌÍÎÏìíîïÑñÒÓÔÖÕòóôöõÙÚÛÜùúûüÝŸýÿ',
      'AAAAAAaaaaaaCcEEEEeeeeIIIIiiiiNnOOOOOoooooUUUUuuuuYYyy'));
    base := replace(replace(base, 'œ', 'oe'), 'æ', 'ae');
    base := trim(BOTH '-' FROM regexp_replace(base, '[^a-z0-9]+', '-', 'g'));
    IF length(base) > 40 THEN
      base := CASE WHEN substring(base FROM 41 FOR 1) = '-' THEN left(base, 40)
        WHEN position('-' IN left(base, 40)) > 0 THEN regexp_replace(left(base, 40), '-[^-]*$', '')
        ELSE left(base, 40) END;
    END IF;
    base := COALESCE(NULLIF(base, ''), 'bien');
  END IF;
  IF base !~ '^[a-z0-9]+(-[a-z0-9]+)*$' OR length(base) > 80
     OR base ~ '(^|-)[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RAISE EXCEPTION 'Invalid short property slug: %', base;
  END IF;
  candidate := base;
  LOOP
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.properties_v2 p WHERE p.slug = candidate AND p.id <> NEW.id)
      AND NOT EXISTS (SELECT 1 FROM (VALUES
      ('ccb89162-f950-4f65-b33b-2d1f7a551153'::uuid, 'villa-machmam'),
      ('f0590681-c07d-4fdb-88b0-b480e958b40a'::uuid, 'riad-medina-touareg'),
      ('5e990dd2-cd67-487b-a201-f0b46b7721e3'::uuid, 'villa-bouzar'),
      ('8e584940-602f-4e2f-8db2-b8cdc28e18c6'::uuid, 'villa-bensilam'),
      ('5909c6c4-a5e9-4502-80c9-be6b944f737b'::uuid, 'maison-route-essaouira'),
      ('76b25b2d-43f5-45a0-bd3e-abf31d386dd3'::uuid, 'appartement-zara-gueliz'),
      ('5ae8e008-1dc3-4e27-8e5f-d056dfd0daca'::uuid, 'villa-golf-atlas')
      ) AS r(id, slug) WHERE r.slug = candidate AND r.id <> NEW.id);
    suffix := suffix + 1;
    candidate := base || '-' || suffix::text;
  END LOOP;
  NEW.slug := candidate;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS properties_v2_assign_slug ON public.properties_v2;
CREATE TRIGGER properties_v2_assign_slug BEFORE INSERT OR UPDATE ON public.properties_v2
  FOR EACH ROW EXECUTE FUNCTION public.assign_property_slug();

-- A slug-only migration must not invalidate timestamp-based editorial overrides.
-- The table lock excludes other writers until the timestamp trigger is restored.
DO $$
DECLARE property RECORD; timestamp_trigger "char";
BEGIN
  SELECT tgenabled INTO timestamp_trigger FROM pg_trigger
    WHERE tgrelid = 'public.properties_v2'::regclass AND tgname = 'properties_v2_updated_at';
  IF timestamp_trigger IN ('O', 'A', 'R') THEN
    ALTER TABLE public.properties_v2 DISABLE TRIGGER properties_v2_updated_at;
  END IF;
  UPDATE public.properties_v2 SET slug = NULL
    WHERE id = 'f15fbf1e-43b1-407d-a275-273457382ae1'::uuid AND NULLIF(slug, '') IS NULL;
  FOR property IN SELECT id FROM public.properties_v2 WHERE NULLIF(slug, '') IS NULL ORDER BY id LOOP
    UPDATE public.properties_v2 SET slug = NULL WHERE id = property.id;
  END LOOP;
  IF timestamp_trigger = 'O' THEN
    ALTER TABLE public.properties_v2 ENABLE TRIGGER properties_v2_updated_at;
  ELSIF timestamp_trigger = 'A' THEN
    ALTER TABLE public.properties_v2 ENABLE ALWAYS TRIGGER properties_v2_updated_at;
  ELSIF timestamp_trigger = 'R' THEN
    ALTER TABLE public.properties_v2 ENABLE REPLICA TRIGGER properties_v2_updated_at;
  END IF;
END $$;
NOTIFY pgrst, 'reload schema';
COMMIT;

-- ════════════════════════════════════════════════════════════════════════
-- Bons de visite signés à distance (visite sur place ou à distance).
-- L'agence prépare le bon dans l'admin (/manage-xk92p/bons-visite) ; la cliente
-- l'ouvre par un lien secret (/bon-visite/<jeton>), le lit, le signe au doigt.
-- Aucun accès public à la table : la cliente passe uniquement par les deux
-- fonctions bon_visite_public() et signer_bon_visite(), avec son jeton.
-- Un bon signé ne peut plus être modifié (trigger), seulement supprimé par un admin.
-- À coller dans Supabase → SQL Editor. Idempotent. Annulation : 20261102_bons_visite_down.sql
-- ════════════════════════════════════════════════════════════════════════
BEGIN;

CREATE TABLE IF NOT EXISTS public.bons_visite (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  numero BIGINT GENERATED ALWAYS AS IDENTITY UNIQUE,
  -- 64 caractères hexadécimaux tirés de deux UUID v4 : lien impossible à deviner.
  jeton TEXT NOT NULL UNIQUE DEFAULT (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  -- Préparation par l'agence
  type_bien TEXT NOT NULL CHECK (type_bien IN ('villa', 'appartement')),
  bien TEXT NOT NULL CHECK (length(btrim(bien)) BETWEEN 2 AND 300),
  quartier TEXT NOT NULL CHECK (length(btrim(quartier)) BETWEEN 2 AND 120),
  date_visite DATE NOT NULL,
  prix NUMERIC(12, 2) NOT NULL CHECK (prix > 0 AND prix < 100000000),
  prix_unite TEXT NOT NULL CHECK (prix_unite IN ('mois', 'nuit')),
  -- Texte lu et accepté par la cliente (fixé ici, jamais envoyé par le navigateur)
  texte TEXT NOT NULL DEFAULT 'Je confirme avoir effectué une visite du bien indiqué ci-dessus avec l’agence Live In Marrakech.

Ce document confirme uniquement la présentation du bien. Il ne constitue ni une réservation, ni un engagement de location ou d’achat.',
  texte_confirmation TEXT NOT NULL DEFAULT 'Je confirme que les informations ci-dessus sont exactes.',
  -- Signature par la cliente
  statut TEXT NOT NULL DEFAULT 'a-signer' CHECK (statut IN ('a-signer', 'signe')),
  client_nom TEXT,
  client_telephone TEXT,
  client_email TEXT,
  signature TEXT CHECK (signature IS NULL OR (signature LIKE 'data:image/png;base64,%' AND length(signature) <= 400000)),
  signe_le TIMESTAMPTZ,
  empreinte TEXT,
  created_by UUID DEFAULT auth.uid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT bons_visite_etat_coherent CHECK (
    (statut = 'a-signer' AND client_nom IS NULL AND client_telephone IS NULL AND signature IS NULL AND signe_le IS NULL AND empreinte IS NULL)
    OR (statut = 'signe' AND client_nom IS NOT NULL AND client_telephone IS NOT NULL AND signature IS NOT NULL AND signe_le IS NOT NULL AND empreinte IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS bons_visite_created_at_idx ON public.bons_visite (created_at DESC);

ALTER TABLE public.bons_visite ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage visit vouchers" ON public.bons_visite;
CREATE POLICY "Admins manage visit vouchers" ON public.bons_visite
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Aucun droit pour anon. L'admin ne choisit que les champs de préparation :
-- jeton, texte, signature et horodatage restent hors de sa portée.
REVOKE ALL ON public.bons_visite FROM anon, authenticated;
GRANT SELECT, DELETE ON public.bons_visite TO authenticated;
GRANT INSERT (type_bien, bien, quartier, date_visite, prix, prix_unite) ON public.bons_visite TO authenticated;
GRANT UPDATE (type_bien, bien, quartier, date_visite, prix, prix_unite) ON public.bons_visite TO authenticated;

-- Verrou : un bon signé ne change plus, et seul signer_bon_visite() peut le signer.
CREATE OR REPLACE FUNCTION public.bons_visite_verrou()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF OLD.statut = 'signe' THEN
    RAISE EXCEPTION 'bon_deja_signe' USING HINT = 'Un bon de visite signé ne peut plus être modifié.';
  END IF;
  IF NEW.statut = 'signe' AND coalesce(current_setting('app.signature_bon', true), '') <> 'oui' THEN
    RAISE EXCEPTION 'signature_reservee' USING HINT = 'Seule la cliente peut signer, depuis son lien.';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS bons_visite_verrou ON public.bons_visite;
CREATE TRIGGER bons_visite_verrou
  BEFORE UPDATE ON public.bons_visite
  FOR EACH ROW EXECUTE FUNCTION public.bons_visite_verrou();

-- Lecture par la cliente : uniquement le bon de son jeton.
CREATE OR REPLACE FUNCTION public.bon_visite_public(p_jeton TEXT)
RETURNS TABLE (
  numero BIGINT, type_bien TEXT, bien TEXT, quartier TEXT, date_visite DATE, prix NUMERIC, prix_unite TEXT,
  texte TEXT, texte_confirmation TEXT, statut TEXT, client_nom TEXT, client_telephone TEXT, client_email TEXT,
  signature TEXT, signe_le TIMESTAMPTZ, empreinte TEXT
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT b.numero, b.type_bien, b.bien, b.quartier, b.date_visite, b.prix, b.prix_unite,
         b.texte, b.texte_confirmation, b.statut, b.client_nom, b.client_telephone, b.client_email,
         b.signature, b.signe_le, b.empreinte
  FROM public.bons_visite b
  WHERE p_jeton ~ '^[0-9a-f]{64}$' AND b.jeton = p_jeton;
$$;

-- Signature par la cliente. Date et heure prises par le serveur.
CREATE OR REPLACE FUNCTION public.signer_bon_visite(p_jeton TEXT, p_nom TEXT, p_telephone TEXT, p_email TEXT, p_signature TEXT)
RETURNS TABLE (
  numero BIGINT, type_bien TEXT, bien TEXT, quartier TEXT, date_visite DATE, prix NUMERIC, prix_unite TEXT,
  texte TEXT, texte_confirmation TEXT, statut TEXT, client_nom TEXT, client_telephone TEXT, client_email TEXT,
  signature TEXT, signe_le TIMESTAMPTZ, empreinte TEXT
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v public.bons_visite;
  v_nom TEXT := btrim(coalesce(p_nom, ''));
  v_tel TEXT := btrim(coalesce(p_telephone, ''));
  v_email TEXT := nullif(btrim(coalesce(p_email, '')), '');
  v_now TIMESTAMPTZ := now();
BEGIN
  IF p_jeton IS NULL OR p_jeton !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'bon_introuvable';
  END IF;
  SELECT * INTO v FROM public.bons_visite b WHERE b.jeton = p_jeton FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'bon_introuvable';
  END IF;
  IF v.statut = 'signe' THEN
    RAISE EXCEPTION 'bon_deja_signe';
  END IF;
  IF length(v_nom) NOT BETWEEN 2 AND 120 THEN
    RAISE EXCEPTION 'nom_invalide';
  END IF;
  IF v_tel !~ '^\+[0-9]{1,4} [0-9]{6,14}$' THEN
    RAISE EXCEPTION 'telephone_invalide';
  END IF;
  IF v_email IS NOT NULL AND (length(v_email) > 254 OR v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$') THEN
    RAISE EXCEPTION 'email_invalide';
  END IF;
  IF p_signature IS NULL OR p_signature NOT LIKE 'data:image/png;base64,%' OR length(p_signature) NOT BETWEEN 200 AND 400000 THEN
    RAISE EXCEPTION 'signature_invalide';
  END IF;

  PERFORM set_config('app.signature_bon', 'oui', true);
  UPDATE public.bons_visite b SET
    statut = 'signe',
    client_nom = v_nom,
    client_telephone = v_tel,
    client_email = v_email,
    signature = p_signature,
    signe_le = v_now,
    empreinte = encode(sha256(convert_to(concat_ws('|',
      v.numero, v.type_bien, v.bien, v.quartier, v.date_visite, v.prix, v.prix_unite, v.texte, v.texte_confirmation,
      v_nom, v_tel, coalesce(v_email, ''), p_signature,
      to_char(v_now AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')), 'UTF8')), 'hex')
  WHERE b.id = v.id;
  PERFORM set_config('app.signature_bon', '', true);

  RETURN QUERY SELECT * FROM public.bon_visite_public(p_jeton);
END;
$$;

REVOKE ALL ON FUNCTION public.bon_visite_public(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.signer_bon_visite(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.bon_visite_public(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.signer_bon_visite(TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;

-- ═══ 20261103_bons_visite_liens_courts.sql ═══
-- Liens courts pour les bons de visite : /bon/k7m2x9qp4wza au lieu de /bon-visite/<64 caractères>.
-- Jeton de 12 caractères (alphabet de 32 signes sans 0/o/1/l : 60 bits aléatoires), toujours impossible à deviner.
-- Les bons déjà envoyés gardent leur jeton long : les deux formats restent acceptés.
-- À coller dans Supabase → SQL Editor après 20261102_bons_visite.sql. Idempotent. Annulation : 20261103_bons_visite_liens_courts_down.sql

CREATE OR REPLACE FUNCTION public.jeton_bon_court()
RETURNS TEXT LANGUAGE plpgsql VOLATILE AS $$
DECLARE
  alphabet CONSTANT TEXT := 'abcdefghijkmnpqrstuvwxyz23456789';
  -- Octets entièrement aléatoires de deux UUID v4 (on évite ceux qui portent la version et la variante).
  octets BYTEA := uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid());
  positions CONSTANT INT[] := ARRAY[0, 1, 2, 3, 4, 5, 7, 9, 10, 11, 12, 13];
  resultat TEXT := '';
  i INT;
BEGIN
  FOREACH i IN ARRAY positions LOOP
    resultat := resultat || substr(alphabet, (get_byte(octets, i) % 32) + 1, 1);
  END LOOP;
  RETURN resultat;
END;
$$;

ALTER TABLE public.bons_visite ALTER COLUMN jeton SET DEFAULT public.jeton_bon_court();

-- Tous les bons passent au lien court, y compris ceux déjà créés (signés ou non).
-- Le jeton ne fait pas partie de l'empreinte SHA-256 : le contenu signé reste intact.
-- Le verrou des bons signés est suspendu le temps de cette seule mise à jour.
ALTER TABLE public.bons_visite DISABLE TRIGGER bons_visite_verrou;
UPDATE public.bons_visite SET jeton = public.jeton_bon_court() WHERE jeton ~ '^[0-9a-f]{64}$';
ALTER TABLE public.bons_visite ENABLE TRIGGER bons_visite_verrou;

-- Lecture par la cliente : uniquement le bon de son jeton.
CREATE OR REPLACE FUNCTION public.bon_visite_public(p_jeton TEXT)
RETURNS TABLE (
  numero BIGINT, type_bien TEXT, bien TEXT, quartier TEXT, date_visite DATE, prix NUMERIC, prix_unite TEXT,
  texte TEXT, texte_confirmation TEXT, statut TEXT, client_nom TEXT, client_telephone TEXT, client_email TEXT,
  signature TEXT, signe_le TIMESTAMPTZ, empreinte TEXT
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT b.numero, b.type_bien, b.bien, b.quartier, b.date_visite, b.prix, b.prix_unite,
         b.texte, b.texte_confirmation, b.statut, b.client_nom, b.client_telephone, b.client_email,
         b.signature, b.signe_le, b.empreinte
  FROM public.bons_visite b
  WHERE p_jeton ~ '^([0-9a-f]{64}|[a-z2-9]{12})$' AND b.jeton = p_jeton;
$$;

-- Signature par la cliente. Date et heure prises par le serveur.
CREATE OR REPLACE FUNCTION public.signer_bon_visite(p_jeton TEXT, p_nom TEXT, p_telephone TEXT, p_email TEXT, p_signature TEXT)
RETURNS TABLE (
  numero BIGINT, type_bien TEXT, bien TEXT, quartier TEXT, date_visite DATE, prix NUMERIC, prix_unite TEXT,
  texte TEXT, texte_confirmation TEXT, statut TEXT, client_nom TEXT, client_telephone TEXT, client_email TEXT,
  signature TEXT, signe_le TIMESTAMPTZ, empreinte TEXT
)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v public.bons_visite;
  v_nom TEXT := btrim(coalesce(p_nom, ''));
  v_tel TEXT := btrim(coalesce(p_telephone, ''));
  v_email TEXT := nullif(btrim(coalesce(p_email, '')), '');
  v_now TIMESTAMPTZ := now();
BEGIN
  IF p_jeton IS NULL OR p_jeton !~ '^([0-9a-f]{64}|[a-z2-9]{12})$' THEN
    RAISE EXCEPTION 'bon_introuvable';
  END IF;
  SELECT * INTO v FROM public.bons_visite b WHERE b.jeton = p_jeton FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'bon_introuvable';
  END IF;
  IF v.statut = 'signe' THEN
    RAISE EXCEPTION 'bon_deja_signe';
  END IF;
  IF length(v_nom) NOT BETWEEN 2 AND 120 THEN
    RAISE EXCEPTION 'nom_invalide';
  END IF;
  IF v_tel !~ '^\+[0-9]{1,4} [0-9]{6,14}$' THEN
    RAISE EXCEPTION 'telephone_invalide';
  END IF;
  IF v_email IS NOT NULL AND (length(v_email) > 254 OR v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$') THEN
    RAISE EXCEPTION 'email_invalide';
  END IF;
  IF p_signature IS NULL OR p_signature NOT LIKE 'data:image/png;base64,%' OR length(p_signature) NOT BETWEEN 200 AND 400000 THEN
    RAISE EXCEPTION 'signature_invalide';
  END IF;

  PERFORM set_config('app.signature_bon', 'oui', true);
  UPDATE public.bons_visite b SET
    statut = 'signe',
    client_nom = v_nom,
    client_telephone = v_tel,
    client_email = v_email,
    signature = p_signature,
    signe_le = v_now,
    empreinte = encode(sha256(convert_to(concat_ws('|',
      v.numero, v.type_bien, v.bien, v.quartier, v.date_visite, v.prix, v.prix_unite, v.texte, v.texte_confirmation,
      v_nom, v_tel, coalesce(v_email, ''), p_signature,
      to_char(v_now AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')), 'UTF8')), 'hex')
  WHERE b.id = v.id;
  PERFORM set_config('app.signature_bon', '', true);

  RETURN QUERY SELECT * FROM public.bon_visite_public(p_jeton);
END;
$$;

REVOKE ALL ON FUNCTION public.bon_visite_public(TEXT) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.signer_bon_visite(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.bon_visite_public(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.signer_bon_visite(TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';

-- ═══ 20261104_bons_visite_numero_110.sql ═══
-- Les nouveaux bons de visite sont numérotés à partir de BV-0110.
-- Les bons déjà créés gardent leur numéro (il fait partie de l'empreinte des bons signés).
-- Idempotent : ne recule jamais la numérotation.
DO $$
BEGIN
  IF coalesce((SELECT max(numero) FROM public.bons_visite), 0) < 110 THEN
    ALTER TABLE public.bons_visite ALTER COLUMN numero RESTART WITH 110;
  END IF;
END;
$$;

-- Bons de visite : texte général (visite sur place ou à distance), sans « virtuelle ».
-- Change le texte par défaut et met à jour les bons pas encore signés.
-- Les bons déjà signés gardent le texte accepté (verrouillés par trigger).
-- À coller dans Supabase → SQL Editor. Idempotent. Annulation : 20261103_bons_visite_texte_down.sql
BEGIN;

ALTER TABLE public.bons_visite ALTER COLUMN texte SET DEFAULT 'Je confirme avoir effectué une visite du bien indiqué ci-dessus avec l’agence Live In Marrakech.

Ce document confirme uniquement la présentation du bien. Il ne constitue ni une réservation, ni un engagement de location ou d’achat.';

UPDATE public.bons_visite
SET texte = replace(texte, 'une visite virtuelle du bien', 'une visite du bien')
WHERE statut = 'a-signer' AND texte LIKE '%une visite virtuelle du bien%';

NOTIFY pgrst, 'reload schema';
COMMIT;

-- ═══ 20261104_biens_conclusion.sql ═══
-- Fiche « Déjà loué / vendu » saisie dans l'admin (liste des biens → « Marquer « Déjà loué / vendu »… »).
-- Profil ANONYME choisi dans des listes (type de client + nationalité, jamais de nom : loi 09-08),
-- montant conclu et mois. Le site public compose la phrase en FR/EN/ES (src/lib/dealProfile.ts).
-- Reprend aussi les fiches déjà saisies dans src/content/propertyDeals.json.
-- À coller dans Supabase → SQL Editor. Idempotent. Annulation : 20261104_biens_conclusion_down.sql

ALTER TABLE public.properties_v2
  ADD COLUMN IF NOT EXISTS conclusion_client TEXT,
  ADD COLUMN IF NOT EXISTS conclusion_nationalite TEXT,
  ADD COLUMN IF NOT EXISTS conclusion_montant NUMERIC,
  ADD COLUMN IF NOT EXISTS conclusion_mois TEXT;

ALTER TABLE public.properties_v2 DROP CONSTRAINT IF EXISTS properties_v2_conclusion_check;
ALTER TABLE public.properties_v2 ADD CONSTRAINT properties_v2_conclusion_check CHECK (
  (conclusion_client IS NULL OR conclusion_client IN ('couple', 'famille', 'client', 'cliente', 'entreprise'))
  AND (conclusion_nationalite IS NULL OR conclusion_nationalite ~ '^[a-z]{3,20}$')
  AND (conclusion_montant IS NULL OR conclusion_montant > 0)
  AND (conclusion_mois IS NULL OR conclusion_mois ~ '^[0-9]{4}-(0[1-9]|1[0-2])$')
);

-- Fiches existantes (src/content/propertyDeals.json), seulement si rien n'est encore saisi en base.
UPDATE public.properties_v2 p SET
  conclusion_client = d.client, conclusion_nationalite = d.nat, conclusion_montant = d.montant, conclusion_mois = d.mois
FROM (VALUES
  ('28342b88-f26c-48fc-be40-52cb54342e9b'::uuid, 'cliente', 'francaise', 10000, NULL),
  ('ccb89162-f950-4f65-b33b-2d1f7a551153'::uuid, 'couple', 'belge', 16000, NULL),
  ('5909c6c4-a5e9-4502-80c9-be6b944f737b'::uuid, 'couple', 'francaise', 12000, NULL),
  ('a570cfc9-6859-41e2-9e83-0e5d49e88837'::uuid, 'client', 'francaise', 13000, '2026-09')
) AS d(id, client, nat, montant, mois)
WHERE p.id = d.id AND p.conclusion_client IS NULL AND p.conclusion_montant IS NULL AND p.conclusion_mois IS NULL;

NOTIFY pgrst, 'reload schema';

-- ============================================================================
-- Contrats de location signés à distance (migration 20261223_contrats_signature.sql)
-- ============================================================================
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

-- ============================================================================
-- Contrats : lien de suivi de l'agence (migration 20261223_contrats_signature_suivi.sql)
-- ============================================================================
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

-- ============================================================================
-- Contrats : signature simplifiée (résumé, PDF d'origine, signataires qui ne reçoivent rien) (migration 20261223_contrats_signature_v2.sql)
-- ============================================================================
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
