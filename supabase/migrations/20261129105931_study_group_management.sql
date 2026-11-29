-- Group visibility and membership are enforced in the database, not just in the UI.
-- All roster changes lock the row and update its chat in the same transaction.
DROP POLICY IF EXISTS study_groups_select ON public.study_groups;
CREATE POLICY study_groups_select ON public.study_groups FOR SELECT TO authenticated
  USING (NOT is_private OR user_id = (SELECT auth.uid())::text OR member_ids @> jsonb_build_array((SELECT auth.uid())::text));
DROP POLICY IF EXISTS study_groups_update ON public.study_groups;
DROP POLICY IF EXISTS study_groups_delete ON public.study_groups;
DROP POLICY IF EXISTS study_groups_insert ON public.study_groups;

CREATE OR REPLACE FUNCTION public.create_study_group(p_id text, p_name text, p_subject text, p_description text, p_private boolean, p_exam text, p_code text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE caller text := auth.uid()::text; member jsonb; g public.study_groups%ROWTYPE;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
  IF length(trim(p_name)) NOT BETWEEN 1 AND 60 OR length(p_id) > 100 OR length(p_code) <> 6 THEN RAISE EXCEPTION 'Invalid group details'; END IF;
  SELECT jsonb_build_object('id', id, 'name', name, 'avatar', coalesce(avatar,''), 'role', role) INTO member FROM public.profiles WHERE id = caller;
  IF member IS NULL THEN RAISE EXCEPTION 'Profile not found'; END IF;
  INSERT INTO public.study_groups(id,user_id,name,subject,description,is_private,target_exam,join_code,member_ids,members,announcements)
    VALUES (p_id,caller,trim(p_name),left(coalesce(p_subject,'General'),60),left(coalesce(p_description,''),400),coalesce(p_private,false),p_exam,upper(p_code),jsonb_build_array(caller),jsonb_build_array(member),'[]'::jsonb)
    RETURNING * INTO g;
  RETURN to_jsonb(g);
END $$;

CREATE OR REPLACE FUNCTION public.join_study_group(p_code text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE caller text := auth.uid()::text; g public.study_groups%ROWTYPE; member jsonb;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
  SELECT * INTO g FROM public.study_groups WHERE upper(join_code) = upper(trim(p_code)) AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'No group with that code'; END IF;
  SELECT jsonb_build_object('id',id,'name',name,'avatar',coalesce(avatar,''),'role',role) INTO member FROM public.profiles WHERE id = caller;
  IF member IS NULL THEN RAISE EXCEPTION 'Profile not found'; END IF;
  IF NOT g.member_ids @> jsonb_build_array(caller) THEN
    UPDATE public.study_groups SET member_ids = member_ids || jsonb_build_array(caller), members = members || jsonb_build_array(member)
      WHERE id = g.id RETURNING * INTO g;
  END IF;
  UPDATE public.chat_channels SET participant_ids = ARRAY(SELECT jsonb_array_elements_text(g.member_ids))
    WHERE id = coalesce(g.channel_id, 'ch_grp_' || g.id) AND type = 'class_group' AND class_id = g.id;
  RETURN to_jsonb(g);
END $$;

CREATE OR REPLACE FUNCTION public.manage_study_group(p_group_id text, p_action text, p_member_id text DEFAULT NULL, p_text text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE caller text := auth.uid()::text; g public.study_groups%ROWTYPE; target text; announcement jsonb;
BEGIN
  IF caller IS NULL THEN RAISE EXCEPTION 'Sign in first'; END IF;
  SELECT * INTO g FROM public.study_groups WHERE id = p_group_id AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Group not found'; END IF;
  IF p_action = 'leave' THEN
    IF g.user_id = caller THEN RAISE EXCEPTION 'Owner must delete the group instead of leaving'; END IF;
    IF NOT g.member_ids @> jsonb_build_array(caller) THEN RAISE EXCEPTION 'Not a member'; END IF;
    target := caller;
  ELSIF p_action = 'remove' THEN
    IF g.user_id <> caller THEN RAISE EXCEPTION 'Only the owner can remove members'; END IF;
    IF p_member_id IS NULL OR p_member_id = caller OR NOT g.member_ids @> jsonb_build_array(p_member_id) THEN RAISE EXCEPTION 'Invalid member'; END IF;
    target := p_member_id;
  ELSIF p_action = 'delete' THEN
    IF g.user_id <> caller THEN RAISE EXCEPTION 'Only the owner can delete this group'; END IF;
    -- Delete the group chat and its messages as well, rather than leaving a
    -- readable orphan channel after membership disappears.
    DELETE FROM public.chat_messages WHERE channel_id = coalesce(g.channel_id, 'ch_grp_' || g.id)
      AND EXISTS (SELECT 1 FROM public.chat_channels c WHERE c.id = chat_messages.channel_id AND c.type = 'class_group' AND c.class_id = g.id);
    DELETE FROM public.chat_channels WHERE id = coalesce(g.channel_id, 'ch_grp_' || g.id) AND type = 'class_group' AND class_id = g.id;
    DELETE FROM public.study_groups WHERE id = g.id;
    RETURN jsonb_build_object('deleted',true);
  ELSIF p_action = 'announce' THEN
    IF g.user_id <> caller THEN RAISE EXCEPTION 'Only the owner can post announcements'; END IF;
    IF length(trim(coalesce(p_text,''))) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Invalid announcement'; END IF;
    SELECT jsonb_build_object('id',md5(random()::text || clock_timestamp()::text),'text',trim(p_text),'authorName',name,'at',now()) INTO announcement FROM public.profiles WHERE id = caller;
    UPDATE public.study_groups SET announcements = (SELECT coalesce(jsonb_agg(value ORDER BY ord), '[]'::jsonb) FROM jsonb_array_elements(jsonb_build_array(announcement) || announcements) WITH ORDINALITY AS a(value,ord) WHERE ord <= 40)
      WHERE id = g.id RETURNING * INTO g;
    RETURN to_jsonb(g);
  ELSE RAISE EXCEPTION 'Invalid action'; END IF;
  UPDATE public.study_groups SET
    member_ids = (SELECT coalesce(jsonb_agg(value), '[]'::jsonb) FROM jsonb_array_elements(member_ids) WHERE value <> to_jsonb(target)),
    members = (SELECT coalesce(jsonb_agg(value), '[]'::jsonb) FROM jsonb_array_elements(members) WHERE value->>'id' <> target)
    WHERE id = g.id RETURNING * INTO g;
  UPDATE public.chat_channels SET participant_ids = ARRAY(SELECT jsonb_array_elements_text(g.member_ids))
    WHERE id = coalesce(g.channel_id, 'ch_grp_' || g.id) AND type = 'class_group' AND class_id = g.id;
  RETURN to_jsonb(g);
END $$;

REVOKE ALL ON FUNCTION public.create_study_group(text,text,text,text,boolean,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.join_study_group(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.manage_study_group(text,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_study_group(text,text,text,text,boolean,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_study_group(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.manage_study_group(text,text,text,text) TO authenticated;

-- A stale chat client must not restore a removed member (or add a stranger).
-- Group-channel membership and moderator always come from the locked group.
CREATE OR REPLACE FUNCTION public.guard_study_group_channel() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE g public.study_groups%ROWTYPE; old_group text;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    SELECT id INTO old_group FROM public.study_groups WHERE id = OLD.class_id AND OLD.type = 'class_group';
    IF old_group IS NOT NULL AND (NEW.id <> OLD.id OR NEW.class_id IS DISTINCT FROM OLD.class_id OR NEW.type <> OLD.type) THEN
      RAISE EXCEPTION 'Cannot change study group channel identity';
    END IF;
  END IF;
  IF NEW.type <> 'class_group' AND NEW.id NOT LIKE 'ch_grp_%' THEN RETURN NEW; END IF;
  SELECT * INTO g FROM public.study_groups WHERE id = NEW.class_id AND deleted_at IS NULL;
  IF NOT FOUND THEN
    IF NEW.id LIKE 'ch_grp_%' OR old_group IS NOT NULL THEN RAISE EXCEPTION 'Group not found'; END IF;
    RETURN NEW; -- an ordinary school class channel
  END IF;
  IF NEW.type <> 'class_group' OR NEW.id <> coalesce(g.channel_id, 'ch_grp_' || g.id) THEN RAISE EXCEPTION 'Invalid study group channel'; END IF;
  IF TG_OP = 'INSERT' AND NOT g.member_ids @> jsonb_build_array(auth.uid()::text) THEN RAISE EXCEPTION 'Not a group member'; END IF;
  NEW.participant_ids := ARRAY(SELECT jsonb_array_elements_text(g.member_ids));
  NEW.moderator_id := g.user_id;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_guard_study_group_channel ON public.chat_channels;
CREATE TRIGGER trg_guard_study_group_channel BEFORE INSERT OR UPDATE ON public.chat_channels FOR EACH ROW EXECUTE FUNCTION public.guard_study_group_channel();
