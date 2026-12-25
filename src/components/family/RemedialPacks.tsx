import React from 'react';
import { useApp } from '../../context/AppContext';
import { useChapterKnowledge } from '../../data/chapterKnowledge';
import { formatAppDate } from '../../lib/appDate';
import { findChapterKnowledge } from '../../lib/chapterContent';
import { requestPyqOpen, requestRevisionOpen } from '../../lib/studyHandoff';
import { seesPYQ } from '../../lib/trackRules';
import { assignRemedialPack, fetchMyRemedialPacks, fetchRemedialPacks, markRemedialPack, removeRemedialPack } from '../../services/campusFamilyService';
import type { TestAttempt } from '../../types';
import { MobileBadge, MobileButton, MobileCard, MobileField, MobileInput, MobileSectionTitle, MobileSelect, MOBILE_TONES } from '../mobile/MobileLayout';
import { DeskEmpty, DeskNote, DeskRow, FamilyDesk, useDesk, useDeskAction } from './FamilyUi';

/** Chapters this student got wrong most often, from their submitted papers. */
export function weakChapters(attempts: TestAttempt[], studentId: string) {
  const counts = new Map<string, { subject: string; chapter: string; wrong: number }>();
  for (const attempt of attempts) {
    if (attempt.userSchoolConnectId !== studentId) continue;
    for (const detail of attempt.incorrectDetails || []) {
      if (!detail.subject || !detail.chapter) continue;
      const key = `${detail.subject}|${detail.chapter}`;
      const row = counts.get(key) || { subject: detail.subject, chapter: detail.chapter, wrong: 0 };
      row.wrong += 1;
      counts.set(key, row);
    }
  }
  return [...counts.values()].sort((a, b) => b.wrong - a.wrong).slice(0, 8);
}

/** Teacher side: pick a student, name the chapter, set the work, see what is done. */
export function RemedialDesk({ students, support, attempts, subjects }: {
  students: Array<{ studentId: string; studentName: string }>;
  /** Students below target, weakest first. */
  support: Array<{ id: string; name: string; avg: number }>;
  attempts: TestAttempt[];
  subjects: string[];
}) {
  const { user, data, error, loading, reload } = useDesk((who) => fetchRemedialPacks(who), 'remedial');
  const { busy, note, run } = useDeskAction(reload);
  const [studentId, setStudentId] = React.useState('');
  const [subject, setSubject] = React.useState('');
  const [chapter, setChapter] = React.useState('');
  const [target, setTarget] = React.useState('10');
  const [formulas, setFormulas] = React.useState(true);
  const [share, setShare] = React.useState(true);
  const [text, setText] = React.useState('');
  const listId = React.useId();
  const muted = MOBILE_TONES.teacher.muted;
  const weak = React.useMemo(() => weakChapters(attempts, studentId), [attempts, studentId]);
  const inClass = new Set(students.map((student) => student.studentId));
  const packs = (data?.packs || []).filter((pack) => inClass.has(pack.studentId));
  const chosen = students.some((student) => student.studentId === studentId) ? studentId : '';

  const pick = (id: string) => {
    setStudentId(id);
    const first = weakChapters(attempts, id)[0];
    setSubject(first?.subject || subjects[0] || '');
    setChapter(first?.chapter || '');
  };
  const assign = async (event: React.FormEvent) => {
    event.preventDefault();
    const sent = await run(
      'assign',
      () => assignRemedialPack(user, { studentId: chosen, subject, chapter, questionTarget: Number(target), includeFormulas: formulas, shareWithParent: share, note: text }),
      'Remedial work set.',
    );
    if (sent) {
      setStudentId('');
      setText('');
    }
  };

  return (
    <FamilyDesk tone="teacher">
      <MobileCard className="space-y-2.5">
        <MobileSectionTitle>Remedial work</MobileSectionTitle>
        {support.length > 0 && !chosen && (
          <ul>
            {support.map((row) => (
              <DeskRow key={row.id}>
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-xs font-semibold">{row.name} · {row.avg}%</span>
                  <MobileButton variant="soft" ariaLabel={`Set remedial work for ${row.name}`} onClick={() => pick(row.id)}>Set work</MobileButton>
                </div>
              </DeskRow>
            ))}
          </ul>
        )}
        <MobileField label="Student">
          <MobileSelect value={chosen} onChange={(e) => pick(e.target.value)}>
            <option value="">Choose a student</option>
            {students.map((student) => <option key={student.studentId} value={student.studentId}>{student.studentName}</option>)}
          </MobileSelect>
        </MobileField>
        {chosen && (
          <form className="space-y-2" onSubmit={assign}>
            {weak.length > 0 && (
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Chapters this student got wrong">
                {weak.map((row) => (
                  <MobileButton
                    key={`${row.subject}|${row.chapter}`}
                    variant={row.chapter === chapter && row.subject === subject ? 'solid' : 'ghost'}
                    aria-pressed={row.chapter === chapter && row.subject === subject}
                    onClick={() => { setSubject(row.subject); setChapter(row.chapter); }}
                  >
                    {row.chapter} · {row.wrong} wrong
                  </MobileButton>
                ))}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <MobileField label="Subject">
                <MobileInput required maxLength={60} list={listId} value={subject} onChange={(e) => setSubject(e.target.value)} />
                <datalist id={listId}>{subjects.map((item) => <option key={item} value={item} />)}</datalist>
              </MobileField>
              <MobileField label="Practice questions">
                <MobileInput required type="number" min={0} max={50} value={target} onChange={(e) => setTarget(e.target.value)} />
              </MobileField>
            </div>
            <MobileField label="Chapter">
              <MobileInput required maxLength={120} value={chapter} onChange={(e) => setChapter(e.target.value)} />
            </MobileField>
            <MobileField label="Note (optional)">
              <MobileInput maxLength={500} value={text} onChange={(e) => setText(e.target.value)} />
            </MobileField>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={formulas} onChange={(e) => setFormulas(e.target.checked)} /> Include the formula sheet</label>
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} /> Show this to the parent</label>
            <MobileButton type="submit" full disabled={Boolean(busy) || !subject.trim() || !chapter.trim()}>{busy === 'assign' ? 'Setting…' : 'Set remedial work'}</MobileButton>
          </form>
        )}
        <DeskNote note={note || (error ? { ok: false, text: error, quiet: true } : null)} />
        {loading ? <DeskEmpty>Loading set work…</DeskEmpty> : !packs.length && !error ? <DeskEmpty>No remedial work set for this class.</DeskEmpty> : null}
        <ul className="max-h-80 overflow-y-auto">
          {packs.map((pack) => (
            <DeskRow key={pack.id}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold">{pack.studentName}</p>
                  <p className={`break-words sc-text-10 ${muted}`}>{[pack.chapter, pack.questionTarget ? `${pack.questionTarget} questions` : '', formatAppDate(pack.createdAt), pack.shareWithParent ? 'parent can see' : ''].filter(Boolean).join(' · ')}</p>
                </div>
                {pack.doneAt ? <MobileBadge>Done</MobileBadge> : pack.teacherName === user.name && (
                  <MobileButton variant="ghost" disabled={Boolean(busy)} ariaLabel={`Remove ${pack.chapter} for ${pack.studentName}`} onClick={() => void run(pack.id, () => removeRemedialPack(user, pack.id), 'Remedial work removed.')}>Remove</MobileButton>
                )}
              </div>
            </DeskRow>
          ))}
        </ul>
      </MobileCard>
    </FamilyDesk>
  );
}

/** Student side. Nothing is drawn until a teacher sets something. */
export function MyRemedialPacks() {
  const { setCurrentView } = useApp();
  const { items } = useChapterKnowledge();
  const { user, data, error, reload } = useDesk((who) => fetchMyRemedialPacks(who), 'my-remedial');
  const { busy, note, run } = useDeskAction(reload);
  const packs = data?.packs || [];
  if (!packs.length && !error) return null;
  const pyq = seesPYQ(user);
  return (
    <FamilyDesk tone="student">
      <MobileCard className="space-y-2.5">
        <MobileSectionTitle action={packs.length ? <MobileBadge>{packs.filter((pack) => !pack.doneAt).length} to do</MobileBadge> : null}>Extra practice from your teacher</MobileSectionTitle>
        <DeskNote note={note || (error ? { ok: false, text: error, quiet: true } : null)} />
        <ul>
          {packs.map((pack) => {
            const sheet = pack.includeFormulas ? findChapterKnowledge(items, pack.subject, pack.chapter) : null;
            return (
              <DeskRow key={pack.id}>
                <h3 className="text-xs font-bold">{pack.chapter}</h3>
                <p className={`break-words sc-text-10 ${MOBILE_TONES.student.muted}`}>{[pack.subject, pack.questionTarget ? `${pack.questionTarget} questions` : '', `by ${pack.teacherName}`].filter(Boolean).join(' · ')}</p>
                {pack.note && <p className="mt-0.5 break-words text-xs">{pack.note}</p>}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {!pack.doneAt && pack.questionTarget > 0 && (
                    <MobileButton onClick={() => { if (pyq) requestPyqOpen({ subject: pack.subject, chapter: pack.chapter }); setCurrentView(pyq ? 'pyq' : 'test-series'); }}>Practise</MobileButton>
                  )}
                  {sheet && <MobileButton variant="ghost" onClick={() => { requestRevisionOpen({ tab: 'formulas', knowledgeId: sheet.id }); setCurrentView('revise'); }}>Formula sheet</MobileButton>}
                  <MobileButton variant="ghost" disabled={Boolean(busy)} aria-pressed={Boolean(pack.doneAt)} onClick={() => void run(pack.id, () => markRemedialPack(user, pack.id, !pack.doneAt), pack.doneAt ? 'Moved back to your list.' : 'Marked as done.')}>{pack.doneAt ? 'Done ✓' : 'Mark done'}</MobileButton>
                </div>
              </DeskRow>
            );
          })}
        </ul>
      </MobileCard>
    </FamilyDesk>
  );
}
