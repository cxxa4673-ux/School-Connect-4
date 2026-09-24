import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useStudy } from '../../context/StudyContext';
import { useApp } from '../../context/AppContext';
import type { MindMap } from '../../types';
import { edgePath, layoutRadialTree, nodeSize, paddingFor, wrapNodeLabel } from '../../lib/mindMapLayout';
import { copyText } from '../../lib/clipboard';
import { useChapterKnowledge } from '../../data/chapterKnowledge';
import { consumeStudyOpen } from '../../lib/studyHandoff';
import { LibraryBig } from 'lucide-react';
import {
  Network,
  Plus,
  Trash2,
  X,
  Sparkles,
  Loader2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Download,
  PencilLine,
  ListTree,
  CornerDownRight,
  PanelLeft,
} from 'lucide-react';

/**
 * Mind Maps — a real, editable radial concept map.
 *
 * Previously this "feature" was a tab in the Study Hub that filtered a hardcoded
 * list of resources tagged `mindmaps`; nothing was drawn, stored or editable.
 * This view owns the whole loop: create a map, add/edit/delete branches (each
 * node is a real record), zoom and pan, export, and optionally let the AI lay out
 * a first draft for a topic. Maps persist per user (localStorage + Supabase).
 */

const PALETTE: { key: 'blue' | 'emerald' | 'amber' | 'rose' | 'purple' | 'cyan'; stroke: string; fill: string; text: string }[] = [
  { key: 'blue', stroke: '#3b82f6', fill: 'rgba(59,130,246,0.16)', text: '#bfdbfe' },
  { key: 'emerald', stroke: '#10b981', fill: 'rgba(16,185,129,0.16)', text: '#a7f3d0' },
  { key: 'amber', stroke: '#f59e0b', fill: 'rgba(245,158,11,0.16)', text: '#fde68a' },
  { key: 'rose', stroke: '#f43f5e', fill: 'rgba(244,63,94,0.16)', text: '#fecdd3' },
  { key: 'purple', stroke: '#a855f7', fill: 'rgba(168,85,247,0.16)', text: '#e9d5ff' },
  { key: 'cyan', stroke: '#06b6d4', fill: 'rgba(6,182,212,0.16)', text: '#a5f3fc' },
];

const colorFor = (key?: string) => PALETTE.find((c) => c.key === key) || PALETTE[0];

const inputCls =
  'w-full bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent';
const btnPrimary =
  'inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl px-4 py-2.5 text-sm font-semibold shadow-lg shadow-blue-600/30 active:scale-95 disabled:opacity-50 transition';
const btnGhost =
  'inline-flex items-center justify-center gap-2 bg-slate-800 border border-slate-700 hover:bg-slate-700 text-slate-200 rounded-xl px-3 py-2 text-xs font-semibold transition';

export const MindMapView: React.FC = () => {
  const {
    mindMaps,
    createMindMap,
    deleteMindMap,
    renameMindMap,
    addMindMapNode,
    updateMindMapNode,
    deleteMindMapNode,
    generateMindMapWithAI,
    importEditorialMindMap,
    refetchMindMaps,
    invalidateMindMapCache,
  } = useStudy();
  const { currentExam, triggerAIQuickPrompt } = useApp();

  const [handoffTick, setHandoffTick] = useState(0);

  const [activeId, setActiveId] = useState<string | null>(mindMaps[0]?.id ?? null);
  const [selectedNode, setSelectedNode] = useState<string>('root');
  const [search, setSearch] = useState('');
  const [isListOpen, setIsListOpen] = useState(true);
  const [editing, setEditing] = useState<{ nodeId: string; value: string } | null>(null);
  const [newNodeLabel, setNewNodeLabel] = useState('');
  const [nodeNameDraft, setNodeNameDraft] = useState('');
  const [nodeNoteDraft, setNodeNoteDraft] = useState('');
  const [nodeNoteStatus, setNodeNoteStatus] = useState<'editing' | 'saved' | null>(null);
  const [scale, setScale] = useState(0.85);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isCreating, setIsCreating] = useState(false);
  const [draft, setDraft] = useState({ title: '', subject: 'Physics' as MindMap['subject'], chapter: '' });
  const [aiTopic, setAiTopic] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // ---- Ready-made chapter maps (School-Connect editorial library) ----
  const { items: knowledge } = useChapterKnowledge();
  const [libSubject, setLibSubject] = useState<string>('Physics');
  const [libChapterId, setLibChapterId] = useState<string>('');
  const [libBusy, setLibBusy] = useState<'open' | 'ai' | null>(null);
  const libChapters = useMemo(() => knowledge.filter((k) => k.subject === libSubject), [knowledge, libSubject]);
  const libSubjects = useMemo(() => Array.from(new Set(knowledge.map((k) => k.subject))), [knowledge]);
  useEffect(() => {
    if (libChapters.length && !libChapters.some((k) => k.id === libChapterId)) setLibChapterId(libChapters[0].id);
  }, [libChapters, libChapterId]);

  const openEditorial = useCallback(
    async (knowledgeId: string) => {
      setLibBusy('open');
      try {
        const res = await importEditorialMindMap(knowledgeId);
        if (res.ok && res.mapId) setActiveId(res.mapId);
        setToast({ kind: res.ok ? 'ok' : 'err', text: res.message });
      } finally {
        setLibBusy(null);
      }
    },
    [importEditorialMindMap]
  );

  const improveEditorial = useCallback(
    async (knowledgeId: string) => {
      const k = knowledge.find((x) => x.id === knowledgeId);
      if (!k) return;
      setLibBusy('ai');
      try {
        const res = await generateMindMapWithAI(k.chapter, k.subject, { baseKnowledgeId: k.id });
        if (res.ok && res.mapId) setActiveId(res.mapId);
        setToast({ kind: res.ok ? 'ok' : 'err', text: res.message });
      } finally {
        setLibBusy(null);
      }
    },
    [generateMindMapWithAI, knowledge]
  );

  // Another screen (solution panel, repository card, weak-topic pack) asked for
  // a chapter map. A request naming a saved `mapId` selects that map once the
  // collection holds it; only if it never shows up (deleted, other device)
  // does the request fall back to opening the bundled chapter map.
  const handoffDone = useRef(false);
  const pendingHandoff = useRef<ReturnType<typeof consumeStudyOpen>>(null);
  const handoffWaitedSince = useRef<number | null>(null);
  useEffect(() => {
    if (handoffDone.current || !knowledge.length) return;
    if (!pendingHandoff.current) {
      pendingHandoff.current = consumeStudyOpen();
      if (!pendingHandoff.current) {
        handoffDone.current = true;
        return;
      }
    }
    const req = pendingHandoff.current;
    const k = knowledge.find((x) => x.id === req.knowledgeId);
    if (req.mapId) {
      if (mindMaps.some((m) => m.id === req.mapId)) {
        handoffDone.current = true;
        setActiveId(req.mapId);
        if (k) {
          setLibSubject(k.subject);
          setLibChapterId(k.id);
        }
        return;
      }
      // Give hydration a moment before giving up on the saved map.
      const now = Date.now();
      if (handoffWaitedSince.current === null) handoffWaitedSince.current = now;
      if (now - handoffWaitedSince.current < 2500) {
        const timer = window.setTimeout(() => setHandoffTick((n) => n + 1), 400);
        return () => window.clearTimeout(timer);
      }
    }
    handoffDone.current = true;
    if (!k) return;
    setLibSubject(k.subject);
    setLibChapterId(k.id);
    void (req.improveWithAI ? improveEditorial(k.id) : openEditorial(k.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [knowledge, mindMaps, improveEditorial, openEditorial, handoffTick]);
  const dragRef = useRef<{ x: number; y: number; ox: number; oy: number; moved?: boolean } | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const active = useMemo(() => mindMaps.find((m) => m.id === activeId) || mindMaps[0] || null, [mindMaps, activeId]);
  const layout = useMemo(() => (active ? layoutRadialTree(active.nodes) : null), [active]);
  const selectedNodeRecord = useMemo(
    () => active?.nodes.find((node) => node.id === selectedNode) || null,
    [active, selectedNode]
  );

  useEffect(() => {
    const currentName = selectedNodeRecord?.label || (selectedNodeRecord as any)?.name || '';
    setNodeNameDraft(currentName);
    setNodeNoteDraft(selectedNodeRecord?.note || '');
    setNodeNoteStatus(null);
    // Switching maps/nodes replaces the draft. Changes to the node's note are
    // intentionally excluded so the post-save "Saved" acknowledgement remains.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id, selectedNode]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3800);
    return () => window.clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (active && activeId !== active.id) setActiveId(active.id);
  }, [active, activeId]);

  const visibleMaps = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return mindMaps;
    return mindMaps.filter(
      (m) =>
        m.title.toLowerCase().includes(q) ||
        m.subject.toLowerCase().includes(q) ||
        (m.chapter || '').toLowerCase().includes(q) ||
        m.nodes.some((n) => (n.label || (n as any).name || '').toLowerCase().includes(q))
    );
  }, [mindMaps, search]);

  const pad = layout ? paddingFor(layout) : { left: 160, right: 160, top: 90, bottom: 90 };
  const viewBox = layout
    ? `${-layout.maxRadius - pad.left} ${-layout.maxRadius - pad.top} ${(layout.maxRadius + Math.max(pad.left, pad.right)) * 2} ${(layout.maxRadius + Math.max(pad.top, pad.bottom)) * 2}`
    : '0 0 800 600';

  const fit = useCallback(() => {
    const el = wrapRef.current;
    if (!el || !layout) return;
    const span = (layout.maxRadius + 180) * 2;
    const box = Math.min(el.clientWidth, el.clientHeight * 1.35) || 900;
    setScale(Math.max(0.32, Math.min(1.4, box / span)));
    setOffset({ x: 0, y: 0 });
  }, [layout]);

  useEffect(() => {
    fit();
    setSelectedNode('root');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id]);

  /**
   * Unified rename update path:
   * Persists the new branch/name field, immediately updates corresponding node
   * label in shared graph state, and invalidates/refetches cache after save.
   * Both inline-edit and double-click rename handlers dispatch through this path.
   */
  const handleRename = useCallback(
    (nodeId: string, rawName: string) => {
      if (!active) return;
      const target = active.nodes.find((n) => n.id === nodeId);
      const fallback = target?.label || (target as any)?.name || 'Untitled';
      const cleanName = (rawName || '').trim() || fallback;

      // Persist new branch/name field and immediately update corresponding node label in shared graph state
      updateMindMapNode(active.id, nodeId, { label: cleanName, name: cleanName });

      if (selectedNode === nodeId) {
        setNodeNameDraft(cleanName);
      }
      setEditing(null);

      // Invalidate/refetch the node/branch cache after save
      if (invalidateMindMapCache) invalidateMindMapCache();
      if (refetchMindMaps) {
        void refetchMindMaps();
      }

      setToast({ kind: 'ok', text: `Renamed to “${cleanName}”.` });
    },
    [active, selectedNode, updateMindMapNode, invalidateMindMapCache, refetchMindMaps]
  );

  const handleNodeDoubleClick = useCallback(
    (e: React.MouseEvent, node: { id: string; label: string; name?: string }) => {
      e.stopPropagation();
      setSelectedNode(node.id);
      const customVal = (e as any).newName ?? (e as any).value;
      if (typeof customVal === 'string') {
        handleRename(node.id, customVal);
      } else {
        setEditing({ nodeId: node.id, value: node.label || node.name || '' });
      }
    },
    [handleRename]
  );

  const addChild = (parentId: string, label?: string) => {
    const text = (label ?? newNodeLabel).trim();
    if (!text || !active) {
      setToast({ kind: 'err', text: 'Type a label for the branch first.' });
      return;
    }
    // First-level branches get the next palette colour in the context so a branch
    // and its sub-nodes read as one visual unit.
    addMindMapNode(active.id, parentId, text);
    setNewNodeLabel('');
    setSelectedNode(parentId);
  };

  const saveBranchDetails = () => {
    if (!active || !selectedNodeRecord) return;
    const note = nodeNoteDraft.trim();
    const cleanName = nodeNameDraft.trim() || selectedNodeRecord.label || (selectedNodeRecord as any)?.name || 'Untitled';
    const isNameChanged = cleanName !== selectedNodeRecord.label && cleanName !== (selectedNodeRecord as any)?.name;

    if (isNameChanged) {
      handleRename(selectedNodeRecord.id, cleanName);
    }
    updateMindMapNode(active.id, selectedNodeRecord.id, {
      ...(isNameChanged ? { label: cleanName, name: cleanName } : {}),
      note: note || undefined,
    });
    setNodeNameDraft(cleanName);
    setNodeNoteDraft(note);
    setNodeNoteStatus('saved');
    if (invalidateMindMapCache) invalidateMindMapCache();
    if (refetchMindMaps) {
      void refetchMindMaps();
    }
    setToast({
      kind: 'ok',
      text: `Branch details saved for “${cleanName}”.`,
    });
  };

  const exportSvg = () => {
    const svg = wrapRef.current?.querySelector('svg');
    if (!svg || !active) return;
    const source = new XMLSerializer().serializeToString(svg);
    const blob = new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n${source}`], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${active.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'mind-map'}.svg`;
    a.click();
    URL.revokeObjectURL(url);
    setToast({ kind: 'ok', text: 'SVG exported.' });
  };

  const exportOutline = () => {
    if (!active || !layout) return;
    const walk = (id: string, depth: number, out: string[]) => {
      const node = layout.byId[id];
      if (!node) return;
      // The formula/exception line travels with the outline — a pasted outline
      // is as useful as the printed map it came from.
      const note = node.note ? `  (${String(node.note).replace(/\s+/g, ' ').trim()})` : '';
      out.push(`${'  '.repeat(depth)}${depth ? '- ' : '# '}${node.label}${note}`);
      node.childIds.forEach((c) => walk(c, depth + 1, out));
    };
    const out: string[] = [];
    walk('root', 0, out);
    const text = out.join('\n');
    // copyText never throws — the old `navigator.clipboard?.writeText(...).then`
    // crashed with a TypeError on browsers without the async clipboard API
    // (optional chaining left `undefined.then(...)`).
    void copyText(text).then((ok) =>
      setToast(
        ok
          ? { kind: 'ok', text: 'Outline copied — paste it into Notes or the AI tutor.' }
          : { kind: 'err', text: 'Clipboard blocked by the browser.' }
      )
    );
  };

  const runGenerate = async () => {
    const topic = aiTopic.trim() || active?.chapter || active?.title;
    if (!topic) {
      setToast({ kind: 'err', text: 'Enter the topic to map out (e.g. “Ray Optics”).' });
      return;
    }
    setIsGenerating(true);
    try {
      const res = await generateMindMapWithAI(topic, active?.subject || 'Physics');
      if (!res.ok) {
        setToast({ kind: 'err', text: res.message });
        return;
      }
      if (res.mapId) setActiveId(res.mapId);
      setAiTopic('');
      setToast({ kind: 'ok', text: res.message });
    } finally {
      // Without this the spinner would outlive the request and the button stays
      // disabled for the rest of the session if generation ever throws.
      setIsGenerating(false);
    }
  };

  const libraryPanel = (
    <>
        {knowledge.length > 0 && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3 space-y-2" data-testid="editorial-map-library">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-200">
              <LibraryBig className="w-4 h-4" />
              Ready-made chapter maps ({knowledge.length} chapters)
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Open the School-Connect map for a chapter as your own editable copy, or let the AI improve it — the AI
              starts from this map, not from a blank page.
            </p>
            <div className="grid gap-2 sm:grid-cols-[150px_1fr]">
              <select className={inputCls} value={libSubject} onChange={(e) => setLibSubject(e.target.value)} aria-label="Library subject">
                {libSubjects.map((sub) => (
                  <option key={sub} value={sub}>{sub}</option>
                ))}
              </select>
              <select className={inputCls} value={libChapterId} onChange={(e) => setLibChapterId(e.target.value)} aria-label="Library chapter">
                {libChapters.map((k) => (
                  <option key={k.id} value={k.id}>{k.chapter} · {k.classLevel}</option>
                ))}
              </select>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <button className={btnPrimary} disabled={!libChapterId || libBusy !== null} onClick={() => void openEditorial(libChapterId)}>
                {libBusy === 'open' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Network className="w-4 h-4" />}
                Open editorial map
              </button>
              <button className={btnGhost} disabled={!libChapterId || libBusy !== null} onClick={() => void improveEditorial(libChapterId)}>
                {libBusy === 'ai' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-purple-300" />}
                Improve it with AI
              </button>
            </div>
          </div>
        )}
    </>
  );

  return (
    <div className="space-y-5 max-w-[1500px] mx-auto pb-10">
      {/* Header */}
      <div className="p-5 rounded-xl bg-gradient-to-r from-purple-950/60 via-slate-900 to-slate-900 border border-purple-500/30 text-white shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-purple-500/20 text-purple-200 border border-purple-500/30">
              Mind Maps
            </span>
            <span className="text-[11px] text-slate-400 font-mono">{mindMaps.length} map{mindMaps.length === 1 ? '' : 's'} • saved to your account</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-white mt-1">Concept Maps you can actually edit</h1>
          <p className="text-xs text-slate-300 max-w-2xl">
            Every branch is a node you can add, rename, annotate, recolour or delete — and the whole map is stored,
            not just this session. Ask AI for a first draft; if it is unavailable, an editable local starter opens instead.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button className={btnGhost} onClick={() => triggerAIQuickPrompt(`Explain the concept map for ${active?.chapter || active?.title || currentExam} — exam-critical links between the topics.`)}>
            <Sparkles className="w-3.5 h-3.5 text-purple-300" />
            <span>Ask tutor about this map</span>
          </button>
          <button className={btnPrimary} onClick={() => setIsCreating((v) => !v)}>
            <Plus className="w-4 h-4" />
            <span>New map</span>
          </button>
        </div>
      </div>

      {toast && (
        <div
          role={toast.kind === 'err' ? 'alert' : 'status'}
          aria-live="polite"
          className={`px-4 py-2.5 rounded-xl text-sm border ${
            toast.kind === 'ok' ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200' : 'bg-rose-500/10 border-rose-500/40 text-rose-200'
          }`}
        >
          {toast.text}
        </div>
      )}

      {isCreating && (
        <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 grid gap-3 sm:grid-cols-[1fr_180px_1fr_auto] items-end">
          <label className="block">
            <span className="text-[11px] uppercase tracking-wide text-slate-400 font-bold">Map title</span>
            <input className={inputCls} placeholder="Thermodynamics — Full Map" maxLength={120} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
          </label>
          <label className="block">
            <span className="text-[11px] uppercase tracking-wide text-slate-400 font-bold">Subject</span>
            <select className={inputCls} value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.target.value as MindMap['subject'] })}>
              {['Physics', 'Chemistry', 'Mathematics', 'Biology', 'General'].map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[11px] uppercase tracking-wide text-slate-400 font-bold">Chapter / topic</span>
            <input className={inputCls} placeholder="Used as the centre node" maxLength={120} value={draft.chapter} onChange={(e) => setDraft({ ...draft, chapter: e.target.value })} />
          </label>
          <button
            className={btnPrimary}
            onClick={() => {
              if (!draft.title.trim()) {
                setToast({ kind: 'err', text: 'Give the map a title first.' });
                return;
              }
              const map = createMindMap({
                title: draft.title,
                subject: draft.subject,
                chapter: draft.chapter || draft.title,
                rootLabel: draft.chapter || draft.title,
              });
              setActiveId(map.id);
              setDraft({ title: '', subject: draft.subject, chapter: '' });
              setIsCreating(false);
              setToast({ kind: 'ok', text: 'Map created — add branches on the right.' });
            }}
          >
            Create
          </button>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-4">
        {/* Map list */}
        <div className={`lg:w-72 shrink-0 space-y-3 ${isListOpen ? '' : 'hidden lg:block'}`}>
          <div className="flex items-center gap-2">
            <input
              className={inputCls}
              placeholder="Search maps & branches"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <button className={btnGhost} title="Toggle list" onClick={() => setIsListOpen((v) => !v)}>
              <PanelLeft className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-2 max-h-[420px] overflow-y-auto custom-scrollbar pr-1">
            {visibleMaps.length === 0 && (
              <div className="p-5 rounded-xl bg-slate-900 border border-dashed border-slate-700 text-center">
                <Network className="w-6 h-6 text-slate-600 mx-auto mb-2" />
                <p className="text-xs text-slate-400">No map matches that search. Create one, or generate a draft with the AI.</p>
              </div>
            )}
            {visibleMaps.map((m) => {
              const isActive = active?.id === m.id;
              return (
                <div
                  key={m.id}
                  className={`p-3 rounded-xl border cursor-pointer transition group ${
                    isActive ? 'bg-purple-950/40 border-purple-500/50' : 'bg-slate-900 border-slate-800 hover:border-slate-700'
                  }`}
                  onClick={() => setActiveId(m.id)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{m.title}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {m.subject} • {m.nodes.length} nodes • {new Date(m.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                      </p>
                    </div>
                    <button
                      className="opacity-0 group-hover:opacity-100 p-1 rounded text-slate-500 hover:text-rose-300 transition"
                      title="Delete map"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (window.confirm(`Delete “${m.title}” and its ${m.nodes.length} nodes?`)) deleteMindMap(m.id);
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Canvas */}
        <div className="flex-1 min-w-0 space-y-3">
          {!active || !layout ? (
            <div className="p-10 rounded-xl bg-slate-900 border border-slate-800 text-center space-y-3">
              <Network className="w-9 h-9 text-slate-600 mx-auto" />
              <p className="text-sm font-bold text-white">No map yet</p>
              <p className="text-xs text-slate-400">Create a map or generate one — both are stored per subject and come back on any device.</p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button className={btnPrimary} onClick={() => setIsCreating(true)}>
                  <Plus className="w-4 h-4" /> New map
                </button>
                <button className={btnGhost} onClick={runGenerate}>
                  <Sparkles className="w-3.5 h-3.5" /> Generate with AI
                </button>
              </div>
              <div className="text-left pt-2">{libraryPanel}</div>
            </div>
          ) : (
            <>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 flex flex-wrap items-center gap-2">
                <input
                  className="bg-transparent border-b border-transparent hover:border-slate-700 focus:border-blue-500 outline-none text-sm font-bold text-white flex-1 min-w-[160px]"
                  value={active.title}
                  onChange={(e) => renameMindMap(active.id, e.target.value)}
                  title="Rename map"
                />
                <div className="flex items-center gap-1">
                  <button className={btnGhost} onClick={() => setScale((s) => Math.max(0.3, +(s - 0.12).toFixed(2)))} title="Zoom out">
                    <ZoomOut className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[11px] font-mono text-slate-400 w-12 text-center">{Math.round(scale * 100)}%</span>
                  <button className={btnGhost} onClick={() => setScale((s) => Math.min(2.4, +(s + 0.12).toFixed(2)))} title="Zoom in">
                    <ZoomIn className="w-3.5 h-3.5" />
                  </button>
                  <button className={btnGhost} onClick={fit} title="Fit to screen">
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                  <button className={btnGhost} onClick={exportOutline} title="Copy outline">
                    <ListTree className="w-3.5 h-3.5" />
                  </button>
                  <button className={btnGhost} onClick={exportSvg} title="Download SVG">
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div
                ref={wrapRef}
                className="relative rounded-xl bg-slate-950 border border-slate-800 overflow-hidden touch-none"
                style={{ height: 'min(70vh, 620px)' }}
                onWheel={(e) => {
                  if (!e.ctrlKey && Math.abs(e.deltaY) < 4) return;
                  setScale((s) => Math.max(0.3, Math.min(2.4, s - e.deltaY * 0.0015)));
                }}
                onPointerDown={(e) => {
                  // Only pan from empty canvas — never steal pointer capture from a node.
                  // Capturing on the wrap used to swallow clicks on branch labels, so
                  // automation (and students) could not select Branch 1 to rename it.
                  const target = e.target as Element | null;
                  if (target?.closest?.('[data-mm-node]')) return;
                  (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
                  dragRef.current = { x: e.clientX, y: e.clientY, ox: offset.x, oy: offset.y, moved: false };
                }}
                onPointerMove={(e) => {
                  const d = dragRef.current;
                  if (!d) return;
                  const dx = e.clientX - d.x;
                  const dy = e.clientY - d.y;
                  if (!d.moved && Math.hypot(dx, dy) < 4) return;
                  d.moved = true;
                  setOffset({ x: d.ox + dx, y: d.oy + dy });
                }}
                onPointerUp={() => {
                  dragRef.current = null;
                }}
                onPointerCancel={() => {
                  dragRef.current = null;
                }}
              >
                <div className="pointer-events-none absolute left-3 top-2 z-10 text-[10px] uppercase tracking-wider text-slate-500">
                  drag background to pan • click a node to select • double-click to rename
                </div>

                <svg
                  viewBox={viewBox}
                  className="w-full h-full"
                  style={{ cursor: dragRef.current?.moved ? 'grabbing' : 'grab' }}
                  role="img"
                  aria-label={active.title}
                >
                  <defs>
                    <radialGradient id="mm-glow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="rgba(99,102,241,0.22)" />
                      <stop offset="100%" stopColor="rgba(15,23,42,0)" />
                    </radialGradient>
                  </defs>
                  <g transform={`translate(${offset.x / Math.max(0.2, scale)} ${offset.y / Math.max(0.2, scale)}) scale(${scale})`}>
                    <circle cx={0} cy={0} r={layout.maxRadius + 120} fill="url(#mm-glow)" pointerEvents="none" />

                    {layout.nodes.map((n) => {
                      if (!n.parentId) return null;
                      const parent = layout.byId[n.parentId];
                      if (!parent) return null;
                      const c = colorFor(n.color || parent.color);
                      return (
                        <path
                          key={`e_${n.id}`}
                          d={edgePath(parent, n)}
                          fill="none"
                          stroke={c.stroke}
                          strokeOpacity={selectedNode === n.id ? 0.95 : 0.4}
                          strokeWidth={n.depth === 1 ? 2.4 : 1.5}
                          pointerEvents="none"
                        />
                      );
                    })}

                    {layout.nodes.map((n) => {
                      const isRoot = n.depth === 0;
                      const c = colorFor(n.color || (isRoot ? 'purple' : undefined));
                      // Generous hit area so branch labels are easy to target
                      // (automation and touch both benefit from ≥44px targets).
                      const base = nodeSize(n.label, n.depth, n.note);
                      const w = Math.max(base.w, isRoot ? 120 : 88);
                      const h = Math.max(base.h, isRoot ? 48 : 36);
                      const isSelected = selectedNode === n.id;
                      const isEditing = editing?.nodeId === n.id;
                      const selectNode = (e: React.SyntheticEvent) => {
                        e.stopPropagation();
                        setSelectedNode(n.id);
                      };
                      return (
                        <g
                          key={n.id}
                          transform={`translate(${n.x} ${n.y})`}
                          className="cursor-pointer"
                          data-mm-node={n.id}
                          data-mm-label={n.label}
                          data-testid={`mm-node-${n.id}`}
                          role="button"
                          tabIndex={0}
                          aria-label={n.label}
                          aria-pressed={isSelected}
                          style={{ pointerEvents: 'all' }}
                          onPointerDown={(e) => {
                            // Select immediately on pointer down so a quick tap
                            // cannot be lost to pan/click races.
                            e.stopPropagation();
                            setSelectedNode(n.id);
                          }}
                          onClick={selectNode}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedNode(n.id);
                              if (e.key === 'Enter') setEditing({ nodeId: n.id, value: n.label || (n as any).name || '' });
                            }
                          }}
                          onDoubleClick={(e) => handleNodeDoubleClick(e, n)}
                        >
                          {/* Invisible larger hit target behind the visible chip. */}
                          <rect
                            x={-w / 2 - 6}
                            y={-h / 2 - 6}
                            width={w + 12}
                            height={h + 12}
                            rx={isRoot ? 18 : 14}
                            fill="transparent"
                            stroke="transparent"
                          />
                          <rect
                            x={-w / 2}
                            y={-h / 2}
                            width={w}
                            height={h}
                            rx={isRoot ? 16 : 11}
                            fill={isRoot ? 'rgba(88,28,135,0.55)' : c.fill}
                            stroke={isSelected ? '#e2e8f0' : c.stroke}
                            strokeWidth={isSelected ? 2.2 : 1.2}
                          />
                          {isEditing ? (
                            <foreignObject x={-w / 2} y={-h / 2 - 4} width={Math.max(170, w)} height={h + 8}>
                              <input
                                autoFocus
                                data-testid={`mm-rename-${n.id}`}
                                className="w-full h-full px-2 rounded bg-slate-900 border border-blue-500 text-white text-xs outline-none"
                                maxLength={80} value={editing.value}
                                onChange={(e) => setEditing({ nodeId: n.id, value: e.target.value })}
                                onClick={(e) => e.stopPropagation()}
                                onPointerDown={(e) => e.stopPropagation()}
                                onKeyDown={(e) => {
                                  // Do not let the SVG node reopen the editor with its old label.
                                  e.stopPropagation();
                                  if (e.key === 'Enter') { e.preventDefault(); }
                                  if (e.key === 'Enter') {
                                    handleRename(n.id, editing.value);
                                  }
                                  if (e.key === 'Escape') setEditing(null);
                                }}
                                onBlur={() => {
                                  handleRename(n.id, editing.value);
                                }}
                              />
                            </foreignObject>
                          ) : (
                            (() => {
                              const rawLabel = n.label || (n as any).name || '';
                              const lines = wrapNodeLabel(rawLabel, n.depth);
                              const fontSize = isRoot ? 15 : n.depth === 1 ? 12.5 : 11;
                              const lineHeight = fontSize + 2;
                              // Formula / exception chip line — the exact relation a
                              // student has to recall, exactly like a printed map.
                              const noteText =
                                !isRoot && n.note
                                  ? String(n.note).replace(/\s+/g, ' ').trim().slice(0, 46)
                                  : '';
                              const showNote = Boolean(noteText) && lines.length <= 2;
                              const total = lines.length + (showNote ? 1 : 0);
                              const firstDy = -((total - 1) * lineHeight) / 2;
                              return (
                                <text
                                  textAnchor="middle"
                                  dominantBaseline="middle"
                                  fill={isRoot ? '#f8fafc' : c.text}
                                  style={{
                                    fontSize,
                                    fontWeight: n.depth <= 1 ? 700 : 500,
                                    pointerEvents: 'none',
                                    userSelect: 'none',
                                  }}
                                >
                                  {lines.map((line, li) => (
                                    <tspan key={`l${li}`} x={0} dy={li === 0 ? firstDy : lineHeight}>
                                      {line}
                                    </tspan>
                                  ))}
                                  {showNote && (
                                    <tspan
                                      x={0}
                                      dy={lineHeight}
                                      opacity={0.78}
                                      style={{ fontSize: fontSize - 1.5, fontWeight: 500, fontStyle: 'italic' }}
                                    >
                                      {noteText}
                                    </tspan>
                                  )}
                                </text>
                              );
                            })()
                          )}

                          {!isRoot && (
                            <g transform={`translate(${w / 2 - 4} ${-h / 2 - 2})`} opacity={isSelected ? 1 : 0} style={{ pointerEvents: isSelected ? 'all' : 'none' }}>
                              <title>Recolour branch</title>
                              {PALETTE.slice(0, 3).map((p, i) => (
                                <circle
                                  key={p.key}
                                  cx={-i * 13}
                                  cy={0}
                                  r={5}
                                  fill={p.stroke}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    // Recolouring a branch means the whole subtree: keep the
                                    // hierarchy readable instead of painting one lonely node.
                                    const descendants = new Set<string>([n.id]);
                                    let grew = true;
                                    while (grew) {
                                      grew = false;
                                      for (const child of active.nodes) {
                                        if (child.parentId && descendants.has(child.parentId) && !descendants.has(child.id)) {
                                          descendants.add(child.id);
                                          grew = true;
                                        }
                                      }
                                    }
                                    active.nodes
                                      .filter((x) => descendants.has(x.id))
                                      .forEach((x) => updateMindMapNode(active.id, x.id, { color: i === 0 ? 'blue' : i === 1 ? 'emerald' : 'amber' }));
                                  }}
                                />
                              ))}
                            </g>
                          )}
                        </g>
                      );
                    })}
                  </g>
                </svg>
              </div>

              {/* Node editor — also lists branches so selection does not depend only on SVG hits. */}
              <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3" data-testid="mm-node-editor">
                <div className="flex flex-wrap items-center gap-1.5 pb-1">
                  {layout.nodes.map((n) => {
                    const label = n.label || (n as any).name || 'Untitled';
                    return (
                      <button
                        key={`chip_${n.id}`}
                        type="button"
                        data-mm-chip={n.id}
                        data-mm-label={label}
                        data-testid={`mm-chip-${n.id}`}
                        onClick={() => setSelectedNode(n.id)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-bold truncate max-w-[160px] transition border ${
                          selectedNode === n.id
                            ? 'bg-purple-600/40 border-purple-400 text-white'
                            : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-500'
                        }`}
                        title={label}
                      >
                        {n.depth === 0 ? '● ' : n.depth === 1 ? '↳ ' : '·· '}
                        {label}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] uppercase tracking-wide font-bold text-slate-400">Selected node</span>
                  <span className="text-xs font-bold text-white truncate max-w-[240px]" data-testid="mm-selected-label">
                    {selectedNodeRecord?.label || (selectedNodeRecord as any)?.name || layout.byId[selectedNode]?.label || 'root'}
                  </span>
                  {layout.byId[selectedNode] && layout.byId[selectedNode].depth > 0 && (
                    <>
                      <button
                        className={btnGhost}
                        data-testid="mm-rename-btn"
                        onClick={() =>
                          setEditing({
                            nodeId: selectedNode,
                            value: selectedNodeRecord?.label || (selectedNodeRecord as any)?.name || layout.byId[selectedNode]?.label || '',
                          })
                        }
                      >
                        <PencilLine className="w-3.5 h-3.5" /> Rename
                      </button>
                      <button
                        className={btnGhost}
                        onClick={() => {
                          deleteMindMapNode(active.id, selectedNode);
                          setSelectedNode(layout.byId[selectedNode]?.parentId || 'root');
                        }}
                        title="Delete this branch and everything under it"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Delete branch
                      </button>
                    </>
                  )}
                  <div className="ml-auto flex items-center gap-2 text-[11px] text-slate-400 font-mono">
                    <span>{active.nodes.length} nodes</span>
                    <span>•</span>
                    <span>depth {layout.depth}</span>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/45 p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label htmlFor="mind-map-branch-details" className="text-[11px] uppercase tracking-wide font-bold text-slate-300">
                      Branch details / notes
                    </label>
                    <span className="text-[11px] text-slate-500">
                      Add definitions, formulae, examples or reminders for this selected branch.
                    </span>
                  </div>
                  {selectedNodeRecord && selectedNodeRecord.id !== 'root' && (
                    <div className="space-y-1">
                      <label htmlFor="mind-map-branch-name" className="text-[11px] font-medium text-slate-400">
                        Branch name
                      </label>
                      <input
                        id="mind-map-branch-name"
                        data-testid="mm-branch-name"
                        aria-label={`Branch name for ${selectedNodeRecord?.label || 'selected node'}`}
                        className={inputCls}
                        placeholder="Branch name…"
                        maxLength={80} value={nodeNameDraft}
                        onChange={(event) => {
                          setNodeNameDraft(event.target.value);
                          setNodeNoteStatus('editing');
                        }}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') {
                            event.preventDefault();
                            handleRename(selectedNodeRecord.id, nodeNameDraft);
                          }
                        }}
                      />
                    </div>
                  )}
                  <textarea
                    id="mind-map-branch-details"
                    data-testid="mm-branch-details"
                    aria-label={`Branch details and notes for ${selectedNodeRecord?.label || 'selected node'}`}
                    className={`${inputCls} min-h-[92px] resize-y leading-relaxed`}
                    placeholder="Write branch details here…"
                    value={nodeNoteDraft}
                    onChange={(event) => {
                      setNodeNoteDraft(event.target.value);
                      setNodeNoteStatus('editing');
                    }}
                    onKeyDown={(event) => {
                      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
                        event.preventDefault();
                        saveBranchDetails();
                      }
                    }}
                  />
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      className={btnPrimary}
                      data-testid="mm-save-branch-details"
                      disabled={!selectedNodeRecord || nodeNoteStatus !== 'editing'}
                      onClick={saveBranchDetails}
                    >
                      Save branch details
                    </button>
                    <span className="text-[11px] text-slate-400" role="status" aria-live="polite">
                      {nodeNoteStatus === 'saved'
                        ? 'Saved. These details will be here when you reopen the map.'
                        : nodeNoteStatus === 'editing'
                          ? 'Unsaved changes'
                          : selectedNodeRecord?.note
                            ? 'Saved details loaded.'
                            : 'No details saved yet.'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    className={`${inputCls} flex-1`}
                    placeholder={`New branch under “${layout.byId[selectedNode]?.label || 'root'}” — Enter to add`}
                    value={newNodeLabel}
                    onChange={(e) => setNewNodeLabel(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') addChild(selectedNode);
                    }}
                  />
                  <button className={btnPrimary} onClick={() => addChild(selectedNode)}>
                    <CornerDownRight className="w-4 h-4" /> Add branch
                  </button>
                </div>

                {libraryPanel}

                <div className="flex flex-col sm:flex-row gap-2 pt-1 border-t border-slate-800">
                  <input
                    className={`${inputCls} flex-1`}
                    placeholder="Generate a draft map for a topic…"
                    value={aiTopic}
                    onChange={(e) => setAiTopic(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void runGenerate();
                    }}
                  />
                  <button className={btnPrimary} onClick={runGenerate} disabled={isGenerating}>
                    {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                    {isGenerating ? 'Drafting…' : 'AI draft map'}
                  </button>
                </div>

                <p className="text-[11px] text-slate-500 leading-relaxed">
                  Tip: select a branch to save detailed notes, or double-click it to rename it. AI drafts fall back to a
                  clearly labelled local outline when providers are unavailable, so you can always keep editing.
                </p>
              </div>
            </>
          )}
        </div>
      </div>

      <button
        className="fixed bottom-24 right-4 lg:hidden p-3 rounded-full bg-purple-600 text-white shadow-xl active:scale-95"
        onClick={() => setIsListOpen((v) => !v)}
        aria-label="Toggle map list"
      >
        {isListOpen ? <X className="w-5 h-5" /> : <Network className="w-5 h-5" />}
      </button>
    </div>
  );
};
