-- Ajouter le type Bureau sans modifier les données ni les droits d'accès.
BEGIN;
ALTER TABLE public.properties_v2 DROP CONSTRAINT IF EXISTS properties_v2_type_check;
ALTER TABLE public.properties_v2 ADD CONSTRAINT properties_v2_type_check
  CHECK (type IN ('villa', 'appartement', 'riad', 'maison', 'terrain', 'bureau'));
NOTIFY pgrst, 'reload schema';
COMMIT;
