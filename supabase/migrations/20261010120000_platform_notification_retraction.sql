-- Platform Admin can retract an active notice without deleting its history.
-- Retraction is auditable on the original row and stops future recipient reads.

ALTER TABLE public.platform_notifications
  ADD COLUMN IF NOT EXISTS retracted_at timestamptz;
ALTER TABLE public.platform_notifications
  ADD COLUMN IF NOT EXISTS retracted_by text;
ALTER TABLE public.platform_notifications
  ADD COLUMN IF NOT EXISTS retracted_by_email text;
ALTER TABLE public.platform_notifications
  ADD COLUMN IF NOT EXISTS retraction_reason text;

ALTER TABLE public.platform_notifications
  DROP CONSTRAINT IF EXISTS platform_notifications_retraction_complete_check;
ALTER TABLE public.platform_notifications
  ADD CONSTRAINT platform_notifications_retraction_complete_check
  CHECK (
    (retracted_at IS NULL AND retracted_by IS NULL AND retracted_by_email IS NULL AND retraction_reason IS NULL)
    OR (
      retracted_at IS NOT NULL
      AND nullif(btrim(retracted_by), '') IS NOT NULL
      AND nullif(btrim(retracted_by_email), '') IS NOT NULL
      AND retraction_reason IS NOT NULL
      AND char_length(btrim(retraction_reason)) BETWEEN 3 AND 500
    )
  );

CREATE INDEX IF NOT EXISTS idx_platform_notifications_active_expiry
  ON public.platform_notifications (target_role, expires_at)
  WHERE retracted_at IS NULL;

NOTIFY pgrst, 'reload schema';
