-- Private command queue for the authenticated dashboard owner.
-- Run once in the project's SQL Editor; this migration is additive and repeatable.
BEGIN;
CREATE TABLE IF NOT EXISTS public.ai_commands (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id),
  task_code TEXT NOT NULL CHECK (task_code IN ('T01','T02','T03','T04','T05','T06','T07','T08','T09','T10','T11','T12','T13','T14','T15','T16','T17','T18','T19')),
  property_id TEXT CHECK (property_id IS NULL OR length(property_id) BETWEEN 1 AND 120),
  property_label TEXT CHECK (property_label IS NULL OR length(property_label) BETWEEN 1 AND 300),
  instructions TEXT NOT NULL DEFAULT '' CHECK (length(instructions) <= 4000),
  mode TEXT NOT NULL DEFAULT 'prepare' CHECK (mode IN ('prepare','execute')),
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','needs_attention','done','failed','cancelled')),
  result TEXT NOT NULL DEFAULT '' CHECK (length(result) <= 6000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS ai_commands_owner_queue_idx ON public.ai_commands(created_by, status, created_at);

ALTER TABLE public.ai_commands ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Own admin commands read" ON public.ai_commands;
CREATE POLICY "Own admin commands read" ON public.ai_commands FOR SELECT TO authenticated
  USING (public.is_admin() AND created_by = auth.uid());
DROP POLICY IF EXISTS "Own admin commands submit" ON public.ai_commands;
CREATE POLICY "Own admin commands submit" ON public.ai_commands FOR INSERT TO authenticated
  WITH CHECK (public.is_admin() AND created_by = auth.uid() AND status = 'queued' AND result = '');
DROP POLICY IF EXISTS "Own admin commands update" ON public.ai_commands;
CREATE POLICY "Own admin commands update" ON public.ai_commands FOR UPDATE TO authenticated
  USING (public.is_admin() AND created_by = auth.uid())
  WITH CHECK (public.is_admin() AND created_by = auth.uid());

-- An account may only insert command inputs and update its own status/result.
-- Do not expose a public command endpoint, token, or deletion permission.
REVOKE ALL ON public.ai_commands FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.ai_commands TO authenticated;
GRANT INSERT (id, task_code, property_id, property_label, instructions, mode) ON public.ai_commands TO authenticated;
GRANT UPDATE (status, result) ON public.ai_commands TO authenticated;

CREATE OR REPLACE FUNCTION public.ai_command_transition()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NOT (
    (OLD.status = 'queued' AND NEW.status IN ('running', 'cancelled')) OR
    (OLD.status = 'running' AND NEW.status IN ('done', 'needs_attention', 'failed')) OR
    (OLD.status = 'needs_attention' AND NEW.status = 'cancelled')
  ) THEN
    RAISE EXCEPTION 'Transition de commande non autorisée';
  END IF;
  IF NEW.status IN ('done', 'needs_attention', 'failed') AND length(btrim(NEW.result)) = 0 THEN
    RAISE EXCEPTION 'Le résultat est obligatoire';
  END IF;
  IF NEW.status = 'running' THEN
    NEW.started_at := now();
  ELSIF NEW.status IN ('done', 'failed', 'cancelled') THEN
    NEW.completed_at := now();
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS ai_command_transition_guard ON public.ai_commands;
CREATE TRIGGER ai_command_transition_guard BEFORE UPDATE ON public.ai_commands
  FOR EACH ROW EXECUTE FUNCTION public.ai_command_transition();
COMMIT;
