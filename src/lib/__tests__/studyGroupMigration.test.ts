/** @vitest-environment node */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

// Execute the migration in PostgreSQL (PGlite), with RLS and independent callers.
let db:PGlite;
const as = async (user:string, sql:string) => {
  await db.exec(`SET ROLE authenticated; SET request.jwt.claim.sub = '${user}'`);
  try { return await db.query(sql); } finally { await db.exec('RESET ROLE'); }
};
beforeAll(async()=>{
  db=new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS text LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'') $$;
    GRANT USAGE ON SCHEMA public,auth TO authenticated,anon; GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated,anon;
    CREATE TABLE public.profiles(id text primary key,name text,avatar text,role text);
    CREATE TABLE public.study_groups(id text primary key,user_id text not null,name text not null,subject text,description text,join_code text unique,is_private bool,member_ids jsonb,members jsonb,announcements jsonb,channel_id text,target_exam text,created_at timestamptz default now(),deleted_at timestamptz);
    CREATE TABLE public.chat_channels(id text primary key,type text,class_id text,participant_ids text[],moderator_id text);
    CREATE TABLE public.chat_messages(id text primary key,channel_id text);
    ALTER TABLE public.study_groups ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.chat_channels ENABLE ROW LEVEL SECURITY;
    CREATE POLICY channel_read ON public.chat_channels FOR SELECT TO authenticated USING (auth.uid()=ANY(participant_ids) OR moderator_id=auth.uid());
    CREATE POLICY channel_insert ON public.chat_channels FOR INSERT TO authenticated WITH CHECK (auth.uid()=ANY(participant_ids) OR moderator_id=auth.uid());
    CREATE POLICY channel_update ON public.chat_channels FOR UPDATE TO authenticated USING (auth.uid()=ANY(participant_ids) OR moderator_id=auth.uid());
    GRANT SELECT,INSERT,UPDATE,DELETE ON public.study_groups,public.chat_channels,public.chat_messages TO authenticated;
    INSERT INTO profiles VALUES ('owner','Owner','','student'),('peer','Peer','','student'),('outsider','Outsider','','student');
  `);
  await db.exec(readFileSync('supabase/migrations/20261129105931_study_group_management.sql','utf8'));
},15000);
afterAll(async()=>{await db.close();});
describe('study group database permissions',()=>{
 it('enforces privacy and atomic membership, rejects unauthorized actions, and revokes chat access',async()=>{
   await as('owner',`SELECT create_study_group('g1','Secret','Physics','test',true,'JEE','ABC123')`);
   expect((await as('outsider','SELECT * FROM study_groups')).rows).toHaveLength(0);
   await expect(as('outsider',`INSERT INTO chat_channels VALUES ('ch_grp_g1','class_group','g1',ARRAY['outsider'],'outsider')`)).rejects.toThrow();
   await expect(as('owner',`SELECT manage_study_group('g1','leave',null,null)`)).rejects.toThrow();
   await as('peer',`SELECT join_study_group('ABC123')`);
   expect((await as('peer','SELECT * FROM study_groups')).rows).toHaveLength(1);
   await as('peer',`INSERT INTO chat_channels VALUES ('ch_grp_g1','class_group','g1',ARRAY['peer','outsider'],'peer')`);
   let row=(await db.query<{moderator_id:string,participant_ids:string[]}>('SELECT * FROM chat_channels')).rows[0];
   expect(row.moderator_id).toBe('owner');expect(row.participant_ids).toEqual(['owner','peer']);
   await as('peer',`UPDATE chat_channels SET participant_ids=ARRAY['owner','peer','outsider'], moderator_id='peer' WHERE id='ch_grp_g1'`);
   row=(await db.query<{moderator_id:string,participant_ids:string[]}>('SELECT * FROM chat_channels')).rows[0];
   expect(row.participant_ids).toEqual(['owner','peer']);expect(row.moderator_id).toBe('owner');
   await expect(as('peer',`SELECT manage_study_group('g1','remove','owner',null)`)).rejects.toThrow();
   await expect(as('peer',`SELECT manage_study_group('g1','delete',null,null)`)).rejects.toThrow();
   await as('peer',`UPDATE study_groups SET user_id='peer' WHERE id='g1'`);
   expect((await db.query<{user_id:string}>('SELECT user_id FROM study_groups')).rows[0].user_id).toBe('owner');
   await as('owner',`SELECT manage_study_group('g1','remove','peer',null)`);
   expect((await as('peer','SELECT * FROM study_groups')).rows).toHaveLength(0);
   expect((await as('peer','SELECT * FROM chat_channels')).rows).toHaveLength(0);
   await as('peer',`SELECT join_study_group('ABC123')`);
   await as('peer',`SELECT manage_study_group('g1','leave',null,null)`);
   expect((await as('peer','SELECT * FROM chat_channels')).rows).toHaveLength(0);
   await as('owner',`SELECT manage_study_group('g1','announce',null,'Hello')`);
   await db.exec(`INSERT INTO chat_messages VALUES ('m1','ch_grp_g1')`);
   await as('owner',`SELECT manage_study_group('g1','delete',null,null)`);
   expect((await db.query('SELECT * FROM chat_channels')).rows).toHaveLength(0);
   expect((await db.query('SELECT * FROM chat_messages')).rows).toHaveLength(0);
   await as('owner',`SELECT create_study_group('g2','Public','Physics','test',false,'JEE','DEF456')`);
   expect((await as('outsider','SELECT * FROM study_groups')).rows).toHaveLength(1);
 });
});
