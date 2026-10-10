-- Preserve publisher identity on notice rows and index recent retractions for
-- the protected Platform Admin audit feed. Existing notices keep their actor ID;
-- only new publishes record the verified email address.

ALTER TABLE public.platform_notifications
  ADD COLUMN IF NOT EXISTS created_by_email text;

CREATE INDEX IF NOT EXISTS idx_platform_notifications_retracted_at
  ON public.platform_notifications (retracted_at DESC)
  WHERE retracted_at IS NOT NULL;

NOTIFY pgrst, 'reload schema';
