import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import type { ResourceItem, SubjectName } from '../../types';
import {
  itemsForClass,
  libraryClassesFor,
  visibleLibraryItems,
} from '../../lib/libraryScope';
import { ncertSubjectsForClass } from '../../lib/ncertScope';
import { useChapterKnowledge } from '../../data/chapterKnowledge';
import { consumeStudyOpen } from '../../lib/studyHandoff';
import { contentUrlFor } from '../../services/storeService';
import { Network, Loader2, Maximize2, X, ImageOff, Info, GraduationCap } from 'lucide-react';
import { Button } from '../ui/Button';

/**
 * Mind Maps — a read-only chapter mind-map viewer.
 *
 * There is deliberately NO builder here: students do not draw maps. A mind map
 * is a single-page revision sheet (image or PDF, "Oswaal style") that a teacher
 * or institution admin uploads for their own students. This screen only lets a
 * student pick their class/exam → subject → chapter and READ the uploaded map.
 *
 * Source of truth is the same `marketplaceItems` store the Library uses, so the
 * "who can see what" rules (teacher upload → own school; admin `global` upload →
 * independent students too) are inherited via `visibleLibraryItems`. Downloading
 * is intentionally not offered.
 */

const selectCls =
  'px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:ring-1 focus:ring-purple-500';

const GENERAL = 'General';
const chapterKey = (c?: string) => (String(c || '').trim() || GENERAL);

/** Best-effort media kind from a URL (extension or data-URL prefix). */
function mediaKind(url: string): 'image' | 'pdf' {
  const u = url.toLowerCase();
  if (u.startsWith('data:image/')) return 'image';
  if (u.startsWith('data:application/pdf')) return 'pdf';
  if (/\.(png|jpe?g|webp|gif|bmp|svg)(\?|#|$)/.test(u)) return 'image';
  if (/\.pdf(\?|#|$)/.test(u)) return 'pdf';
  // Unknown (signed storage URL without an extension, object URL): PDF viewer
  // handles both a PDF and an image gracefully, so default to it.
  return 'pdf';
}

export const MindMapView: React.FC<{ initialMapId?: string; embedded?: boolean }> = ({ initialMapId, embedded = false }) => {
  const { currentUser, marketplaceItems, currentExam } = useApp();
  const { items: knowledge } = useChapterKnowledge();

  const classOptions = useMemo(() => libraryClassesFor(currentUser), [currentUser]);
  // Only open a map that passes the same library visibility and class rules.
  const conceptMaps = useMemo(
    () => visibleLibraryItems((marketplaceItems || []).filter((i) => !i.isBundled), currentUser)
      .filter((i) => i.contentType === 'Concept Map'),
    [marketplaceItems, currentUser],
  );
  const initialMap = conceptMaps.find((map) => map.id === initialMapId);
  const initialClass = parseInt(String(initialMap?.classLevel || '').replace(/\D/g, ''), 10);
  const [classLevel, setClassLevel] = useState<number>(() =>
    classOptions.some(c => c.value === initialClass) ? initialClass : (classOptions[0]?.value ?? 12));
  const subjects = useMemo(() => {
    const base = ncertSubjectsForClass(classLevel, { targetExam: currentExam });
    return [...new Set([...base, ...itemsForClass(conceptMaps, classLevel).map(i => i.subject).filter((s): s is SubjectName => !!s)])];
  }, [classLevel, currentExam, conceptMaps]);
  const [subject, setSubject] = useState<SubjectName>(initialMap?.subject ?? subjects[0] ?? 'Physics');
  const [chapter, setChapter] = useState<string>(initialMap ? chapterKey(initialMap.chapter) : '');
  const [focusedMapId, setFocusedMapId] = useState(initialMap?.id || '');
  const [zoom, setZoom] = useState<{ url: string; title: string } | null>(null);

  // Keep the subject valid when the class changes (Class 10 has no "Physics").
  useEffect(() => {
    if (!subjects.includes(subject)) setSubject(subjects[0]);
  }, [subjects, subject]);

  // Profile class/exam changed while this view is open (ProfileModal is an
  // overlay) → follow the new scope instead of the class read at mount.
  const classOptionsKey = classOptions.map((c) => c.value).join('|');
  useEffect(() => {
    if (classOptions.some((c) => c.value === classLevel)) return;
    const next = classOptions[0]?.value;
    if (next) {
      setClassLevel(next);
      setChapter('');
    }
  }, [classOptionsKey]);

  const forClassSubject = useMemo(
    () =>
      itemsForClass(conceptMaps, classLevel).filter((i) => (i.subject || 'Physics') === subject),
    [conceptMaps, classLevel, subject],
  );

  // Only chapters that actually have an uploaded map appear in the picker.
  const chapterOptions = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const it of forClassSubject) {
      const t = chapterKey(it.chapter);
      const k = t.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      list.push(t);
    }
    return list.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [forClassSubject]);

  useEffect(() => {
    if (chapterOptions.length && !chapterOptions.includes(chapter)) setChapter(chapterOptions[0]);
    if (!chapterOptions.length && chapter) setChapter('');
    // `chapter` intentionally excluded — this only re-picks a default when the
    // available chapters change, not on every manual chapter switch.
  }, [chapterOptions]);

  // Cross-screen handoff: a "Mind map" button elsewhere asks to open a chapter.
  const handoffDone = useRef(false);
  useEffect(() => {
    if (initialMapId || handoffDone.current || !knowledge.length) return;
    handoffDone.current = true;
    const req = consumeStudyOpen();
    if (!req || req.kind !== 'map') return;
    const k = knowledge.find((x) => x.id === req.knowledgeId);
    if (!k) return;
    const n = parseInt(String(k.classLevel).replace(/\D/g, ''), 10);
    if (Number.isFinite(n) && classOptions.some((c) => c.value === n)) setClassLevel(n);
    setSubject(k.subject);
    setChapter(k.chapter);
  }, [knowledge, classOptions]);

  const shownMaps = useMemo(
    () => forClassSubject.filter((i) => chapterKey(i.chapter) === chapterKey(chapter) && (!focusedMapId || i.id === focusedMapId)),
    [forClassSubject, chapter, focusedMapId],
  );

  // Resolve each map's file URL (school/paid uploads keep the file private and
  // hand back a signed URL only to allowed viewers).
  const [resolved, setResolved] = useState<Record<string, string | null>>({});
  const [resolving, setResolving] = useState(false);
  useEffect(() => {
    let cancelled = false;
    if (!shownMaps.length) {
      setResolved({});
      return;
    }
    setResolving(true);
    void (async () => {
      try {
        // One failing resolution must not reject the whole batch: `Promise.all`
        // here left `setResolving(false)` unreached, so the map list sat on its
        // loading state for the rest of the session. A map whose link cannot be
        // resolved simply has no URL (`undefined`).
        const entries = await Promise.all(
          shownMaps.map(async (m) => {
            try {
              return [m.id, await contentUrlFor(m)] as const;
            } catch {
              return [m.id, null] as const;
            }
          }),
        );
        if (!cancelled) setResolved(Object.fromEntries(entries));
      } finally {
        if (!cancelled) setResolving(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [shownMaps]);

  // Escape closes the zoom overlay.
  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoom(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [zoom]);

  const noMapsAtAll = conceptMaps.length === 0;

  return (
    <div className="space-y-5 max-w-6xl mx-auto pb-10">
      {/* Header */}
      {!embedded && <div className="p-5 rounded-xl bg-gradient-to-r from-purple-950/60 via-slate-900 to-slate-900 border border-purple-500/30 text-white shadow-lg">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-purple-500/20 text-purple-200 border border-purple-500/30">
            Mind Maps
          </span>
        </div>
        <h1 className="text-xl sm:text-2xl font-black text-white mt-1 flex items-center gap-2">
          <Network className="w-6 h-6 text-purple-300" /> Chapter Mind Maps
        </h1>
        <p className="text-xs text-slate-300 max-w-2xl mt-1">
          Apni class ya exam chuno, phir subject aur chapter — us chapter ka ek-page revision mind map
          (Oswaal style) khul jayega. Ye maps aapke teacher / institute upload karte hain.
        </p>
      </div>

      }
      {/* Pickers */}
      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 grid gap-3 sm:grid-cols-3">
        <label className="block">
          <span className="text-xs uppercase tracking-wide text-slate-400 font-bold flex items-center gap-1">
            <GraduationCap className="w-3.5 h-3.5" /> Class / Exam
          </span>
          <select
            className={`${selectCls} mt-1 w-full`}
            value={classLevel}
            onChange={(e) => { setFocusedMapId(''); setClassLevel(Number(e.target.value)); }}
            aria-label="Class"
          >
            {classOptions.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-xs uppercase tracking-wide text-slate-400 font-bold">Subject</span>
          <select
            className={`${selectCls} mt-1 w-full`}
            value={subject}
            onChange={(e) => { setFocusedMapId(''); setSubject(e.target.value as SubjectName); }}
            aria-label="Subject"
          >
            {subjects.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-xs uppercase tracking-wide text-slate-400 font-bold">Chapter</span>
          <select
            className={`${selectCls} mt-1 w-full`}
            value={chapter}
            onChange={(e) => { setFocusedMapId(''); setChapter(e.target.value); }}
            aria-label="Chapter"
            disabled={chapterOptions.length === 0}
          >
            {chapterOptions.length === 0 ? (
              <option value="">No mind map yet</option>
            ) : (
              chapterOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))
            )}
          </select>
        </label>
      </div>

      {/* Body */}
      {noMapsAtAll ? (
        <div className="p-10 rounded-xl bg-slate-900 border border-dashed border-slate-700 text-center space-y-2">
          <Network className="w-9 h-9 text-slate-600 mx-auto" />
          <p className="text-sm font-bold text-white">Abhi koi mind map upload nahi hua</p>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Jab aapke teacher ya institute is class/subject ke liye mind map upload karenge, wo yahan
            apne aap dikhne lagega.
          </p>
        </div>
      ) : chapterOptions.length === 0 ? (
        <div className="p-10 rounded-xl bg-slate-900 border border-dashed border-slate-700 text-center space-y-2">
          <Info className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="text-sm font-bold text-white">Is subject ka koi mind map nahi mila</p>
          <p className="text-xs text-slate-400">
            {`Class ${classLevel} • ${subject}`} ke liye abhi koi mind map upload nahi hua. Doosri class
            ya subject try karo.
          </p>
        </div>
      ) : resolving ? (
        <div className="p-16 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center">
          <Loader2 className="w-6 h-6 text-purple-300 animate-spin" />
        </div>
      ) : (
        <div className="space-y-4">
          {shownMaps.map((m) => (
            <MapCard key={m.id} item={m} url={resolved[m.id] ?? null} onZoom={setZoom} />
          ))}
        </div>
      )}

      {/* Zoom overlay (image only) */}
      {zoom && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex flex-col"
          onClick={() => setZoom(null)}
          role="dialog"
          aria-label={`${zoom.title} — full view`}
        >
          <div className="flex items-center justify-between px-4 py-3 text-white shrink-0">
            <span className="text-sm font-semibold truncate">{zoom.title}</span>
            <Button variant="ghost"
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20"
              onClick={(e) => {
                e.stopPropagation();
                setZoom(null);
              }}
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </Button>
          </div>
          <div className="flex-1 overflow-auto p-4 flex items-start justify-center">
            <img
              src={zoom.url}
              alt={zoom.title}
              className="max-w-none w-auto min-w-full sm:min-w-0"
              onContextMenu={(e) => e.preventDefault()}
              onClick={(e) => e.stopPropagation()}
            />
          </div>
        </div>
      )}
    </div>
  );
};

/** One uploaded mind map, rendered inline (image or PDF). No download control. */
const MapCard: React.FC<{
  item: ResourceItem;
  url: string | null;
  onZoom: (z: { url: string; title: string }) => void;
}> = ({ item, url, onZoom }) => {
  const title = item.title || item.chapter || 'Mind map';
  return (
    <div className="rounded-xl bg-slate-900 border border-slate-800 overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-bold text-white truncate">{title}</p>
          <p className="text-xs text-slate-400">
            {item.classLevel ? `${item.classLevel} · ` : ''}
            {item.subject || ''}
            {item.chapter ? ` · ${item.chapter}` : ''} · uploaded by {item.authorName || 'Teacher'}
          </p>
        </div>
      </div>

      {!url ? (
        <div className="p-10 flex flex-col items-center justify-center gap-2 text-slate-500">
          <ImageOff className="w-7 h-7" />
          <p className="text-xs">Is map ki file abhi available nahi hai.</p>
        </div>
      ) : mediaKind(url) === 'image' ? (
        <Button variant="ghost"
          type="button"
          className="w-full flex-col bg-slate-950"
          onClick={() => onZoom({ url, title })}
          title="Bada karke dekho"
        >
          <img
            src={url}
            alt={title}
            className="w-full h-auto object-contain max-h-[75vh] mx-auto"
            onContextMenu={(e) => e.preventDefault()}
            loading="lazy"
          />
          <span className="flex shrink-0 whitespace-nowrap items-center justify-center gap-1 py-2 text-xs text-slate-400">
            <Maximize2 className="w-3.5 h-3.5" /> Tap to zoom
          </span>
        </Button>
      ) : (
        <iframe
          // #toolbar=0 hides the built-in PDF download/print toolbar in Chromium.
          src={`${url}#toolbar=0&navpanes=0`}
          title={title}
          className="w-full bg-slate-950"
          style={{ height: 'min(80vh, 720px)' }}
        />
      )}
    </div>
  );
};
