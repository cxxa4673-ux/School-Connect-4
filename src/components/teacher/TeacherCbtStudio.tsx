import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileBadge, MobileInput, MobileSelect, MobileSectionTitle, MOBILE_TONES } from '../mobile/MobileLayout';
import React from 'react';
import { CheckCircle2, Lock, Play, Trash2, Upload } from 'lucide-react';
import type { Batch, EnrolledStudent, ResourceItem, SubjectName, Test } from '../../types';
import { useApp } from '../../context/AppContext';
import { audienceLabel, paperStatus } from '../../lib/testAudience';
import { uploadBookFile } from '../../services/uploadService';
import { Button } from '../ui/Button';
import { Chip } from '../ui/Chip';
import { saveItemContent } from '../../services/storeService';
import PaperPreview from './PaperPreview';

/**
 * CBT Studio — the two panes beside the composer.
 *
 * The rail used to carry two entries ("Create Test" and "My Tests") that both
 * opened `go('create-test')`. They are now one entry, "CBT Studio", and this
 * file holds the half that did not exist before:
 *
 *   • MaterialPane  — the PDFs/links this class needs, published into the
 *                     Library the students already browse.
 *   • PublishedPane — every paper the teacher owns, with its real coverage
 *                     (attempted ÷ roster), status and window.
 *
 * The compose form itself stays in TeacherDashboard: it carries the M5/M6/M7
 * fixes (live marks reconciliation, clearable number boxes, derived total) and
 * moving it would have been churn with no user benefit.
 */

const CLASSES = [
  'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6',
  'Class 7', 'Class 8', 'Class 9', 'Class 10', 'Class 11', 'Class 12', 'Dropper',
];

const SUBJECTS: SubjectName[] = ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Science'];

const MATERIAL_TYPES: Array<ResourceItem['contentType']> = [
  'Notes',
  'Practice Set',
  'Revision Paper',
  'Formula Sheet',
  'Concept Map',
  'Guide',
  'Book',
  'Test Series',
];

const dayLabel = (iso?: string): string => {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
};

const schoolIdOf = (institutionId?: string): string | undefined =>
  institutionId && institutionId !== 'indep' ? institutionId : undefined;

interface FlashProps {
  onFlash: (text: string, kind?: 'ok' | 'err') => void;
}

/* ------------------------------------------------------------------------- */
/* Material                                                                  */
/* ------------------------------------------------------------------------- */

interface MaterialPaneProps extends FlashProps {
  /** Chapters already in the teacher's bank, offered as suggestions. */
  chapters: string[];
  defaultClass: string;
  defaultSubject: SubjectName;
  materials: ResourceItem[];
}

export const CbtMaterialPane: React.FC<MaterialPaneProps> = ({
  onFlash,
  chapters,
  defaultClass,
  defaultSubject,
  materials,
}) => {
  const { currentUser, addMarketplaceItem } = useApp();
  const [title, setTitle] = React.useState('');
  const [type, setType] = React.useState<ResourceItem['contentType']>('Notes');
  const [klass, setKlass] = React.useState(defaultClass || 'Class 11');
  const [subject, setSubject] = React.useState<SubjectName>(defaultSubject);
  const [chapter, setChapter] = React.useState('');
  const [url, setUrl] = React.useState('');
  const [fileName, setFileName] = React.useState('');
  const [uploading, setUploading] = React.useState(false);
  const isMobileViewport = useIsMobileViewport();
  const fileRef = React.useRef<HTMLInputElement | null>(null);

  const pickFile = async (file: File | null | undefined) => {
    if (!file) return;
    setUploading(true);
    let res: Awaited<ReturnType<typeof uploadBookFile>>;
    try {
      res = await uploadBookFile(file);
    } catch {
      onFlash(`Upload fail hua: ${file.name}. File select karke dobara try karein.`);
      return;
    } finally {
      setUploading(false);
    }
    if (res.ok && res.url) {
      setUrl(res.url);
      setFileName(file.name);
      onFlash(`Uploaded ${file.name}.`);
    } else {
      onFlash(res.error || 'Upload failed.', 'err');
    }
  };

  const save = () => {
    if (!title.trim()) return onFlash('Give the material a title.', 'err');
    if (!url.trim()) return onFlash('Upload a PDF or paste a link first.', 'err');
    const id = `lib_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const schoolId = schoolIdOf(currentUser.institutionId);
    addMarketplaceItem({
      id,
      title: title.trim(),
      tag: `${klass} • ${subject}`,
      price: 'Free',
      downloads: 0,
      rating: 0,
      authorName: currentUser.name || 'Teacher',
      authorId: currentUser.id,
      createdAt: new Date().toISOString(),
      contentType: type,
      subject,
      classLevel: klass,
      chapter: chapter.trim() || undefined,
      url: url.trim(),
      // School scope: the students of this campus see it in their Library, and
      // no other school does. That is the same rule `libraryScope` applies.
      audience: 'school',
      schoolId,
      institutionId: schoolId,
    } as ResourceItem);
    void saveItemContent(id, url.trim()).catch(() => false);
    onFlash(`"${title.trim()}" is in the Library for ${klass}.`);
    setTitle('');
    setChapter('');
    setUrl('');
    setFileName('');
    if (fileRef.current) fileRef.current.value = '';
  };

  const mine = materials.filter((item) => item.authorId === currentUser.id);

  return (<>
    {isMobileViewport && (
      <MobileShell tone="teacher">
        <MobileSectionTitle tone="teacher">Class material</MobileSectionTitle>
        <MobileInput tone="teacher" placeholder="Material title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <MobileSelect tone="teacher" value={type} onChange={(e) => setType(e.target.value as ResourceItem['contentType'])}>
          {['Notes', 'PDF', 'Video', 'Link', 'Assignment'].map((t) => <option key={t} value={t}>{t}</option>)}
        </MobileSelect>
        <div className="flex gap-2">
          <MobileInput tone="teacher" placeholder="Class" value={klass} onChange={(e) => setKlass(e.target.value)} />
          <MobileSelect tone="teacher" value={subject} onChange={(e) => setSubject(e.target.value as SubjectName)}>
            {['Physics', 'Chemistry', 'Mathematics', 'Biology', 'English', 'Hindi', 'Social Science', 'Computer Science'].map((subName) => <option key={subName} value={subName}>{subName}</option>)}
          </MobileSelect>
        </div>
        <MobileInput tone="teacher" placeholder="Chapter (optional)" value={chapter} onChange={(e) => setChapter(e.target.value)} />
        <MobileInput tone="teacher" placeholder="Paste a link (or upload PDF)" value={url} onChange={(e) => setUrl(e.target.value)} />
        <MobileButton tone="teacher" variant="ghost" onClick={() => { const input = document.createElement('input'); input.type = 'file'; input.accept = 'application/pdf'; input.onchange = () => void pickFile(input.files?.[0]); input.click(); }}>{uploading ? 'Uploading…' : 'Upload PDF'}</MobileButton>
        <MobileButton tone="teacher" variant="solid" onClick={save}>Publish material</MobileButton>
        <MobileSectionTitle tone="teacher">Your uploads ({mine.length})</MobileSectionTitle>
        {mine.map((item) => (
          <MobileRowCard key={item.id} tone="teacher" title={item.title} sub={`${item.subject || ''} · ${item.contentType}`} />
        ))}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <div className="gb-stack">
      <section className="card-desk">
        <h2 className="card-title">
          <Upload className="ic" aria-hidden="true" /> Upload material
        </h2>
        <p className="gb-note">
          A PDF or a link lands in the Library under the class, subject and chapter you pick, so
          those students see it in their own Library — one copy, no separate list to keep.
        </p>

        <div className="gb-form-grid gb-form-grid-2">
          <div className="gb-col-span-2">
            <label htmlFor="mat-title" className="gb-field-label">Title</label>
            <input
              id="mat-title"
              className="form-control"
              value={title}
              maxLength={120}
              placeholder="e.g. Rotational motion — formula sheet"
              onChange={(event) => setTitle(event.target.value)}
            />
          </div>
          <div>
            <label htmlFor="mat-type" className="gb-field-label">Material type</label>
            <select
              id="mat-type"
              className="form-select"
              value={type}
              onChange={(event) => setType(event.target.value as ResourceItem['contentType'])}
            >
              {MATERIAL_TYPES.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="mat-class" className="gb-field-label">Class</label>
            <select
              id="mat-class"
              className="form-select"
              value={klass}
              onChange={(event) => setKlass(event.target.value)}
            >
              {CLASSES.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="mat-subject" className="gb-field-label">Subject</label>
            <select
              id="mat-subject"
              className="form-select"
              value={subject}
              onChange={(event) => setSubject(event.target.value as SubjectName)}
            >
              {SUBJECTS.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="mat-chapter" className="gb-field-label">Chapter (optional)</label>
            <input
              id="mat-chapter"
              className="form-control"
              value={chapter}
              list="cbt-material-chapters"
              onChange={(event) => setChapter(event.target.value)}
            />
            <datalist id="cbt-material-chapters">
              {chapters.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </div>
          <div className="gb-col-span-2">
            <label htmlFor="mat-file" className="gb-field-label">PDF</label>
            <input
              id="mat-file"
              ref={fileRef}
              type="file"
              accept="application/pdf,.pdf"
              onChange={(event) => void pickFile(event.target.files?.[0])}
            />
            <p className="gb-field-help">{uploading ? 'Uploading…' : fileName || 'PDF up to 10 MB.'}</p>
            <label htmlFor="mat-url" className="gb-field-label">…or paste a link</label>
            <input
              id="mat-url"
              className="form-control"
              value={url}
              placeholder="https://…"
              onChange={(event) => setUrl(event.target.value)}
            />
          </div>
        </div>

        <div className="cbt-actions">
          <Button variant="success" onClick={save} disabled={uploading}>
            <Upload className="ic" aria-hidden="true" />
            Publish to Library
          </Button>
        </div>
      </section>

      <section className="card-desk">
        <h2 className="card-title">Your uploads ({mine.length})</h2>
        {mine.length === 0 ? (
          <p className="gb-note">Nothing uploaded yet.</p>
        ) : (
          <div className="gb-list">
            {mine.map((item) => (
              <div key={item.id} className="gb-list-row">
                <div className="gb-min0">
                  <p className="gb-item-title">{item.title}</p>
                  <p className="gb-meta-tight">
                    {item.contentType} · {item.classLevel || 'All classes'}
                    {item.chapter ? ` · ${item.chapter}` : ''}
                  </p>
                </div>
                {item.url && (
                  <a className="btn btn-outline btn-sm" href={item.url} target="_blank" rel="noreferrer">
                    Open
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
    </DesktopShell>
  </>);
};

/* ------------------------------------------------------------------------- */
/* Published                                                                 */
/* ------------------------------------------------------------------------- */

interface PublishedPaneProps extends FlashProps {
  tests: Test[];
  attempts: Array<{ testId: string; userId?: string }>;
  batches: Batch[];
  students: EnrolledStudent[];
  onEdit: (test: Test) => void;
}

export const CbtPublishedPane: React.FC<PublishedPaneProps> = ({
  onFlash,
  tests,
  attempts,
  batches,
  students,
  onEdit,
}) => {
  const { updateTest, deleteTest } = useApp();
  const [confirmId, setConfirmId] = React.useState('');
  /**
   * Preview stays INSIDE this desk. `startCBTTest` handed the whole window to
   * the exam engine, so checking your own paper looked like a role switch —
   * see PaperPreview.tsx.
   */
  const [preview, setPreview] = React.useState<Test | null>(null);
  const isMobileViewport2 = useIsMobileViewport();
  const batchName = (id: string) => batches.find((batch) => batch.id === id)?.name;

  if (!tests.length) {
    return (
      <section className="card-desk">
        <p className="empty-note">No paper yet. Compose one in the first tab — it will land here.</p>
      </section>
    );
  }

  return (<>
    {isMobileViewport2 && (
      <MobileShell tone="teacher">
        <MobileSectionTitle tone="teacher">Published papers</MobileSectionTitle>
        {[...tests].map((test) => {
          const status = paperStatus(test);
          const sat = attempts.filter((attempt) => attempt.testId === test.id).length;
          return (
            <MobileRowCard key={test.id} tone="teacher" title={test.title} sub={`${test.testType} · ${test.durationMinutes} min · ${test.totalMarks} marks · ${sat} sat`} right={
              <MobileBadge tone="teacher">{status === 'published' ? 'Published' : status === 'draft' ? 'Draft' : 'Closed'}</MobileBadge>
            }>
              <div className="flex flex-wrap gap-2">
                <MobileButton tone="teacher" variant="ghost" onClick={() => setPreview(test)}>Preview</MobileButton>
                <MobileButton tone="teacher" variant="ghost" onClick={() => onEdit(test)}>Edit</MobileButton>
                {status !== 'published' && (
                  <MobileButton tone="teacher" variant="solid" onClick={() => { const done = updateTest(test.id, { status: 'published' }); onFlash(done ? 'Paper published.' : 'Could not publish this paper.', done ? 'ok' : 'err'); }}>Publish</MobileButton>
                )}
                <MobileButton tone="teacher" variant="ghost" onClick={() => setConfirmId(confirmId === test.id ? '' : test.id)}>{confirmId === test.id ? 'Confirm delete?' : 'Delete'}</MobileButton>
                {confirmId === test.id && (
                  <MobileButton tone="teacher" variant="solid" onClick={() => { deleteTest(test.id); setConfirmId(''); }}>Yes, delete {test.title}</MobileButton>
                )}
              </div>
            </MobileRowCard>
          );
        })}
        {preview && (
          <MobileCard tone="teacher" className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-bold">{preview.title}</p>
              <MobileButton tone="teacher" variant="ghost" onClick={() => setPreview(null)}>Close</MobileButton>
            </div>
            <p className={`sc-text-10 ${MOBILE_TONES.teacher.muted}`}>{batchName(preview.batchIds?.[0] || '') || 'All classes'} · {preview.testType} · {preview.durationMinutes} min</p>
          </MobileCard>
        )}
      </MobileShell>
    )}
    <DesktopShell className="h-full">
    <div className="gb-stack">
      {[...tests]
        .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
        .map((test) => {
          const status = paperStatus(test);
          const sat = attempts.filter((attempt) => attempt.testId === test.id).length;
          const scoped = Array.isArray(test.batchIds) ? test.batchIds : [];
          const roster = scoped.length
            ? students.filter((student) => scoped.includes(student.batchId)).length
            : students.length;
          const label = audienceLabel(test, batchName);
          const questionCount = test.questions?.length || test.questionCount || 0;
          return (
            <section key={test.id} className="card-desk cbt-paper">
              <div className="cbt-paper-head">
                <div className="gb-min0">
                  <p className="gb-item-title">{test.title}</p>
                  <p className="gb-meta-tight">
                    {label || 'All classes'} · {test.testType} · {test.durationMinutes} min ·{' '}
                    {questionCount} Q · {test.totalMarks} marks
                  </p>
                </div>
                <span
                  className={`chip ${
                    status === 'published' ? 'chip-emerald' : status === 'draft' ? 'chip-quiet' : 'chip-marking'
                  }`}
                >
                  {status === 'published' ? 'Published' : status === 'draft' ? 'Draft' : 'Closed'}
                </span>
              </div>

              <p className="gb-note">
                {sat} of {roster || 0} student{roster === 1 ? '' : 's'} attempted
                {test.maxAttempts
                  ? ` · ${test.maxAttempts} attempt${test.maxAttempts === 1 ? '' : 's'} allowed`
                  : ' · unlimited attempts'}
                {test.scheduledAt ? ` · opens ${dayLabel(test.scheduledAt)}` : ''}
                {test.closesAt ? ` · closes ${dayLabel(test.closesAt)}` : ''}
              </p>

              <div className="gb-row gb-shrink0">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setPreview(test)}
                  title="Preview the paper here — no attempt is recorded"
                >
                  <Play className="ic" aria-hidden="true" />
                  Preview
                </Button>
                <Button variant="secondary" size="sm" onClick={() => onEdit(test)}>
                  Edit
                </Button>
                {status !== 'published' && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      const done = updateTest(test.id, { status: 'published' });
                      onFlash(done ? 'Paper published.' : 'Could not publish this paper.', done ? 'ok' : 'err');
                    }}
                  >
                    <CheckCircle2 className="ic" aria-hidden="true" />
                    Publish
                  </Button>
                )}
                {status === 'published' && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      const done = updateTest(test.id, { status: 'closed' });
                      onFlash(
                        done ? 'Paper closed — no new attempts.' : 'Could not close this paper.',
                        done ? 'ok' : 'err',
                      );
                    }}
                  >
                    <Lock className="ic" aria-hidden="true" />
                    Close now
                  </Button>
                )}
                {confirmId === test.id ? (
                  <>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        deleteTest(test.id);
                        setConfirmId('');
                        onFlash('Paper removed.');
                      }}
                    >
                      Confirm delete
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => setConfirmId('')}>
                      Cancel
                    </Button>
                  </>
                ) : (
                  <Button variant="danger" size="sm" onClick={() => setConfirmId(test.id)}>
                    <Trash2 className="ic" aria-hidden="true" />
                    Delete
                  </Button>
                )}
              </div>
            </section>
          );
        })}
      <PaperPreview test={preview} onClose={() => setPreview(null)} />
    </div>
  );
    </DesktopShell>
  </>);
};
