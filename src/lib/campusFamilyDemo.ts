/**
 * The family desk for the preview accounts.
 *
 * Preview personas have no server rows, so the desk runs in this tab: a notice
 * the office writes is there when the same visitor opens the parent. Kept in
 * sessionStorage, so closing the tab leaves nothing behind.
 */
import type { Batch, EnrolledStudent, StudentFeeLedgerEntry, UserProfile } from '../types';
import { INITIAL_INSTITUTION } from '../data/mockData';
import { batchBelongsToTeacher } from './batchOwnership';
import { hasCampusCap } from './designations';
import { isDemoId, readDemoTable } from './demoLocalStore';
import { feeEntriesForStudent } from './studentFeeLedger';
import {
  checkLeave,
  checkMeeting,
  checkNotice,
  checkRemedial,
  deskText,
  isMistakeReason,
  normalisePhone,
  studentKey,
  type CampusNotice,
  type DeskStatus,
  type GuardianContact,
  type LeaveNote,
  type MeetingRequest,
  type MistakeReason,
  type ParentDesk,
  type RemedialPack,
} from './campusFamily';

export type DemoCaller = Pick<UserProfile, 'id' | 'name' | 'role'> &
  Partial<Pick<UserProfile, 'schoolConnectId' | 'linkedChildIds' | 'instituteDesignation'>>;

type Answer = { ok: true; data: Record<string, unknown> } | { ok: false; code: string; message: string };

interface DemoDesk {
  notices: CampusNotice[];
  leaveNotes: LeaveNote[];
  meetings: MeetingRequest[];
  packs: RemedialPack[];
  contacts: GuardianContact[];
  reasons: Record<string, Record<string, MistakeReason>>;
  fees: StudentFeeLedgerEntry[];
}

const keyFor = (profile: DemoCaller) => `sc_family_desk_${isDemoId(profile.id) ? 'school' : 'preview'}`;
const blank = (): DemoDesk => ({ notices: [], leaveNotes: [], meetings: [], packs: [], contacts: [], reasons: {}, fees: [] });

const read = (profile: DemoCaller): DemoDesk => {
  try {
    return { ...blank(), ...JSON.parse(sessionStorage.getItem(keyFor(profile)) || '{}') };
  } catch {
    return blank();
  }
};
const write = (profile: DemoCaller, desk: DemoDesk) => {
  try {
    sessionStorage.setItem(keyFor(profile), JSON.stringify(desk));
  } catch {
    /* A full or blocked store only means the preview forgets. */
  }
};

/** Mirror a fee the preview office records, so the preview parent can see it. */
export function rememberDemoFee(profile: DemoCaller, entry: StudentFeeLedgerEntry): void {
  const desk = read(profile);
  write(profile, { ...desk, fees: [...desk.fees.filter((row) => row.id !== entry.id), entry] });
}

function campusOf(profile: DemoCaller): { name: string; batches: Batch[]; students: EnrolledStudent[] } {
  if (isDemoId(profile.id)) {
    const row = readDemoTable('institution_profile')?.[0];
    return {
      name: String(row?.name || ''),
      batches: (row?.batches as Batch[]) || [],
      students: (row?.enrolled_students as EnrolledStudent[]) || [],
    };
  }
  return {
    name: INITIAL_INSTITUTION.name,
    batches: INITIAL_INSTITUTION.batches || [],
    students: INITIAL_INSTITUTION.enrolledStudents || [],
  };
}

const newId = () => `demo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
const no = (code: string, message: string): Answer => ({ ok: false, code, message });
const yes = (data: Record<string, unknown> = {}): Answer => ({ ok: true, data });

export function demoCampusFamily(method: string, path: string, body: Record<string, unknown>, profile: DemoCaller): Answer {
  const [route, search = ''] = path.split('?');
  const askedChild = studentKey(body.child ?? new URLSearchParams(search).get('child'));
  const desk = read(profile);
  const campus = campusOf(profile);
  const save = (patch: Partial<DemoDesk>) => write(profile, { ...desk, ...patch });
  const now = new Date().toISOString();
  const seat = (code: string) => {
    const student = campus.students.find((row) => studentKey(row.studentId) === code);
    const batch = student && campus.batches.find((row) => row.id === student.batchId);
    return student && batch ? { student, batch } : null;
  };
  const teaches = (batch: Batch) => batchBelongsToTeacher(batch, { id: profile.id, schoolConnectId: profile.schoolConnectId });
  const office = hasCampusCap(profile, 'C2');
  const staffBatches = campus.batches.filter((batch) => office || teaches(batch)).map((batch) => batch.id);
  const code = profile.role === 'parent' ? askedChild || studentKey(profile.linkedChildIds?.[0]) : studentKey(profile.schoolConnectId);
  const place = profile.role === 'parent' || profile.role === 'student' ? seat(code) : null;
  const [, , , group, id] = route.split('/').map(decodeURIComponent);
  const at = `${method} ${route.split('/').slice(2, 4).join('/')}`;
  const base = place
    ? { batchId: place.batch.id, batchName: place.batch.name, studentId: code, studentName: place.student.studentName, parentName: profile.name }
    : null;

  switch (at) {
    case 'GET campus/notices': {
      const audiences = profile.role === 'teacher' ? ['all', 'teachers'] : ['all', `${profile.role}s`];
      const batches = place ? [place.batch.id] : campus.batches.filter(teaches).map((batch) => batch.id);
      return yes({
        notices: profile.role === 'institution_admin'
          ? desk.notices
          : desk.notices.filter((notice) => audiences.includes(notice.audience) && (!notice.batchId || batches.includes(notice.batchId))),
      });
    }
    case 'POST campus/notices': {
      const checked = checkNotice(body);
      if (checked.ok === false) return no('BAD_INPUT', checked.message);
      const notice: CampusNotice = {
        id: newId(),
        ...checked.value,
        batchName: campus.batches.find((batch) => batch.id === checked.value.batchId)?.name || '',
        authorName: profile.name,
        createdAt: now,
      };
      save({ notices: [notice, ...desk.notices] });
      return yes({ notice });
    }
    case 'DELETE campus/notices':
      save({ notices: desk.notices.filter((notice) => notice.id !== id) });
      return yes();

    case 'GET parent/desk': {
      const answer: ParentDesk = {
        student: { id: code, name: place?.student.studentName || '' },
        campus: place ? { name: campus.name } : null,
        batch: place ? { id: place.batch.id, name: place.batch.name } : null,
        fees: place ? feeEntriesForStudent(desk.fees, code) : [],
        leaveNotes: desk.leaveNotes.filter((note) => note.studentId === code),
        meetings: desk.meetings.filter((meeting) => meeting.studentId === code),
        teachers: place ? [{ id: place.batch.teacherId, name: place.batch.teacherName, subject: '' }] : [],
        busy: desk.meetings.filter((m) => m.status === 'confirmed').map(({ teacherId, date, time }) => ({ teacherId, date, time })),
        remedial: desk.packs.filter((pack) => pack.studentId === code && pack.shareWithParent),
      };
      return yes({ ...answer });
    }
    case 'POST parent/leave-notes': {
      const checked = checkLeave(body);
      if (checked.ok === false) return no('BAD_INPUT', checked.message);
      if (!base) return no('NO_BATCH', 'Your child is not in a school batch yet.');
      const { fromDate, toDate } = checked.value;
      if (desk.leaveNotes.some((n) => n.studentId === code && n.status !== 'declined' && n.fromDate <= toDate && n.toDate >= fromDate)) {
        return no('LEAVE_EXISTS', 'A leave note for those days is already with the school.');
      }
      save({ leaveNotes: [{ id: newId(), ...base, ...checked.value, status: 'pending', reply: '', decidedBy: '', createdAt: now }, ...desk.leaveNotes] });
      return yes();
    }
    case 'DELETE parent/leave-notes':
      save({ leaveNotes: desk.leaveNotes.filter((note) => note.id !== id || note.status !== 'pending') });
      return yes();
    case 'POST parent/meetings': {
      const checked = checkMeeting(body);
      if (checked.ok === false) return no('BAD_INPUT', checked.message);
      if (!base || !place) return no('NO_BATCH', 'Your child is not in a school batch yet.');
      if (desk.meetings.some((m) => m.studentId === code && m.teacherId === checked.value.teacherId && m.status === 'pending')) {
        return no('MEETING_WAITING', `${place.batch.teacherName} has not answered your last request yet.`);
      }
      save({
        meetings: [{ id: newId(), ...base, ...checked.value, teacherName: place.batch.teacherName, status: 'pending', reply: '', createdAt: now }, ...desk.meetings],
      });
      return yes();
    }
    case 'DELETE parent/meetings':
      save({ meetings: desk.meetings.map((m) => (m.id === id ? { ...m, status: 'cancelled' as const } : m)) });
      return yes();

    case 'GET campus/family-requests':
      return yes({
        leaveNotes: desk.leaveNotes.filter((note) => staffBatches.includes(note.batchId)),
        meetings: desk.meetings.filter((m) => office || m.teacherId === profile.id || m.teacherId === profile.schoolConnectId),
      });
    case 'PUT campus/leave-notes':
    case 'PUT campus/meetings': {
      const patch = { status: body.status as DeskStatus, reply: deskText(body.reply, 300), decidedBy: profile.name };
      if (group === 'leave-notes') {
        save({ leaveNotes: desk.leaveNotes.map((note) => (note.id === id ? { ...note, ...patch } : note)) });
        return yes();
      }
      const target = desk.meetings.find((m) => m.id === id);
      if (patch.status === 'confirmed' && desk.meetings.some((m) => m.id !== id && m.status === 'confirmed' && m.teacherId === target?.teacherId && m.date === target?.date && m.time === target?.time)) {
        return no('SLOT_TAKEN', 'This teacher already has a confirmed meeting at that time.');
      }
      save({ meetings: desk.meetings.map((m) => (m.id === id ? { ...m, ...patch } : m)) });
      return yes();
    }

    case 'GET campus/guardian-contacts':
      return yes({ contacts: desk.contacts.filter((contact) => staffBatches.includes(seat(contact.studentId)?.batch.id || '')) });
    case 'PUT campus/guardian-contacts': {
      const studentId = studentKey(body.studentId);
      const rest = desk.contacts.filter((contact) => contact.studentId !== studentId);
      if (!String(body.phone ?? '').trim()) {
        save({ contacts: rest });
        return yes({ contact: null });
      }
      const phone = normalisePhone(body.phone);
      if (!phone) return no('BAD_PHONE', 'Enter a valid mobile number. Outside India, start with + and the country code.');
      const contact = { studentId, guardianName: deskText(body.guardianName, 120), phone };
      save({ contacts: [...rest, contact] });
      return yes({ contact });
    }

    case 'GET campus/remedial-packs':
      return yes({ packs: desk.packs.filter((pack) => staffBatches.includes(pack.batchId)) });
    case 'POST campus/remedial-packs': {
      const checked = checkRemedial(body);
      if (checked.ok === false) return no('BAD_INPUT', checked.message);
      const target = seat(checked.value.studentId);
      if (!target || !teaches(target.batch)) return no('BATCH_NOT_YOURS', 'That student is not in a batch you teach.');
      if (desk.packs.some((pack) => pack.studentId === checked.value.studentId && pack.chapter === checked.value.chapter && !pack.doneAt)) {
        return no('PACK_OPEN', `${target.student.studentName} already has this chapter to work on.`);
      }
      const pack: RemedialPack = {
        id: newId(), ...checked.value, batchId: target.batch.id, studentName: target.student.studentName, teacherName: profile.name, doneAt: null, createdAt: now,
      };
      save({ packs: [pack, ...desk.packs] });
      return yes({ pack });
    }
    case 'DELETE campus/remedial-packs':
      save({ packs: desk.packs.filter((pack) => pack.id !== id) });
      return yes();
    case 'GET learner/remedial-packs':
      return yes({ packs: desk.packs.filter((pack) => pack.studentId === code) });
    case 'PUT learner/remedial-packs':
      save({ packs: desk.packs.map((pack) => (pack.id === id ? { ...pack, doneAt: body.done ? now : null } : pack)) });
      return yes();

    case 'GET learner/mistake-reasons':
      return yes({ reasons: desk.reasons[profile.id] || {} });
    case 'PUT learner/mistake-reasons': {
      const mine = { ...(desk.reasons[profile.id] || {}) };
      const questionId = String(body.questionId || '');
      if (isMistakeReason(body.reason)) mine[questionId] = body.reason;
      else delete mine[questionId];
      save({ reasons: { ...desk.reasons, [profile.id]: mine } });
      return yes();
    }
    default:
      return no('NOT_FOUND', 'This is not available in the preview.');
  }
}
