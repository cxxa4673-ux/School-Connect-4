-- Chat membership lockdown.
--
-- Client rendering now uses the same rule as channel_member_select: a channel is
-- visible only to an explicit participant or moderator. Reinstate the matching
-- INSERT boundary for messages as well. Migration 016 introduced it, but 022
-- later replaced it with `sender_id = auth.uid()` only; with a guessed channel
-- id, any authenticated account could consequently inject a row into somebody
-- else's conversation even though it could not read that conversation.

DROP POLICY IF EXISTS "message_insert_own" ON public.chat_messages;
DROP POLICY IF EXISTS "message_insert_member" ON public.chat_messages;

CREATE POLICY "message_insert_member" ON public.chat_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = (select auth.uid())::text
    AND EXISTS (
      SELECT 1
      FROM public.chat_channels c
      WHERE c.id = chat_messages.channel_id
        AND (
          c.participant_ids && ARRAY[(select auth.uid())::text]
          OR c.moderator_id = (select auth.uid())::text
        )
    )
  );

-- Keep sender edits membership-bound too. The separate
-- message_update_reactions policy + reactions-only trigger still permits a
-- channel member to react without permitting them to edit somebody else's text.
DROP POLICY IF EXISTS "message_update_own" ON public.chat_messages;
CREATE POLICY "message_update_own" ON public.chat_messages
  FOR UPDATE TO authenticated
  USING (
    sender_id = (select auth.uid())::text
    AND EXISTS (
      SELECT 1
      FROM public.chat_channels c
      WHERE c.id = chat_messages.channel_id
        AND (
          c.participant_ids && ARRAY[(select auth.uid())::text]
          OR c.moderator_id = (select auth.uid())::text
        )
    )
  )
  WITH CHECK (
    sender_id = (select auth.uid())::text
    AND EXISTS (
      SELECT 1
      FROM public.chat_channels c
      WHERE c.id = chat_messages.channel_id
        AND (
          c.participant_ids && ARRAY[(select auth.uid())::text]
          OR c.moderator_id = (select auth.uid())::text
        )
    )
  );
