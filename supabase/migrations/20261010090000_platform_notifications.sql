-- Platform-admin notifications: private, persistent role-targeted messages.
-- Only server routes using the service-role key may read or write this table;
-- recipients receive only notices addressed to their verified role.

CREATE TABLE IF NOT EXISTS public.platform_notifications (
  id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 90),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 360),
  target_role text NOT NULL CHECK (target_role IN ('all', 'student', 'parent', 'teacher', 'institution_admin')),
  click_url text NOT NULL DEFAULT '/' CHECK (click_url LIKE '/%' AND click_url NOT LIKE '//%'),
  created_by text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '7 days')
);

ALTER TABLE public.platform_notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.platform_notifications FROM anon, authenticated;
GRANT ALL ON TABLE public.platform_notifications TO service_role;

CREATE INDEX IF NOT EXISTS idx_platform_notifications_audience_created
  ON public.platform_notifications (target_role, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_platform_notifications_expiry
  ON public.platform_notifications (expires_at);

NOTIFY pgrst, 'reload schema';
