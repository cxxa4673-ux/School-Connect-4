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
import { BookOpen, Plus, Trash2, CheckCircle2, AlertCircle, Info } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { publishPlatformNotes, fetchQuestionFacets } from '../../services/platformContentService';
import { mergeExamChoices } from '../../lib/questionTaxonomy';
import { Button } from '../ui/Button';

const inputCls =
  'w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-indigo-500';

type Section = { heading: string; body: string; points: string };

export const AdminNotesPublisherPanel: React.FC = () => {
  const { currentUser } = useApp();
  const me = React.useMemo(() => ({ id: currentUser.id, email: currentUser.email, role: currentUser.role }), [currentUser.id, currentUser.email, currentUser.role]);

  const [title, setTitle] = React.useState('');
  const [contentType, setContentType] = React.useState('Notes');
  const [tag, setTag] = React.useState('JEE Main');
  const [subject, setSubject] = React.useState('');
  const [description, setDescription] = React.useState('');
  const [url, setUrl] = React.useState('');
  const [sections, setSections] = React.useState<Section[]>([]);
  const [busy, setBusy] = React.useState(false);
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);

  // The exam tag and subject were free-text boxes. A note tagged "JEE Mian"
  // is published successfully and then never appears under the JEE Main
  // filter students browse with — the same spelling trap the question
  // filters had. Both now offer the taxonomy the bank really uses.
  const [bankExams, setBankExams] = React.useState<string[]>([]);
  const [bankSubjects, setBankSubjects] = React.useState<string[]>([]);
  React.useEffect(() => {
    let alive = true;
    fetchQuestionFacets({}, me).then((res) => {
      if (!alive || !res.ok || !res.data) return;
      const combos = res.data.combos || [];
      setBankExams(Array.from(new Set(combos.map((c) => c.exam).filter(Boolean))).sort());
      setBankSubjects(Array.from(new Set(combos.map((c) => c.subject).filter(Boolean))).sort());
    });
    return () => { alive = false; };
  }, [me]);
  const examChoices = React.useMemo(() => mergeExamChoices(bankExams, tag), [bankExams, tag]);

  const flash = (ok: boolean, text: string) => {
    setMsg({ ok, text });
    setTimeout(() => setMsg(null), 6000);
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
    const res = await publishPlatformNotes(
      {
        title: title.trim(),
        contentType,
        tag: tag.trim(),
        subject: subject.trim() || undefined,
        description: description.trim() || undefined,
        url: url.trim() || undefined,
        sections: cleaned,
      },
      me
    );
    setBusy(false);
    if (res.ok) {
      flash(true, res.message || 'Publish ho gaya!');
      setTitle('');
      setDescription('');
      setUrl('');
      setSections([]);
    } else flash(false, res.message || 'Publish fail hua.');
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-slate-900/80 border border-slate-800 p-3 flex gap-2">
        <Info className="w-4 h-4 text-indigo-400 flex-shrink-0 mt-0.5" />
        <div className="text-[11px] text-slate-400 leading-relaxed">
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
          <select value={contentType} onChange={(e) => setContentType(e.target.value)} className={inputCls}>
            {['Notes', 'Guide', 'Formula Sheet', 'Concept Map', 'Practice Set', 'Course'].map((x) => <option key={x}>{x}</option>)}
          </select>
          <select value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Exam tag" className={inputCls}>
            {examChoices.map((x) => <option key={x}>{x}</option>)}
          </select>
          <input list="notes-subjects" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject (optional)" className={inputCls} />
          <datalist id="notes-subjects">{bankSubjects.map((v) => <option key={v} value={v} />)}</datalist>
        </div>
        <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} placeholder="Short description — kya milega is material me?" className={inputCls} />
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Link (optional — PDF/hosted content ka URL)" className={inputCls} />

        {/* Sections: asli content yahan likha jata hai */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400 font-semibold">Sections (asli notes content)</span>
            <Button variant="ghost"
              onClick={() => setSections((s) => [...s, { heading: '', body: '', points: '' }])}
              className="text-[11px] px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-indigo-300 font-bold inline-flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> Section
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
                <Button variant="ghost" onClick={() => setSections((arr) => arr.filter((_, k) => k !== i))} className="p-2 rounded-lg bg-slate-800 border border-slate-700 text-rose-300">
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

        <Button variant="ghost" onClick={publish} disabled={busy} className="px-4 py-2 rounded-lg bg-gradient-to-r from-indigo-500 to-purple-500 hover:opacity-90 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5">
          <BookOpen className="w-3.5 h-3.5" /> {busy ? 'Publish ho raha…' : 'Publish karein'}
        </Button>
      </div>
    </div>
  );
};
