/**
 * Client for the school ↔ family desk (`src/server/campusFamily.ts`).
 *
 * Nothing here says which campus or batch the caller belongs to: the server
 * reads that from the signed-in profile. A parent names a child, and the server
 * refuses any child that is not linked to them.
 */
import { authorizedFetch, explainAuthFailure } from './serverAuth';
import { demoCampusFamily, type DemoCaller } from '../lib/campusFamilyDemo';
import { isDemoUser } from '../lib/userScope';
import type { UserProfile } from '../types';
import type {
  CampusNotice,
  GuardianContact,
  LeaveDraft,
  LeaveNote,
  MeetingDraft,
  MeetingRequest,
  MistakeReason,
  NoticeDraft,
  ParentDesk,
  RemedialDraft,
  RemedialPack,
} from '../lib/campusFamily';

export type DeskResult<T> = { ok: true; data: T } | { ok: false; code: string; message: string };
type Who = Partial<UserProfile> | null | undefined;

const FAILED = 'The school desk did not answer. Check your connection and try again.';

async function call<T>(who: Who, method: 'GET' | 'POST' | 'PUT' | 'DELETE', path: string, body?: unknown): Promise<DeskResult<T>> {
  if (isDemoUser(who)) {
    return demoCampusFamily(method, path, (body as Record<string, unknown>) || {}, who as DemoCaller) as DeskResult<T>;
  }
  let response: Response;
  try {
    response = await authorizedFetch(
      path,
      {
        method,
        headers: { accept: 'application/json', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
        body: body === undefined ? undefined : JSON.stringify(body),
      },
      { profile: who as Record<string, unknown> },
    );
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', message: FAILED };
  }
  const answer = (await response.json().catch(() => null)) as Record<string, unknown> | null;
  if (response.ok && answer?.ok === true) return { ok: true, data: answer as T };
  if (answer?.code === 'MIGRATION_MISSING') {
    return { ok: false, code: 'MIGRATION_MISSING', message: 'This is not switched on for your school yet. The school’s admin needs to finish the database update.' };
  }
  return {
    ok: false,
    code: typeof answer?.code === 'string' ? answer.code : 'FAILED',
    message: typeof answer?.message === 'string' ? answer.message : response.status === 401 || response.status === 403 ? explainAuthFailure(response.status, answer) : FAILED,
  };
}

const idPath = (base: string, id: string) => `${base}/${encodeURIComponent(id)}`;

export const fetchNotices = (who: Who, child?: string | null) =>
  call<{ notices: CampusNotice[] }>(who, 'GET', '/api/campus/notices' + (child ? `?child=${encodeURIComponent(child)}` : ''));
export const publishNotice = (who: Who, draft: NoticeDraft) => call<{ notice: CampusNotice }>(who, 'POST', '/api/campus/notices', draft);
export const removeNotice = (who: Who, id: string) => call<object>(who, 'DELETE', idPath('/api/campus/notices', id));

export const fetchParentDesk = (who: Who, child: string) => call<ParentDesk>(who, 'GET', `/api/parent/desk?child=${encodeURIComponent(child)}`);
export const sendLeaveNote = (who: Who, child: string, draft: LeaveDraft) => call<object>(who, 'POST', '/api/parent/leave-notes', { child, ...draft });
export const withdrawLeaveNote = (who: Who, id: string) => call<object>(who, 'DELETE', idPath('/api/parent/leave-notes', id));
export const requestMeeting = (who: Who, child: string, draft: MeetingDraft) => call<object>(who, 'POST', '/api/parent/meetings', { child, ...draft });
export const cancelMeeting = (who: Who, id: string) => call<object>(who, 'DELETE', idPath('/api/parent/meetings', id));

export const fetchFamilyRequests = (who: Who) =>
  call<{ leaveNotes: LeaveNote[]; meetings: MeetingRequest[] }>(who, 'GET', '/api/campus/family-requests');
export const answerLeaveNote = (who: Who, id: string, status: 'approved' | 'declined', reply: string) =>
  call<object>(who, 'PUT', idPath('/api/campus/leave-notes', id), { status, reply });
export const answerMeeting = (who: Who, id: string, status: 'confirmed' | 'declined', reply: string) =>
  call<object>(who, 'PUT', idPath('/api/campus/meetings', id), { status, reply });

export const fetchGuardianContacts = (who: Who) => call<{ contacts: GuardianContact[] }>(who, 'GET', '/api/campus/guardian-contacts');
export const saveGuardianContact = (who: Who, contact: GuardianContact) =>
  call<{ contact: GuardianContact | null }>(who, 'PUT', '/api/campus/guardian-contacts', contact);

export const fetchRemedialPacks = (who: Who) => call<{ packs: RemedialPack[] }>(who, 'GET', '/api/campus/remedial-packs');
export const assignRemedialPack = (who: Who, draft: RemedialDraft) => call<{ pack: RemedialPack }>(who, 'POST', '/api/campus/remedial-packs', draft);
export const removeRemedialPack = (who: Who, id: string) => call<object>(who, 'DELETE', idPath('/api/campus/remedial-packs', id));
export const fetchMyRemedialPacks = (who: Who) => call<{ packs: RemedialPack[] }>(who, 'GET', '/api/learner/remedial-packs');
export const markRemedialPack = (who: Who, id: string, done: boolean) => call<object>(who, 'PUT', idPath('/api/learner/remedial-packs', id), { done });

export const fetchMistakeReasons = (who: Who) => call<{ reasons: Record<string, MistakeReason> }>(who, 'GET', '/api/learner/mistake-reasons');
export const saveMistakeReason = (who: Who, questionId: string, reason: MistakeReason | null) =>
  call<object>(who, 'PUT', '/api/learner/mistake-reasons', { questionId, reason });
