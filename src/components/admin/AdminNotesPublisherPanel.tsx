import { useIsMobileViewport } from '../mobile/useIsMobileViewport';
import { MobileShell, DesktopShell, MobileCard, MobileRowCard, MobileButton, MobileField, MobileInput, MobileSelect, MobileTextArea, MobileBadge, MobileSectionTitle } from '../mobile/MobileLayout';
/**
 * ADMIN CONSOLE → 📖 Notes Publisher.
 *
 * Study material ko REAL marketplace row ban ke publish karta hai — sab
 * students (independent included) ko Study Repository me "✓ Official" tag se
 * dikhta hai. Pricing ko yahan touch nahi kiya gaya: owner baad me decide
 * karega, is UI me koi tier nahi.
 *
 * Clarification: Is tab me list nahi dikhti, sirf publish form hai.
 * Agar aapne kuch publish nahi kiya to yahan empty form dikhega — ye normal hai.
 * Published notes Study Repository me jaate hain, yahan list nahi.
 */
import React from 'react';
import { BookOpen, Plus, Trash2, CheckCircle2, AlertCircle, Info, Upload, Loader2, Video } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { publishPlatformNotes, fetchQuestionFacets } from '../../services/platformContentService';
import { uploadVideoFile, VIDEO_UPLOAD_ACCEPT } from '../../services/uploadService';
import { mergeExamChoices } from '../../lib/questionTaxonomy';
import { Button } from '../ui/Button';
import { uniqueLocalId } from '../../lib/localId';

const inputCls =
  'w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-indigo-500';

type Section = { heading: string; body: string; points: string };

const ADMIN_NOTE_CLASSES = [
  'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5',
  'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10',
  'Class 11', 'Class 12',
];

export const AdminNotesPublisherPanel: React.FC = () => {
  const { currentUser, addMarketplaceItem } = useApp();
  const me = React.useMemo(() => ({ id: currentUser.id, email: currentUser.email, role: currentUser.role }), [currentUser.id, currentUser.email, currentUser.role]);

  const [title, setTitle] = React.useState('');
  const [contentType, setContentType] = React.useState('Notes');
  const [tag, setTag] = React.useState('JEE Main');
  const [classLevel, setClassLevel] = React.useState('Class 12');
  const [subject, setSubject] = React.useState('');
  const [chapter, setChapter] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [url, setUrl] = React.useState('');
  const [sections, setSections] = React.useState<Section[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  // Video Lecture ka file upload (YouTube/Vimeo link alag se URL box me hi
  // paste hota hai — file sirf direct video ke liye).
  const [videoUploading, setVideoUploading] = React.useState(false);
  const isVideoType = contentType === 'Video Lecture';

  // The exam tag and subject were free-text boxes. A note tagged "JEE Mian"
  // is published successfully and then never appears under the JEE Main
  // filter students browse with — the same spelling trap the question
  // filters had. Both now offer the taxonomy the bank really uses.
  const [bankExams, setBankExams] = React.useState<string[]>([]);
  const [bankSubjects, setBankSubjects] = React.useState<string[]>([]);
  const [bankChapters, setBankChapters] = React.useState<string[]>([]);
  React.useEffect(() => {
    let alive = true;
    fetchQuestionFacets({}, me).then((res) => {
      if (!alive || !res.ok || !res.data) return;
      const combos = res.data.combos || [];
      setBankExams(Array.from(new Set(combos.map((c) => c.exam).filter(Boolean))).sort());
      setBankSubjects(Array.from(new Set(['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Science', ...combos.map((c) => c.subject).filter(Boolean)])).sort());
      setBankChapters(Array.from(new Set(combos.map((c) => c.chapter).filter(Boolean))).sort());
    });
    return () => { alive = false; };
  }, [me]);
  const examChoices = React.useMemo(() => mergeExamChoices(bankExams, tag), [bankExams, tag]);
  const isMobileViewport = useIsMobileViewport();

  /**
   * One timer per panel.
   *
   * The old `flash` armed a fresh timeout for every message, so a message that
   * replaced another was cleared by the EARLIER timer — the teacher/office saw a
   * confirmation blink away in a few hundred milliseconds.
   */
  const flashTimer = React.useRef<number | null>(null);
  const flash = (ok: boolean, text: string) => {
    if (flashTimer.current) window.clearTimeout(flashTimer.current);
    setMsg({ ok, text });
    flashTimer.current = window.setTimeout(() => setMsg(null), 6000) as unknown as number;
  };

  /**
   * Video lecture file upload — Storage ke presigned direct route par jaati
   * hai (video 4.5 MB se badi hoti hai), aur mila hua URL hi `url` box me
   * bharta hai, taaki publish ke waqt wahi link marketplace row me jaye.
   */
  const pickVideo = async (file: File | null | undefined) => {
    if (!file) return;
    setVideoUploading(true);
    try {
      const res = await uploadVideoFile(file);
      if (res.ok && res.url) {
        setUrl(res.url);
        flash(true, `Video upload ho gayi: ${file.name}`);
      } else {
        flash(false, res.error || 'Video upload fail ho gaya.');
      }
    } catch (err) {
      flash(false, String((err as Error)?.message || err) || 'Video upload fail ho gaya.');
    } finally {
      setVideoUploading(false);
    }
  };

  const publish = async () => {
    if (!title.trim()) return flash(false, 'Title zaroori hai.');
    const cleaned = sections
      .filter((s) => s.heading.trim())
      .map((s) => ({
        heading: s.heading.trim(),
        body: s.body.trim() || undefined,
        points: s.points.split('\n').map((p) => p.trim()).filter(Boolean),
      }));
    if (!description.trim() && !url.trim() && !cleaned.length) {
      return flash(false, 'Description, sections ya link — kuch content to do.');
    }
    setBusy(true);
    // A throw here used to skip `setBusy(false)` entirely, leaving the Publish
    // button disabled until the panel was remounted — and the rejection went
    // nowhere the publisher could see.
    let res: Awaited<ReturnType<typeof publishPlatformNotes>>;
    try {
      res = await publishPlatformNotes(
        {
          title: title.trim(),
          contentType,
          tag: tag.trim(),
          classLevel: classLevel || undefined,
          subject: subject.trim() || undefined,
          chapter: chapter.trim() || undefined,
          description: description.trim() || undefined,
          url: url.trim() || undefined,
          sections: cleaned,
        },
        me
      );
    } catch {
      flash(false, 'Server tak nahi pahunch paye. Dobara try karein.');
      return;
    } finally {
      setBusy(false);
    }
    if (res.ok) {
      if (typeof addMarketplaceItem === 'function') {
        addMarketplaceItem({
          id: uniqueLocalId('res_pf'),
          title: title.trim(),
          tag: tag.trim() || `${classLevel} • ${subject.trim() || contentType}`,
          price: 'Free',
          downloads: 0,
          rating: 0,
          authorName: 'School-Connect Official',
          authorId: currentUser.id,
          createdAt: new Date().toISOString(),
          contentType: contentType as never,
          classLevel: classLevel || undefined,
          subject: (subject.trim() || undefined) as never,
          chapter: chapter.trim() || undefined,
          description: description.trim() || undefined,
          url: url.trim() || undefined,
          sections: cleaned,
          audience: 'global',
          isOfficial: true,
        });
      }
      flash(true, res.message || 'Publish ho gaya!');
      setTitle('');
      setChapter('');
      setDescription('');
      setUrl('');
      setSections([]);
    } else flash(false, res.message || 'Publish fail hua.');
  };

  return (
    <>
      {isMobileViewport && (
        <MobileShell tone="admin">
          <div className="md:hidden pb-24 space-y-3">
            <MobileSectionTitle tone="admin">Publish study material</MobileSectionTitle>
            <MobileCard tone="admin" className="space-y-2">
              <MobileField tone="admin" label="Title"><MobileInput tone="admin" value={title} onChange={(e: React.ChangeEvent<HTMLInputElement>)=>setTitle(e.target.value)} placeholder="e.g. Rotational Motion — Formula Sheet" /></MobileField>
              <MobileField tone="admin" label="Content type">
                <MobileSelect tone="admin" value={contentType} onChange={(e: React.ChangeEvent<HTMLSelectElement>)=>setContentType(e.target.value)}>
                  {['Notes','PYQ','Sample Paper','Formula Sheet','Video Lecture'].map(t=><option key={t} value={t}>{t}</option>)}
                </MobileSelect>
              </MobileField>
              <MobileField tone="admin" label="Exam tag">
                <MobileSelect tone="admin" value={tag} onChange={(e: React.ChangeEvent<HTMLSelectElement>)=>setTag(e.target.value)}>
                  {examChoices.map(t=><option key={t} value={t}>{t}</option>)}
                </MobileSelect>
              </MobileField>
              <MobileField tone="admin" label="Class"><MobileSelect tone="admin" value={classLevel} onChange={(e: React.ChangeEvent<HTMLSelectElement>)=>setClassLevel(e.target.value)}>{['Class 9','Class 10','Class 11','Class 12','Dropper'].map(c=><option key={c} value={c}>{c}</option>)}</MobileSelect></MobileField>
              <MobileField tone="admin" label="Subject">
                <MobileSelect tone="admin" value={subject} onChange={(e: React.ChangeEvent<HTMLSelectElement>)=>setSubject(e.target.value)}>
                  <option value="">Select subject</option>
                  {bankSubjects.map(t=><option key={t} value={t}>{t}</option>)}
                </MobileSelect>
              </MobileField>
              <MobileField tone="admin" label="Chapter"><MobileInput tone="admin" value={chapter} onChange={(e: React.ChangeEvent<HTMLInputElement>)=>setChapter(e.target.value)} placeholder="Chapter name" /></MobileField>
              <MobileField tone="admin" label="Description"><MobileTextArea tone="admin" rows={3} value={description} onChange={(e: React.ChangeEvent<HTMLTextAreaElement>)=>setDescription(e.target.value)} placeholder="What does this material cover?" /></MobileField>
              <MobileField tone="admin" label="PDF / resource URL"><MobileInput tone="admin" value={url} onChange={(e: React.ChangeEvent<HTMLInputElement>)=>setUrl(e.target.value)} placeholder="https://... (PDF link)" /></MobileField>
              {isVideoType && (
                <MobileField tone="admin" label="Video file">
                  <input type="file" accept={VIDEO_UPLOAD_ACCEPT} onChange={(e)=>void pickVideo(e.target.files?.[0])} className="block w-full sc-text-11 text-slate-300 file:mr-3 file:rounded-full file:border-0 file:bg-indigo-500/20 file:px-3 file:py-1.5 file:text-indigo-200" />
                  {videoUploading && <p className="sc-text-11 opacity-70">Uploading video...</p>}
                </MobileField>
              )}
              {msg && <p className={`sc-text-11 ${msg.ok?'text-emerald-500':'text-rose-500'}`}>{msg.text}</p>}
              <MobileButton tone="admin" variant="solid" onClick={()=>void publish()} disabled={busy||!title.trim()}>{busy?'Publishing...':'Publish to marketplace'}</MobileButton>
            </MobileCard>
          </div>
        </MobileShell>
      )}
      <DesktopShell className="h-full">
    <div className="space-y-4">
      <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 flex gap-2">
        <Info className="w-4 h-4 text-indigo-400 flex-shrink-0 mt-0.5" />
        <div className="text-xs text-slate-400 leading-relaxed">
          <b className="text-slate-200">Is tab me aapke published notes ki list nahi dikhti</b> — sirf publish form hai. Aapne abhi kuch publish nahi kiya to form khali dikhega, ye normal hai.
          Jo publish karoge wo <b className="text-indigo-300">Study Repository me ✓ Official</b> badge ke saath SAB students ko dikhega.
          Analytics me "Official content" count se dekh sakte ho aapne kitna publish kiya.
        </div>
      </div>

      <div>
        <h3 className="font-bold text-slate-100 text-sm">📖 Notes & Material Publisher</h3>
        <p className="text-xs text-slate-400 mt-0.5">
          Jo yahan publish karoge wo Study Repository me <span className="text-indigo-300 font-semibold">✓ Official</span> badge ke saath SAB students ko dikhega.
        </p>
      </div>

      {msg && (
        <p className={`text-xs rounded-xl px-3 py-2 border inline-flex items-center gap-1.5 ${msg.ok ? 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30' : 'text-rose-300 bg-rose-500/10 border-rose-500/30'}`}>
          {msg.ok ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />} {msg.text}
        </p>
      )}

      <div className="rounded-2xl bg-slate-900 border border-slate-800 p-4 space-y-2.5">
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title — jaise 'Ray Optics: Complete Chapter Notes'" className={inputCls} />
        <div className="grid sm:grid-cols-3 gap-2">
          <select value={contentType} onChange={(e) => setContentType(e.target.value)} aria-label="Material type" className={inputCls}>
            {['Notes', 'Guide', 'Formula Sheet', 'Concept Map', 'Practice Set', 'Book', 'Revision Paper', 'Course', 'Video Lecture'].map((x) => <option key={x}>{x}</option>)}
          </select>
          <select value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Exam tag" className={inputCls}>
            {examChoices.map((x) => <option key={x}>{x}</option>)}
          </select>
          <select value={classLevel} onChange={(e) => setClassLevel(e.target.value)} aria-label="Class level" className={inputCls}>
            {ADMIN_NOTE_CLASSES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div className="grid sm:grid-cols-2 gap-2">
          <div>
            <input list="notes-subjects" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject (jaise Physics, Science, Mathematics)" className={inputCls} />
            <datalist id="notes-subjects">{bankSubjects.map((v) => <option key={v} value={v} />)}</datalist>
          </div>
          <div>
            <input list="notes-chapters" value={chapter} onChange={(e) => setChapter(e.target.value)} placeholder="Chapter (optional — Library chapter filter ke liye)" className={inputCls} />
            <datalist id="notes-chapters">{bankChapters.map((v) => <option key={v} value={v} />)}</datalist>
          </div>
        </div>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="Short description — kya milega is material me?" className={inputCls} />
        <div className="flex flex-wrap items-center gap-2">
          <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder={isVideoType ? 'YouTube / Vimeo link, ya uploaded video ka URL' : 'Link (optional — PDF/hosted content ka URL)'} className={`${inputCls} flex-1 min-w-[220px]`} />
          {isVideoType && (
            <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs text-slate-200 cursor-pointer hover:bg-slate-700 transition whitespace-nowrap">
              {videoUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" /> : <Upload className="w-3.5 h-3.5" aria-hidden="true" />}
              {videoUploading ? 'Video upload ho rahi hai…' : 'Video upload karo'}
              <input
                type="file"
                accept={VIDEO_UPLOAD_ACCEPT}
                aria-label="Video lecture file chuno"
                className="hidden"
                onChange={(e) => { void pickVideo(e.target.files?.[0]); e.target.value = ''; }}
              />
            </label>
          )}
        </div>
        {isVideoType && (
          <p className="text-xs text-slate-500 flex items-center gap-1.5">
            <Video className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Video Lecture: file (MP4/WEBM/MOV) upload karo ya YouTube/Vimeo ka link paste karo — link paste karte hi video app ke andar hi embed ho kar chalti hai. Study page ke Video Lectures section me yahin dikhegi.
          </p>
        )}

        {/* Sections: asli content yahan likha jata hai */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-semibold">Sections (asli notes content)</span>
            <Button variant="ghost"
              onClick={() => setSections((s) => [...s, { heading: '', body: '', points: '' }])}
              className="text-xs px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-indigo-300 font-bold inline-flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" /> Section
            </Button>
          </div>
          {sections.map((s, i) => (
            <div key={i} className="rounded-xl bg-slate-800/40 border border-slate-800 p-2.5 space-y-1.5">
              <div className="flex gap-1.5">
                <input
                  value={s.heading}
                  onChange={(e) => setSections((arr) => arr.map((x, k) => (k === i ? { ...x, heading: e.target.value } : x)))}
                  placeholder={`Section ${i + 1} heading`}
                  className={`${inputCls} text-xs`}
                />
                <Button variant="ghost" aria-label={`Remove section ${i + 1}`} onClick={() => setSections((arr) => arr.filter((_, k) => k !== i))} className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-rose-300">
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
              <textarea
                value={s.body}
                onChange={(e) => setSections((arr) => arr.map((x, k) => (k === i ? { ...x, body: e.target.value } : x)))}
                rows={2}
                placeholder="Is section ka content…"
                className={`${inputCls} text-xs`}
              />
              <textarea
                value={s.points}
                onChange={(e) => setSections((arr) => arr.map((x, k) => (k === i ? { ...x, points: e.target.value } : x)))}
                rows={2}
                placeholder="Key points — har line pe ek point"
                className={`${inputCls} text-xs`}
              />
            </div>
          ))}
        </div>

        <Button variant="primary" onClick={publish} loading={busy}>
          <BookOpen className="w-3.5 h-3.5" /> {busy ? 'Publish ho raha…' : 'Publish karein'}
        </Button>
      </div>
    </div>
      </DesktopShell>
    </>
  );
};
