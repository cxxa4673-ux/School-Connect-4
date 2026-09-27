import type { Express, Request } from 'express';
import type { SupabaseClient } from '@supabase/supabase-js';

/** All cross-account affiliation writes are authenticated server operations.
 * Never trust the identity or institutional snapshot supplied by a browser. */
export function registerInstitutionLinks(app: Express, auth: any, limiter: any, getDb: () => SupabaseClient | null) {
  const pending = (r: any) => r?.status === 'pending';
  const array = (x: any): any[] => Array.isArray(x) ? x : [];
  const linked = (p: any) => p.institution_id && p.institution_id !== 'indep';
  const mask = (email: string) => email ? email.replace(/^(.).*(@.*)$/, '$1***$2') : undefined;
  for (const action of ['lookup', 'request', 'respond', 'invite', 'invite-respond', 'cancel', 'withdraw', 'refresh', 'dismiss']) {
    app.post(`/api/institution-link/${action}`, auth, limiter, async (req: Request, res) => {
      try {
        const db = getDb();
        if (!db) return res.status(503).json({ ok: false, message: 'Institution linking backend is not configured.' });
        const uid = String((req as any).user?.id || '');
        const one = async (table: string, column: string, value: string) => {
          const { data, error } = await db.from(table).select('*').eq(column, value).limit(1).maybeSingle();
          if (error) throw error;
          return data as any;
        };
        const caller = await one('profiles', 'id', uid);
        if (!caller) return res.status(403).json({ ok: false, message: 'Account not found.' });
        const fail = (message: string) => res.status(400).json({ ok: false, message });
        const admin = caller.role === 'institution_admin';
        if (!admin && caller.role !== 'student') return fail('Only students and institution admins can use this flow.');
        const code = String(req.body.institutionCode || '').trim().toUpperCase();
        let inst: any = null, student: any = caller, request: any;
        if (['lookup', 'request'].includes(action)) {
          if (!/^SC-INS-\d{3,6}$/.test(code)) return fail('Enter a valid SC-INS institution code.');
          inst = await one('institution_profile', 'school_connect_id', code);
        } else if (admin) {
          inst = await one('institution_profile', 'id', uid);
          if (!inst && caller.institution_id) {
            const { data: owners, error } = await db.from('profiles').select('*').eq('institution_id', caller.institution_id).eq('role', 'institution_admin');
            if (error) throw error;
            const owner = (owners || []).find((p: any) => p.id !== uid);
            if (owner) inst = await one('institution_profile', 'id', owner.id);
          }
        }
        const owner = inst ? await one('profiles', 'id', inst.id) : null;
        const institutionId = owner?.institution_id || (inst ? `inst_${inst.id}` : '');
        const preview = inst ? { institutionName: inst.name, institutionCode: inst.school_connect_id,
          institutionId, institutionCity: inst.city, institutionType: inst.type,
          adminId: inst.id, adminName: owner?.name, institutionBatchCount: array(inst.batches).length,
          institutionStudentCount: array(inst.enrolled_students).length } : {};
        if (action === 'lookup') return inst ? res.json({ ok: true, message: `Found: ${inst.name}`, ...preview }) : fail('No institution found with that code.');
        if (action === 'refresh') return res.json({ ok: true, message: 'Status refreshed.', profile: caller, institution: inst });

        /**
         * Student clears the "your request was declined" notice.
         *
         * This needs a server action because `sent_institution_request` is
         * guarded: `guard_institution_affiliation` rejects any browser write
         * that changes it, and the client (correctly) never sends the column.
         * So the Dismiss button only cleared the copy in memory — nothing in
         * the database changed and the "your request was declined" notice was
         * back on the very next reload, for good. Only a FINISHED request can
         * be dismissed; a pending one must go through `cancel`, which also
         * cleans the institution's inbox.
         */
        if (action === 'dismiss') {
          if (caller.role !== 'student') return fail('Only the student can dismiss this notice.');
          const notice = caller.sent_institution_request;
          if (!notice) return res.json({ ok: true, message: 'Nothing to dismiss.' });
          if (pending(notice)) return fail('This request is still pending — cancel it instead.');
          const { error: dismissError } = await db.rpc('apply_institution_link_changes', {
            changes: [{ table: 'profiles', row: caller, patch: { sent_institution_request: null } }],
          });
          if (dismissError) throw dismissError;
          return res.json({ ok: true, message: 'Notice dismissed.' });
        }

        // Accumulate updates; the service-only RPC commits all mirrors atomically.
        const changes: { table: string; row: any; patch: any }[] = [];
        const change = (table: string, row: any, patch: any) => {
          const prior = changes.find(c => c.table === table && c.row.id === row.id);
          if (prior) Object.assign(prior.patch, patch); else changes.push({ table, row, patch });
        };
        if (action === 'request' || action === 'invite') {
          if (!inst) return fail('Institution not found.');
          if (action === 'request' && caller.role !== 'student') return fail('Only students may send join requests.');
          if (action === 'invite' && !admin) return fail('Only admins may invite students.');
          if (action === 'invite') student = await one('profiles', 'school_connect_id', String(req.body.studentCode || '').trim().toUpperCase());
          if (!student || student.role !== 'student') return fail('No student account found with that ID.');
          if (linked(student)) return fail('Student is already linked to an institution.');
          if (action === 'request' && pending(student.sent_institution_request)) return fail('A join request is already waiting.');
          if (action === 'invite' && array(student.incoming_institution_invites).some(i => pending(i) && i.institutionId === institutionId)) return fail('An invite is already waiting.');
          const batch = array(inst.batches).find(b => b.id === req.body.invite?.batchId);
          if (action === 'invite' && !batch) return fail('Choose an existing batch.');
          request = { id: crypto.randomUUID(), status: 'pending', requestedAt: new Date().toISOString(),
            studentId: student.id, studentName: student.name, studentSchoolConnectId: student.school_connect_id,
            studentClass: student.standard_class, studentTargetExam: student.target_exam, studentAvatar: student.avatar,
            studentCity: student.city, studentAttemptYear: student.attempt_year, studentAttemptStatus: student.attempt_status, studentMemberSince: student.created_at,
            studentMaskedEmail: mask(student.email || ''), studentNote: String(req.body.snapshot?.studentNote || '').slice(0, 140),
            ...preview, batchId: batch?.id, batchName: batch?.name };
          if (action === 'request') {
            change('profiles', student, { sent_institution_request: request });
            change('institution_profile', inst, { join_requests: [...array(inst.join_requests), request] });
          } else {
            change('profiles', student, { incoming_institution_invites: [...array(student.incoming_institution_invites), request] });
            change('institution_profile', inst, { pending_invites: [...array(inst.pending_invites), request] });
          }
        } else {
          if (action === 'respond' || action === 'withdraw') {
            if (!admin || !inst) return fail('Only the receiving institution admin may decide this request.');
            request = array(action === 'respond' ? inst.join_requests : inst.pending_invites).find(r => r.id === (req.body.requestId || req.body.inviteId));
            if (request) student = await one('profiles', 'id', request.studentId);
          } else {
            if (caller.role !== 'student') return fail('Only the receiving student may decide this invite.');
            request = action === 'cancel' ? caller.sent_institution_request : array(caller.incoming_institution_invites).find(i => i.id === req.body.inviteId);
            if (request) inst = await one('institution_profile', 'id', request.adminId);
          }
          if (!pending(request) || !student || !inst) return fail('This request is no longer pending. Refresh the page.');
          const isJoin = action === 'respond' || action === 'cancel';
          if (isJoin && student.sent_institution_request?.id !== request.id) return fail('Student has cancelled or replaced this request.');
          if (!isJoin && !array(student.incoming_institution_invites).some(i => i.id === request.id)) return fail('Invite was already handled.');
          const accept = ['respond', 'invite-respond'].includes(action) && req.body.accept === true;
          if (accept && linked(student)) return fail('Student is already linked to an institution.');
          let batch = array(inst.batches).find(b => b.id === (action === 'respond' ? req.body.batchId : request.batchId));
          if (accept && (req.body.batchId || request.batchId) && !batch) return fail('This batch no longer exists.');
          change('institution_profile', inst, { join_requests: array(inst.join_requests).filter(r => r.id !== request.id), pending_invites: array(inst.pending_invites).filter(r => r.id !== request.id) });
          change('profiles', student, isJoin ? { sent_institution_request: action === 'respond' && !accept ? { ...request, status: 'rejected' } : null } : { incoming_institution_invites: array(student.incoming_institution_invites).filter(i => i.id !== request.id) });
          if (accept) {
            const old = student.sent_institution_request;
            if (pending(old) && old.id !== request.id) {
              const oldInst = await one('institution_profile', 'id', old.adminId);
              if (oldInst) change('institution_profile', oldInst, { join_requests: array(oldInst.join_requests).filter(r => r.id !== old.id && r.id !== request.id) });
            }
            const roster = array(inst.enrolled_students).filter(r => r.studentId !== student.school_connect_id);
            roster.push({ studentId: student.school_connect_id, studentName: student.name, batchId: batch?.id || '', batchName: batch?.name, enrolledAt: new Date().toISOString() });
            change('institution_profile', inst, { enrolled_students: roster, total_students: roster.length,
              batches: array(inst.batches).map(b => ({ ...b, studentCount: roster.filter(r => r.batchId === b.id).length })) });
            change('profiles', student, { institution_id: request.institutionId, institution_name: inst.name,
              sent_institution_request: null, enrolled_batches: batch ? [batch.id] : [] });
          }
        }
        const { error: commitError } = await db.rpc('apply_institution_link_changes', { changes });
        if (commitError) throw commitError;
        return res.json({ ok: true, message: ['request', 'invite'].includes(action) ? 'Request sent. Waiting for approval.' : 'Decision saved.', institutionName: inst?.name, request });
      } catch (error) {
        console.error('[institution-link]', error);
        return res.status(503).json({ ok: false, message: 'Could not save affiliation changes. Check the backend migration and retry.' });
      }
    });
  }
}
