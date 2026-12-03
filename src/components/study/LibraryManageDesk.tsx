import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { ResourceItem, SubjectName } from '../../types';
import { ncertChaptersFor } from '../../data/ncertBooks';
import { ncertSubjectsForClass } from '../../lib/ncertScope';
import { isLibraryStaff } from '../../lib/libraryScope';
import { publishChecklist } from '../../lib/storeScope';
import { uploadBookFile, uploadChatFile, uploadVideoFile, VIDEO_UPLOAD_ACCEPT } from '../../services/uploadService';
import { displayError } from '../../lib/userFacingError';
import { StorageAllowance } from './StorageAllowance';
import {
  contentUrlFor,
  saveItemContent,
  usesPrivateContent,
} from '../../services/storeService';
import {
  Pencil,
  Plus,
  Trash2,
  X,
  CheckCircle2,
  AlertTriangle,
  Upload,
  Loader2,
  Link2,
} from 'lucide-react';
import { Button } from '../ui/Button';

/**
 * Subject list class se aati hai (ncertScope.ncertSubjectsForClass): Class 6–10
 * me NCERT ke paas ek hi Science book hoti hai, 11–12 me chaar subjects. Isi
 * vocabulary par Library ka class → subject → chapter browse chalta hai, warna
 * Class 10 ka Science material kahin fit nahi hota.
 */
const CLASSES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

const MATERIAL_TYPES: ResourceItem['contentType'][] = [
  'Book',
  'Guide',
  'Notes',
  'Concept Map',
  'Formula Sheet',
  'Practice Set',
  'Revision Paper',
  'Test Series',
  'Video Lecture',
];

type Draft = {
  id: string | null;
  title: string;
  contentType: ResourceItem['contentType'];
  classLevel: number;
  subject: SubjectName;
  chapter: string;
  customChapter: string;
  description: string;
  url: string;
  audience: 'school' | 'global';
  /** Book Store ke liye: 'Free' ya '₹299'. */
  price: string;
  /** true = Book Store (global) me sabko dikhegi/bikegi. */
  publishToStore: boolean;
};

const emptyDraft = (
  classLevel: number,
  contentType: ResourceItem['contentType'] = 'Notes',
  publishToStore = false,
): Draft => ({
  id: null,
  title: '',
  contentType,
  classLevel,
  subject: 'Physics',
  chapter: '',
  customChapter: '',
  description: '',
  url: '',
  audience: 'school',
  price: 'Free',
  publishToStore,
});

/**
 * Library ka upload/manage panel.
 *
 * Yahan se teacher/admin jo bhi daalta hai wahi `marketplaceItems` store me
 * jata hai — jo Study page, AI suggestions aur dashboard padhte hain.
 * Isliye yahan ki ek entry poori website me dikhti hai; alag se kahin aur
 * upload karne ki zarurat nahi.
 *
 * `initialContentType`: "Nayi book publish karo" jaise buttons se aane par
 * 'Book' pehle se chuna hota hai, taaki flow wahi se shuru ho jahan user ne
 * button dabaya tha.
 */
export const LibraryManage: React.FC<{
  initialContentType?: string;
  initialPublishToStore?: boolean;
}> = ({ initialContentType, initialPublishToStore = false }) => {
  const {
    currentUser,
    platformAdmin = false,
    syllabus = [],
    marketplaceItems,
    addMarketplaceItem,
    updateMarketplaceItem,
    removeMarketplaceItem,
    setCurrentView,
  } = useApp();

  const staff = isLibraryStaff({ ...currentUser, platformAdmin });
  const hasSchool = Boolean((currentUser.institutionId || '').trim());
  const isAdmin = currentUser.role === 'institution_admin' || Boolean(platformAdmin);
  const canChooseAudience = isAdmin || (currentUser.role === 'teacher' && hasSchool);
  const defaultClass = useMemo(() => {
    const n = parseInt(String(currentUser.standardClass || '').replace(/\D/g, ''), 10);
    return Number.isFinite(n) && n >= 1 && n <= 12 ? n : 11;
  }, [currentUser.standardClass]);

  /** Aakhri publish — confirmation me "kahan gayi" ke asli links dikhane ke liye. */
  const [published, setPublished] = useState<{
    title: string;
    storeVisible: boolean;
  } | null>(null);
  const [draft, setDraft] = useState<Draft>(() =>
    emptyDraft(
      defaultClass,
      (MATERIAL_TYPES as string[]).includes(initialContentType || '')
        ? (initialContentType as ResourceItem['contentType'])
        : 'Notes',
      initialPublishToStore,
    ),
  );
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [uploading, setUploading] = useState(false);

  const chapters = useMemo(() => {
    const base = [...ncertChaptersFor(draft.classLevel, draft.subject)];
    const seen = new Set(base.map((c) => c.title.trim().toLowerCase()));
    let nextNo = (base[base.length - 1]?.globalNo || 0) + 1;
    for (const ch of syllabus) {
      if (ch.standardClass === `Class ${draft.classLevel}` && ch.subject === draft.subject) {
        const title = (ch.name || '').trim();
        if (title && !seen.has(title.toLowerCase())) {
          seen.add(title.toLowerCase());
          base.push({
            bookId: `syl_${ch.id}`,
            bookName: `${draft.subject} Class ${draft.classLevel}`,
            globalNo: nextNo,
            fileNo: nextNo,
            title,
          });
          nextNo += 1;
        }
      }
    }
    return base;
  }, [draft.classLevel, draft.subject, syllabus]);

  // A Concept Map (mind map) is usually a single-page image OR a PDF, so its
  // upload accepts both; every other material type stays PDF-only.
  const isMap = draft.contentType === 'Concept Map';
  // Video Lecture: file (MP4/WEBM/MOV…) seedha upload karo, ya YouTube/Vimeo
  // ka link paste karo — Study page ka Video Lectures section dono pehchanta
  // hai (`isVideoLecture`).
  const isVideo = draft.contentType === 'Video Lecture';

  const mine = useMemo(
    () =>
      marketplaceItems.filter(
        (i) => i.authorId === currentUser.id || (!i.authorId && !i.isBundled),
      ),
    [marketplaceItems, currentUser.id],
  );

  if (!staff) return null;

  /**
   * PDF seedha upload karo (link ke saath-saath). File storage server par jati
   * hai (`/api/uploads` → Firebase/Supabase Storage) aur wahi URL item me
   * save ho jata hai — isliye student ko PDF app ke andar hi khulti hai.
   */
  const pickFile = async (file: File | null | undefined) => {
    if (!file) return;
    setUploading(true);
    setMsg(null);
    try {
      // Mind maps allow an image or a PDF (uploadChatFile validates both);
      // video lectures take a video file (uploadVideoFile validates);
      // every other material type stays PDF-only via uploadBookFile.
      const res = isMap
        ? await uploadChatFile(file)
        : isVideo
          ? await uploadVideoFile(file)
          : await uploadBookFile(file);
      if (res.ok && res.url) {
        setDraft((d) => ({ ...d, url: res.url as string }));
        setMsg({ kind: 'ok', text: `File upload ho gayi: ${file.name}` });
      } else {
        setMsg({ kind: 'err', text: displayError(res.error, 'Upload fail ho gaya.') });
      }
    } catch (err) {
      // Uploads throw on a dropped connection; without this the spinner stopped
      // and the file silently did not appear in the list.
      setMsg({
        kind: 'err',
        text: displayError(String((err as Error)?.message || err), 'Upload fail ho gaya. Internet check karke dobara try karein.'),
      });
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    const title = draft.title.trim();
    if (!title) {
      setMsg({ kind: 'err', text: 'Title zaruri hai.' });
      return;
    }
    const chapter = (draft.chapter === '__custom' ? draft.customChapter : draft.chapter).trim();

    const effectiveAudience: 'school' | 'global' =
      draft.publishToStore || !hasSchool
        ? 'global'
        : canChooseAudience
          ? draft.audience
          : 'school';

    // Paid/school material ka file URL listing me nahi rakhte (warna bina
    // kharide bhi link mil jata) — wo private table me jata hai, jahan RLS
    // sirf kharidne wale/author/usi school ko deta hai.
    const privateContent = usesPrivateContent({
      price: draft.price,
      audience: effectiveAudience,
    });
    const fileUrl = draft.url.trim();

    // Book Store me publish karne se pehle auto-checklist — adhuri listing nahi jati.
    const asStoreItem = {
      title,
      contentType: draft.contentType,
      subject: draft.subject,
      classLevel: `Class ${draft.classLevel}`,
      description: draft.description,
      url: draft.url,
      price: draft.price,
      authorName: currentUser.name,
    };
    const check = draft.publishToStore
      ? publishChecklist(asStoreItem as never)
      : { ok: false, problems: [] as string[] };
    if (draft.publishToStore && !check.ok) {
      setMsg({ kind: 'err', text: `Store ke liye theek karo: ${check.problems.join(' ')}` });
      return;
    }

    const schoolScopeId =
      effectiveAudience === 'school' ? currentUser.institutionId : undefined;

    const payload = {
      title,
      contentType: draft.contentType,
      subject: draft.subject,
      classLevel: `Class ${draft.classLevel}`,
      chapter: chapter || undefined,
      description: draft.description.trim() || undefined,
      // Private content ka link row me nahi — neeche saveItemContent se jata hai.
      url: privateContent ? undefined : fileUrl || undefined,
      // Store global hota hai — publish karne par audience khud 'global' ho jati hai.
      audience: effectiveAudience,
      schoolId: schoolScopeId,
      institutionId: schoolScopeId,
      price: draft.price.trim() || 'Free',
      storeVisible: draft.publishToStore,
      approvalStatus: draft.publishToStore ? ('approved' as const) : ('draft' as const),
      sellerId: currentUser.id,
    };

    /**
     * File URL ko sahi jagah bhejo (private table ya listing row).
     *
     * Awaited, aur `false` par caller ko batata hai: link row me nahi hota, isliye
     * write fail hone par listing "published" dikhti thi par khulti nahi thi.
     */
    const persistFileUrl = async (itemId: string): Promise<boolean> => {
      if (!privateContent) return true;
      try {
        await saveItemContent(itemId, fileUrl || '');
        return true;
      } catch {
        return false;
      }
    };

    if (draft.id) {
      updateMarketplaceItem(draft.id, payload);
      if (!(await persistFileUrl(draft.id))) {
        setMsg({
          kind: 'err',
          text: `"${title}" ki detail save ho gayi, par file link save nahi hua — students ise khol nahi payenge. Network check karke dobara save karein.`,
        });
        return;
      }
      setMsg({ kind: 'ok', text: `"${title}" update ho gaya — poore app me dikhega.` });
    } else {
      const newId = `lib_${Date.now()}`;
      addMarketplaceItem({
        id: newId,
        tag: `Class ${draft.classLevel} • ${draft.subject}`,
        downloads: 0,
        rating: 0,
        authorName: currentUser.name || 'Teacher',
        authorId: currentUser.id,
        createdAt: new Date().toISOString(),
        ...payload,
      } as ResourceItem);
      if (!(await persistFileUrl(newId))) {
        // Link ke bina listing dead hai — hata do, warna library me ek aisa item
        // reh jayega jo khulta nahi, aur teacher ko lagega publish ho gaya.
        removeMarketplaceItem(newId);
        setMsg({ kind: 'err', text: `"${title}" publish nahi hua — file link save nahi hua. Dobara try karein.` });
        return;
      }
      setMsg({
        kind: 'ok',
        text: draft.publishToStore
          ? `"${title}" Book Store me publish ho gayi — sabko dikhegi (${draft.price.trim() || 'Free'}).`
          : `"${title}" Library me publish ho gaya.`,
      });
      setPublished({ title, storeVisible: draft.publishToStore });
    }
    // Ek jaisi cheezein back-to-back daalna aasaan rahe — publish ke baad
    // bhi wahi material type chuna rahe (Book → phir Book).
    setDraft(emptyDraft(draft.classLevel, draft.contentType));
  };

  const edit = (item: ResourceItem) => {
    setPublished(null);
    // Private content ka link row me nahi hota — author ke liye wapas laao,
    // warna edit karte waqt link khaali dikhta aur save par ud jata.
    if (!item.url) {
      void (async () => {
        try {
          const live = await contentUrlFor(item);
          if (live) setDraft((d) => (d.id === item.id ? { ...d, url: live } : d));
        } catch {
          // The editor simply keeps the empty link field rather than raising an
          // unhandled rejection from a click handler.
        }
      })();
    }

    const n = parseInt(String(item.classLevel || '').replace(/\D/g, ''), 10);
    const known = chapters.some((c) => c.title === item.chapter) || n !== draft.classLevel;
    setDraft({
      id: item.id,
      title: item.title,
      contentType: item.contentType,
      classLevel: Number.isFinite(n) ? n : draft.classLevel,
      subject: (item.subject || 'Physics') as SubjectName,
      chapter: known ? item.chapter || '' : '__custom',
      customChapter: known ? '' : item.chapter || '',
      description: item.description || '',
      url: item.url || '',
      audience: item.audience === 'global' ? 'global' : 'school',
      price: item.price || 'Free',
      publishToStore: item.storeVisible === true,
    });
    setMsg(null);
  };

  return (
    <div className="p-4 rounded-xl border border-[var(--line-2)] bg-[var(--ok-soft)] text-[var(--ink)] space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-black flex items-center gap-2">
          <Plus className="w-4 h-4 text-[var(--brand-ink)]" />
          {draft.id ? 'Material edit karo' : 'Naya material daalo'}
        </h3>
        {draft.id && (
          <Button variant="ghost"
            type="button"
            onClick={() => setDraft(emptyDraft(draft.classLevel, draft.contentType))}
            className="text-xs text-[var(--ink-2)] hover:text-[var(--ink)] flex items-center gap-1"
          >
            <X className="w-3 h-3" /> cancel edit
          </Button>
        )}
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <input
          value={draft.title}
          onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          placeholder="Title — jaise 'Ray Optics Practice Set 2026'"
          className="px-3 py-2 rounded-lg bg-[var(--surface)] border border-[var(--line)] text-xs text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:ring-1 focus:ring-emerald-500"
        />
        <select
          value={draft.contentType}
          aria-label="Material type"
          onChange={(e) =>
            setDraft({ ...draft, contentType: e.target.value as ResourceItem['contentType'] })
          }
          className="px-3 py-2 rounded-lg bg-[var(--surface)] border border-[var(--line)] text-xs text-[var(--ink)] focus:outline-none focus:ring-1 focus:ring-emerald-500"
        >
          {MATERIAL_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <select
          value={draft.classLevel}
          onChange={(e) => {
            const classLevel = Number(e.target.value);
            const allowed = ncertSubjectsForClass(classLevel);
            setDraft({
              ...draft,
              classLevel,
              // Class badalne par purana subject agar us class me nahi hai
              // (Physics → Class 10) to pehla valid subject chuno.
              subject: allowed.includes(draft.subject) ? draft.subject : allowed[0],
              chapter: '',
              customChapter: '',
            });
          }}
          className="px-3 py-2 rounded-lg bg-[var(--surface)] border border-[var(--line)] text-xs text-[var(--ink)] focus:outline-none focus:ring-1 focus:ring-emerald-500"
        >
          {CLASSES.map((c) => (
            <option key={c} value={c}>
              Class {c}
            </option>
          ))}
        </select>
        <select
          value={draft.subject}
          onChange={(e) =>
            setDraft({
              ...draft,
              subject: e.target.value as SubjectName,
              chapter: '',
              customChapter: '',
            })
          }
          className="px-3 py-2 rounded-lg bg-[var(--surface)] border border-[var(--line)] text-xs text-[var(--ink)] focus:outline-none focus:ring-1 focus:ring-emerald-500"
        >
          {ncertSubjectsForClass(draft.classLevel).map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={draft.chapter}
          onChange={(e) => setDraft({ ...draft, chapter: e.target.value })}
          className="px-3 py-2 rounded-lg bg-[var(--surface)] border border-[var(--line)] text-xs text-[var(--ink)] focus:outline-none focus:ring-1 focus:ring-emerald-500"
        >
          <option value="">Chapter (optional)</option>
          {chapters.map((c) => (
            <option key={`${c.globalNo}-${c.title}`} value={c.title}>
              Chapter {c.globalNo} · {c.title}
            </option>
          ))}
          <option value="__custom">Apna chapter likho…</option>
        </select>
        {draft.chapter === '__custom' && (
          <input
            value={draft.customChapter}
            onChange={(e) => setDraft({ ...draft, customChapter: e.target.value })}
            placeholder="Chapter ka naam"
            className="px-3 py-2 rounded-lg bg-[var(--surface)] border border-[var(--line)] text-xs text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:ring-1 focus:ring-emerald-500"
          />
        )}
      </div>

      {/* File: PDF seedha upload karo, ya link paste karo (dono chalte hain).
          Video Lecture me file ki jagah YouTube/Vimeo link bhi chalta hai. */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--surface-2)] border border-[var(--line)] text-xs text-[var(--ink)] cursor-pointer hover:bg-[var(--surface-3)] transition">
            {uploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            {uploading
              ? 'Upload ho rahi hai…'
              : isVideo
                ? 'Video upload karo'
                : isMap
                  ? 'Mind map (image / PDF) upload karo'
                  : 'PDF upload karo'}
            <input
              type="file"
              accept={isVideo ? VIDEO_UPLOAD_ACCEPT : isMap ? 'application/pdf,.pdf,image/*' : 'application/pdf,.pdf'}
              aria-label={isVideo ? 'Video lecture file chuno' : isMap ? 'Mind map image ya PDF chuno' : 'PDF file chuno'}
              className="hidden"
              onChange={(e) => void pickFile(e.target.files?.[0])}
            />
          </label>
          <Button variant="ghost"
          type="button"
          onClick={() => setCurrentView('seller-panel' as never)}
          className="px-3 py-2 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface-3)] border border-[var(--line)] text-xs font-semibold text-[var(--ink)]"
        >
          Meri bikri / earning ↗
        </Button>
        <span className="text-xs text-[var(--muted)]">
            {isVideo ? 'MP4 / WEBM / MOV' : isMap ? 'Image ya PDF' : 'PDF'} · <StorageAllowance />
            {isVideo ? ' · YouTube/Vimeo ka link paste karte hi video app ke andar hi chalti hai' : ''}
            {isMap ? ' · mind map ek-page image sabse achhi dikhti hai' : ''}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Link2 className="w-3.5 h-3.5 text-[var(--muted)] shrink-0" aria-hidden="true" />
          <input
            value={draft.url}
            onChange={(e) => setDraft({ ...draft, url: e.target.value })}
            placeholder={isVideo ? 'YouTube / Vimeo link, ya uploaded video ka URL' : 'ya PDF / Drive ka link paste karo'}
            aria-label={isVideo ? 'Video link' : 'PDF ya Drive link'}
            className="w-full px-3 py-2 rounded-lg bg-[var(--surface)] border border-[var(--line)] text-xs text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:ring-1 focus:ring-emerald-500"
          />
        </div>

        {draft.url && (
          <p className="text-xs text-[var(--brand-ink)] truncate">File taiyar: {draft.url}</p>
        )}
      </div>

      <textarea
        value={draft.description}
        onChange={(e) => setDraft({ ...draft, description: e.target.value })}
        placeholder="Thoda sa description (optional)"
        rows={2}
        className="w-full px-3 py-2 rounded-lg bg-[var(--surface)] border border-[var(--line)] text-xs text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:ring-1 focus:ring-emerald-500"
      />

      {canChooseAudience && hasSchool && (
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span className="text-[var(--muted)]">Kaun dekhega:</span>
          {(
            [
              ['school', 'Sirf mere school ke bacche'],
              ['global', 'Sabhi (independent students bhi)'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="radio"
                name="library-audience"
                checked={draft.audience === key}
                onChange={() => setDraft({ ...draft, audience: key })}
                className="accent-emerald-500"
              />
              {label}
            </label>
          ))}
        </div>
      )}

      {/* Book Store (team ne bola: koi bhi apni book bech sake) */}
      <div className="rounded-xl border border-[var(--line-2)] bg-[var(--warn-soft)] p-3 space-y-2">
        <label className="flex items-center gap-2 text-xs text-[var(--warn-ink)] cursor-pointer">
          <input
            type="checkbox"
            checked={draft.publishToStore}
            onChange={(e) => setDraft({ ...draft, publishToStore: e.target.checked })}
            className="accent-amber-500"
          />
          Book Store me publish karo (sabko dikhegi — free ya paid)
        </label>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={draft.price}
            onChange={(e) => setDraft({ ...draft, price: e.target.value })}
            placeholder="Free ya 299"
            aria-label="Book ka price"
            className="w-28 px-3 py-2 rounded-lg bg-[var(--surface)] border border-[var(--line)] text-xs text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
          <span className="text-xs text-[var(--muted)]">
            'Free' likho ya ₹ me daam. NCERT material free hi rahega.
          </span>
        </div>
        {draft.publishToStore && (
          <ul className="text-xs text-[var(--muted)] space-y-0.5">
            <li>• Checklist: naam, type, subject, class, valid PDF link — sab bhara ho.</li>
            <li>• Paid book par aapka naam dikhega (rating sirf kharidne wale dete hain).</li>
          </ul>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button variant="ghost"
          type="button"
          onClick={save}
          className="btn btn-primary btn-sm"
        >
          {draft.id ? 'Save changes' : 'Publish to Library'}
        </Button>
        <span className="text-xs text-[var(--muted)]">
          {isAdmin
            ? 'Admin: global material independent students ko bhi dikhega.'
            : 'Teacher: material sirf aapke school ke bacchon ko dikhega.'}
        </span>
      </div>

      {msg && (
        <p
          className={`text-xs flex items-center gap-1.5 ${
            msg.kind === 'ok' ? 'text-[var(--brand-ink)]' : 'text-[var(--warn-ink)]'
          }`}
        >
          {msg.kind === 'ok' ? (
            <CheckCircle2 className="w-3.5 h-3.5" />
          ) : (
            <AlertTriangle className="w-3.5 h-3.5" />
          )}
          {msg.text}
        </p>
      )}

      {/* Publish hone ke baad "asli me kahan gayi" — seedha wahan jakar dekh
          sakte hain. Yeh links tabhi dikhte hain jab waqai publish hua ho. */}
      {published && (
        <div className="rounded-xl border border-[var(--line-2)] bg-[var(--ok-soft)] p-3 space-y-2">
          <p className="text-xs text-[var(--brand-ink)]">
            <CheckCircle2 className="w-3.5 h-3.5 inline mr-1 align-[-2px]" />
            “{published.title}” ab live hai — kahan dikhegi:
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="ghost" type="button" size="sm"
              onClick={() => setCurrentView('study' as never)}
              className="border border-[var(--line)]"
              title="Study page — students yahan padhte hain"
            >
              Study page ↗
            </Button>
            {published.storeVisible && (
              <Button variant="ghost" type="button" size="sm"
                onClick={() => setCurrentView('book-store' as never)}
                className="border border-[var(--line)]"
                title="Book Store ki listing"
              >
                Book Store ↗
              </Button>
            )}
            <Button variant="ghost" type="button" size="sm"
              onClick={() => setCurrentView('seller-panel' as never)}
              className="border border-[var(--line)]"
              title="Bikri, rating aur earning ka hisaab"
            >
              Meri books / bikri dekho ↗
            </Button>
            <span className="text-xs text-[var(--muted)]">
              Library ki shelf me bhi class → subject → chapter ke saath dikhega.
            </span>
          </div>
        </div>
      )}

      {mine.length > 0 && (
        <div className="pt-2 border-t border-[var(--line)]">
          <p className="text-xs uppercase tracking-wide text-[var(--muted)] mb-2">
            Mera material ({mine.length})
          </p>
          <ul className="space-y-1.5">
            {mine.map((item) => (
              <li
                key={item.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[var(--surface)] border border-[var(--line)]"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold truncate">{item.title}</p>
                  <p className="text-xs text-[var(--muted)]">
                    {item.contentType}
                    {item.classLevel ? ` · ${item.classLevel}` : ''}
                    {item.chapter ? ` · ${item.chapter}` : ''}
                    {item.audience === 'global' ? ' · global' : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button variant="ghost"
                    type="button"
                    aria-label={`Edit ${item.title}`}
                    onClick={() => edit(item)}
                    className="p-1.5 rounded-lg text-[var(--muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-2)]"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </Button>
                  <Button variant="ghost"
                    type="button"
                    aria-label={`Delete ${item.title}`}
                    onClick={() => removeMarketplaceItem(item.id)}
                    className="p-1.5 rounded-lg text-[var(--danger)] hover:text-[var(--on-brand)] hover:bg-[var(--danger)]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};
