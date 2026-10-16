import React, { useEffect, useMemo, useState } from 'react';
import { useChapterKnowledge } from '../../data/chapterKnowledge';
import { normalizeChapterKey } from '../../lib/chapterContent';
import { A4_LANDSCAPE, planPrintSheets } from '../../lib/mindMapPrint';
import { splitMindMapSections } from '../../lib/mindMapSections';
import { MindMapPoster } from './MindMapPoster';
import { Maximize2, Printer, X, BookOpen } from 'lucide-react';
import { Button } from '../ui/Button';
import type { SubjectName } from '../../types';

/**
 * MindMapLibrary — the ready-made half of the Mind Map screen.
 *
 * Bundled chapter records already carry a three-level map tree
 * (`data/study-content/*.json`). Until now that tree was only readable as text
 * cards in the Study Hub; this renders it as the one-page revision poster it
 * was written for, at A4-landscape proportions, with print/PDF output.
 *
 * It is deliberately separate from `MindMapView`'s uploads list: uploads come
 * from a teacher (marketplace store, school-scoped), these are the bundled
 * NCERT-aligned chapters every student gets.
 */

const selectCls =
  'px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white focus:outline-none focus:ring-1 focus:ring-purple-500';

export interface MindMapLibraryProps {
  classLevel: number;
  subject: SubjectName;
}

export const MindMapLibrary: React.FC<MindMapLibraryProps> = ({ classLevel, subject }) => {
  const { items: knowledge, ready } = useChapterKnowledge();

  const chapters = useMemo(
    () =>
      knowledge
        .filter(
          (k) =>
            k.subject === subject &&
            String(k.classLevel).replace(/\D/g, '') === String(classLevel),
        )
        .sort((a, b) => a.chapter.localeCompare(b.chapter)),
    [knowledge, subject, classLevel],
  );

  const [picked, setPicked] = useState<string>('');
  useEffect(() => {
    if (!chapters.length) {
      if (picked) setPicked('');
      return;
    }
    if (!chapters.some((c) => normalizeChapterKey(c.chapter) === normalizeChapterKey(picked))) {
      setPicked(chapters[0].chapter);
    }
  }, [chapters, picked]);

  const record = useMemo(
    () => chapters.find((c) => normalizeChapterKey(c.chapter) === normalizeChapterKey(picked)),
    [chapters, picked],
  );

  const [zoom, setZoom] = useState(false);
  useEffect(() => {
    if (!zoom) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoom(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [zoom]);

  if (!ready) {
    return (
      <div className="p-6 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-400">
        Ready-made maps load ho rahe hain…
      </div>
    );
  }

  if (!chapters.length) return null;

  const sections = record ? splitMindMapSections(record.map) : null;
  const [sheet, setSheet] = useState<'map' | 'guide'>('map');
  useEffect(() => {
    // A chapter without learning branches can only show the map.
    if (!sections?.guide && sheet !== 'map') setSheet('map');
  }, [sections?.guide, sheet]);

  const activeSheet: 'map' | 'guide' = sections?.guide && sheet === 'guide' ? 'guide' : 'map';
  const activeMap = sections ? (activeSheet === 'guide' ? sections.guide! : sections.map) : null;

  const poster = record && activeMap ? (
    <MindMapPoster
      key={`${record.id}-${activeSheet}`}
      map={activeMap}
      subtitle={
        activeSheet === 'guide'
          ? `${record.classLevel} · ${record.subject} · study guide`
          : `${record.classLevel} · ${record.subject}`
      }
      credit="School Connect — revision sheet"
    />
  ) : null;

  /** Print / Save-as-PDF: a dedicated window with only the poster.
   *
   *  A chapter that fits A4 landscape prints as a single sheet. A "detailed"
   *  chapter grew a taller sheet on purpose (the engine refuses to shrink type
   *  below the readable floor), so we tile it: the poster is drawn at one
   *  fixed scale and each page shows the next horizontal band, A3 landscape.
   *  Nothing is clipped and nothing is miniaturised to a blur. */
  const printPoster = () => {
    const svgElement = document.getElementById('sc-mindmap-poster')?.querySelector('svg');
    if (!svgElement) return;
    const w = window.open('', '_blank', 'width=1200,height=900');
    if (!w) return;

    const [, , posterW, posterH] = (svgElement.getAttribute('viewBox') || '0 0 1680 1188')
      .split(/\s+/)
      .map(Number);
    const plan = planPrintSheets(posterW, posterH);
    const { boxWidth, boxHeight, mmPerUnit, sliceWidth, bandUnits, sheets: pages } = plan;
    const sheet = (index: number) => {
      const offset = index * bandUnits * mmPerUnit;
      return (
        '<section class="sheet">' +
        `<div class="band" style="width:${boxWidth}mm;height:${boxHeight}mm">` +
        `<div class="slice" style="width:${sliceWidth}mm;margin:0 auto;margin-top:${-offset}mm">${svgElement.outerHTML}</div>` +
        '</div>' +
        (pages > 1 ? `<p class="foot">Sheet ${index + 1} of ${pages} — cut and join on the marks</p>` : '') +
        '</section>'
      );
    };
    const body = Array.from({ length: pages }, (_, i) => sheet(i)).join('');
    w.document.write(
      `<!doctype html><html><head><title>${record?.chapter || 'Mind map'}</title>` +
        `<style>@page{size:${plan.pageSize} landscape;margin:${(A4_LANDSCAPE.height - boxHeight) / 2}mm}` +
        'html,body{margin:0;padding:0}svg{display:block;width:100%;height:auto}' +
        `.sheet{page-break-after:always;position:relative}` +
        `.sheet:last-child{page-break-after:auto}` +
        '.band{overflow:hidden;position:relative}' +
        `.foot{position:absolute;left:0;bottom:1mm;margin:0;font:9px system-ui,sans-serif;color:#64748b}` +
        '</style>' +
        `</head><body>${body}</body></html>`,
    );
    w.document.close();
    w.focus();
    w.print();
  };

  return (
    <div className="space-y-3">
      <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 grid gap-3 sm:grid-cols-[1fr_auto]">
        <label className="block">
          <span className="text-xs uppercase tracking-wide text-slate-400 font-bold flex items-center gap-1">
            <BookOpen className="w-3.5 h-3.5" /> Ready-made chapter maps ({chapters.length})
          </span>
          <select
            className={`${selectCls} mt-1 w-full`}
            value={picked}
            onChange={(e) => setPicked(e.target.value)}
            aria-label="Ready-made mind map chapter"
          >
            {chapters.map((c) => (
              <option key={c.id} value={c.chapter}>
                {c.chapter}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-end gap-2">
          {sections?.guide ? (
            <div
              className="flex rounded-lg overflow-hidden border border-slate-700"
              role="tablist"
              aria-label="Sheet chuno"
            >
              {([['map', `Mind map (${sections.mapCount})`], ['guide', `Padho & samjho (${sections.guideCount})`]] as const).map(
                ([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={activeSheet === key}
                    onClick={() => setSheet(key)}
                    className={`px-3 py-2 text-xs font-semibold transition-colors ${
                      activeSheet === key
                        ? 'bg-purple-600 text-white'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {label}
                  </button>
                ),
              )}
            </div>
          ) : null}
          <Button variant="ghost" type="button" className="px-3 py-2 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700" onClick={() => setZoom(true)} title="Bada karke dekho">
            <Maximize2 className="w-4 h-4" />
            <span className="ml-1 text-xs">Zoom</span>
          </Button>
          <Button variant="ghost" type="button" className="px-3 py-2 rounded-lg bg-slate-800 text-slate-200 hover:bg-slate-700" onClick={printPoster} title="Print / Save as PDF">
            <Printer className="w-4 h-4" />
            <span className="ml-1 text-xs">Print / PDF</span>
          </Button>
        </div>
      </div>

      {record ? (
        <>
          <p className="text-xs text-slate-400">
            {record.chapter} · {record.classLevel} · {record.subject}
            {record.weightage ? ` · ${record.weightage}` : ''}
          </p>
          {sections?.guide ? (
            <p className="text-[11px] text-slate-500">
              {activeSheet === 'guide'
                ? 'Padho & samjho sheet: chapter ki kahani, ek solved example, khud test karo aur mushkil shabdon ka matlab — bachche ke liye aasan bhasha me.'
                : 'Mind map sheet: branch 1 se N tak padho; har branch ke chips upar se neeche. Guide ke liye upar wala tab dabao.'}
            </p>
          ) : null}
          <div
            id="sc-mindmap-poster"
            className="rounded-xl overflow-hidden border border-slate-800 bg-white"
          >
            {poster}
          </div>
        </>
      ) : null}

      {zoom && poster ? (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex flex-col"
          role="dialog"
          aria-label={`${record?.chapter || 'Mind map'} — full view`}
        >
          <div className="flex items-center justify-between px-4 py-3 text-white shrink-0">
            <span className="text-sm font-semibold truncate">{record?.chapter}</span>
            <Button
              variant="ghost"
              className="p-2 rounded-lg bg-white/10 hover:bg-white/20"
              onClick={() => setZoom(false)}
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </Button>
          </div>
          <div className="flex-1 overflow-auto p-4">
            <div className="mx-auto" style={{ width: 'min(2200px, 100%)' }}>
              {poster}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default MindMapLibrary;
