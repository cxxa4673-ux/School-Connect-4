-- Joining cannot be an upsert: INSERT is owner-only and UPDATE requires
-- existing membership. Atomically add only the caller; never trust a supplied
-- roster, owner id, name or role. Also update an already-created group chat.
CREATE OR REPLACE FUNCTION public.join_study_group(p_code text)
RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  caller text := auth.uid()::text;
  g public.study_groups%ROWTYPE;
  member jsonb;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Sign in to join a group'; END IF;
  SELECT * INTO g FROM public.study_groups
    WHERE upper(join_code) = upper(trim(p_code)) FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'No group with that code'; END IF;
  SELECT jsonb_build_object('id', id, 'name', name, 'avatar', avatar, 'role', role)
    INTO member FROM public.profiles WHERE id = caller;
  IF member IS NULL THEN RAISE EXCEPTION 'Profile not found'; END IF;
  IF NOT g.member_ids @> jsonb_build_array(caller) THEN
    UPDATE public.study_groups SET
      member_ids = member_ids || jsonb_build_array(caller),
      members = members || jsonb_build_array(member)
      WHERE id = g.id RETURNING * INTO g;
  END IF;
  UPDATE public.chat_channels SET participant_ids = array_append(participant_ids, caller)
    WHERE id = coalesce(g.channel_id, 'ch_grp_' || g.id)
      -- channel_id is editable data, not authority to join an arbitrary chat.
      AND type = 'class_group' AND class_id = g.id AND moderator_id = g.user_id
      AND NOT (coalesce(participant_ids, ARRAY[]::text[]) @> ARRAY[caller]);
  RETURN to_jsonb(g);
END;
$$;
REVOKE ALL ON FUNCTION public.join_study_group(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_study_group(text) TO authenticated;

-- History and percentile queries filter on these fields.
CREATE INDEX IF NOT EXISTS idx_test_attempts_test_score ON public.test_attempts(test_id, score);
CREATE INDEX IF NOT EXISTS idx_profiles_directory_role_name ON public.profiles(role, name);
