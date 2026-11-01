import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Pencil, Plus, Store, Trash2, Wallet } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { validateMarketplaceItem } from '../../lib/validate';
import { setLibraryManageIntent } from '../../lib/libraryFocus';
import type { ResourceItem } from '../../types';

/**
 * Sell side of the Book Store.
 *
 * This used to be a separate "Marketplace" tab on the faculty desk. It was the
 * same shop seen from behind the counter — a second screen with its own copy
 * of "publish a resource", its own listing grid and its own search — so the
 * two read as duplicates. The publish form, the edit control and the withdraw
 * action now live here, in the store they publish into, and the desk tab is
 * gone.
 *
 * Only roles that can author material see it (teacher, institution admin).
 */

const CLASS_OPTIONS = Array.from({ length: 12 }, (_, index) => `Class ${index + 1}`);
const SUBJECT_OPTIONS = ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'Science'];
const CONTENT_TYPES = [
  'Notes',
  'Guide',
  'Concept Map',
  'Formula Sheet',
  'Practice Set',
  'Course',
  'Test Series',
  'Book',
];

const canSell = (role?: string) => role === 'teacher' || role === 'institution_admin';

const Field: React.FC<{
  label: string;
  htmlFor: string;
  grow?: boolean;
  children: React.ReactNode;
}> = ({ label, htmlFor, grow, children }) => (
  <div
    className={`grid gap-1 text-xs text-[var(--muted)] ${grow ? 'flex-1 min-w-[12rem]' : 'min-w-[8rem]'}`}
  >
    <label className="font-semibold" htmlFor={htmlFor}>
      {label}
    </label>
    {children}
  </div>
);

export const StoreSellerDesk: React.FC = () => {
  const {
    currentUser,
    marketplaceItems,
    addMarketplaceItem,
    removeMarketplaceItem,
    updateMarketplaceItem,
    setCurrentView,
  } = useApp();

  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [tag, setTag] = useState('');
  const [price, setPrice] = useState('');
  const [url, setUrl] = useState('');
  const [type, setType] = useState<ResourceItem['contentType']>('Book');
  const [klass, setKlass] = useState('Class 12');
  const [subject, setSubject] = useState('Physics');
  const [chapter, setChapter] = useState('');
  const [audience, setAudience] = useState<'school' | 'global'>('global');
  const [message, setMessage] = useState('');
  const [messageKind, setMessageKind] = useState<'ok' | 'error'>('ok');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState({ title: '', price: '', tag: '' });

  const mine = useMemo(
    () => marketplaceItems.filter((item) => item.authorId === currentUser?.id),
    [marketplaceItems, currentUser?.id],
  );

  if (!currentUser || !canSell(currentUser.role)) return null;

  const say = (kind: 'ok' | 'error', text: string) => {
    setMessageKind(kind);
    setMessage(text);
  };

  const publish = (event: React.FormEvent) => {
    event.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle || /<[^>]*>/.test(cleanTitle)) {
      say('error', 'Book ka title likho — sirf text, koi markup nahi.');
      return;
    }
    // A price is either empty (free) or a number. validateMarketplaceItem's
    // parsePrice() folds junk like "abc" into 0, so the check has to happen
    // here or the literal text reaches the listing students read.
    const rawPrice = price.trim();
    if (rawPrice && !/^(₹|rs\.?|inr)?\s*\d+(?:[.,]\d+)?$/i.test(rawPrice)) {
      say('error', 'Price sirf number ho — jaise 299 ya ₹299. Khaali chhodo to free.');
      return;
    }
    const check = validateMarketplaceItem({
      title: cleanTitle,
      tag: tag.trim(),
      price: price.trim(),
      authorName: currentUser.name,
      url: url.trim(),
    });
    if (!check.valid) {
      say('error', check.message);
      return;
    }
    const item: ResourceItem = {
      id: `res_${Date.now()}`,
      title: cleanTitle,
      tag: tag.trim() || `${klass} · ${subject}`,
      price: price.trim() || 'Free',
      downloads: 0,
      rating: 0,
      authorName: currentUser.name,
      authorId: currentUser.id,
      createdAt: new Date().toISOString(),
      contentType: type,
      url: url.trim() || undefined,
      classLevel: klass,
      subject: subject as never,
      chapter: chapter.trim() || undefined,
      audience: currentUser.institutionId && audience === 'school' ? 'school' : 'global',
      schoolId:
        currentUser.institutionId && audience === 'school' ? currentUser.institutionId : undefined,
      institutionId:
        currentUser.institutionId && audience === 'school' ? currentUser.institutionId : undefined,
    };
    addMarketplaceItem(item);
    setTitle('');
    setUrl('');
    setTag('');
    setChapter('');
    setPrice('');
    setOpen(false);
    say(
      'ok',
      `“${item.title}” Book Store me live hai — students ise kharid ya free me le sakte hain.`,
    );
  };

  const startEdit = (item: ResourceItem) => {
    setEditingId(item.id);
    setDraft({ title: item.title, price: item.price, tag: item.tag });
  };

  const saveEdit = (item: ResourceItem) => {
    const nextTitle = draft.title.trim() || item.title;
    if (/<[^>]*>/.test(nextTitle)) {
      say('error', 'Title me markup nahi chalega — sirf text.');
      return;
    }
    /**
     * The EDIT form had no price check at all. `validateMarketplaceItem` runs on
     * create, so "abc" was refused there — but an edit could rewrite a ₹299
     * listing to "abc", and everything downstream reads a price it cannot parse
     * as ₹0 (`parsePriceToPaise`), i.e. the paid PDF became a free download for
     * every student. Same rule as create: empty means free, anything else must
     * be a number.
     */
    const nextPrice = draft.price.trim() || item.price;
    if (nextPrice && !/^(₹|rs\.?|inr)?\s*\d+(?:[.,]\d+)?$/i.test(nextPrice)) {
      say('error', 'Price sirf number ho — jaise 299 ya ₹299. Khaali chhodo to free.');
      return;
    }
    const check = validateMarketplaceItem({
      title: nextTitle,
      tag: draft.tag.trim(),
      price: nextPrice,
      authorName: currentUser.name,
    });
    if (!check.valid) {
      say('error', check.message);
      return;
    }
    const ok = updateMarketplaceItem(item.id, {
      title: nextTitle,
      price: nextPrice,
      tag: draft.tag.trim() || item.tag,
    });
    setEditingId(null);
    say(ok ? 'ok' : 'error', ok ? 'Listing update ho gayi.' : 'Listing update nahi hui.');
  };

  return (
    <section className="card-desk space-y-3" aria-labelledby="store-sell-title">
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-0">
          <p className="eyebrow">Sell · Apni book</p>
          <h2 id="store-sell-title" className="card-title mb-0">
            Book Store me becho
          </h2>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={() => setCurrentView('seller-panel' as never)}
          >
            <Wallet className="ic" aria-hidden="true" /> Bikri aur payout
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
          >
            <Plus className="ic" aria-hidden="true" /> {open ? 'Form band karo' : 'Nayi book'}
          </button>
        </div>
      </div>

      <p className="gb-note mb-0">
        Jo yahan publish hoga wo isi store me turant dikhega — Library, Meri Study aur PYQ me bhi.
        {mine.length > 0
          ? ` Aapki ${mine.length} listing${mine.length === 1 ? '' : 's'} live ${mine.length === 1 ? 'hai' : 'hain'}.`
          : ' Abhi aapki koi listing nahi hai.'}
      </p>

      {message && (
        <p
          role={messageKind === 'error' ? 'alert' : 'status'}
          className={`gb-note mb-0 ${messageKind === 'error' ? 'text-[var(--danger-ink)]' : 'text-[var(--brand-ink)]'}`}
        >
          {messageKind === 'error' ? (
            <AlertCircle className="ic mr-1 inline" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="ic mr-1 inline" aria-hidden="true" />
          )}
          {message}
        </p>
      )}

      {open && (
        <form onSubmit={publish} className="space-y-3">
          <div className="flex flex-wrap items-end gap-2">
            <Field label="Title" htmlFor="store-book-title" grow>
              <input
                id="store-book-title"
                className="form-control"
                maxLength={120}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. Rotational Motion — full notes"
                required
              />
            </Field>
            <Field label="Price" htmlFor="store-book-price">
              <input
                id="store-book-price"
                className="form-control"
                value={price}
                onChange={(event) => setPrice(event.target.value)}
                placeholder="Khaali = free · ₹299"
              />
            </Field>
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <Field label="Class" htmlFor="store-book-class">
              <select
                id="store-book-class"
                className="form-control"
                value={klass}
                onChange={(event) => setKlass(event.target.value)}
              >
                {CLASS_OPTIONS.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </Field>
            <Field label="Subject" htmlFor="store-book-subject">
              <select
                id="store-book-subject"
                className="form-control"
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
              >
                {SUBJECT_OPTIONS.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </Field>
            <Field label="Type" htmlFor="store-book-type">
              <select
                id="store-book-type"
                className="form-control"
                value={type}
                onChange={(event) =>
                  setType(event.target.value as ResourceItem['contentType'])
                }
              >
                {CONTENT_TYPES.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </Field>
            {currentUser.institutionId && (
              <Field label="Audience" htmlFor="store-book-audience">
                <select
                id="store-book-audience"
                  className="form-control"
                  value={audience}
                  onChange={(event) => setAudience(event.target.value as 'school' | 'global')}
                >
                  <option value="global">Sab students</option>
                  <option value="school">Sirf mere school</option>
                </select>
              </Field>
            )}
          </div>

          <div className="flex flex-wrap items-end gap-2">
            <Field label="File / link (optional)" htmlFor="store-book-url" grow>
              <input
                id="store-book-url"
                className="form-control"
                type="url"
                maxLength={400}
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://…"
              />
            </Field>
            <Field label="Chapter (optional)" htmlFor="store-book-chapter">
              <input
                id="store-book-chapter"
                className="form-control"
                maxLength={120}
                value={chapter}
                onChange={(event) => setChapter(event.target.value)}
                placeholder="e.g. Ray Optics"
              />
            </Field>
            <Field label="Tag (optional)" htmlFor="store-book-tag">
              <input
                id="store-book-tag"
                className="form-control"
                maxLength={40}
                value={tag}
                onChange={(event) => setTag(event.target.value)}
                placeholder="e.g. JEE Main"
              />
            </Field>
          </div>

          <div className="flex items-center gap-2">
            <button type="submit" className="btn btn-primary">
              <Store className="ic" aria-hidden="true" /> Publish to Book Store
            </button>
            <button type="button" className="btn btn-quiet" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <span className="gb-note mb-0">Price khaali chhodo to free listing banti hai.</span>
          </div>
        </form>
      )}

      {mine.length > 0 && (
        <ul className="space-y-2">
          {mine.map((item) => (
            <li key={item.id} className="rounded-xl border border-[var(--line)] p-3">
              {editingId === item.id ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-end gap-2">
                    <Field label="Title" htmlFor="store-edit-title" grow>
                      <input
                        id="store-edit-title"
                        className="form-control"
                        value={draft.title}
                        onChange={(event) =>
                          setDraft((prev) => ({ ...prev, title: event.target.value }))
                        }
                      />
                    </Field>
                    <Field label="Price" htmlFor="store-edit-price">
                      <input
                        id="store-edit-price"
                        className="form-control"
                        value={draft.price}
                        onChange={(event) =>
                          setDraft((prev) => ({ ...prev, price: event.target.value }))
                        }
                      />
                    </Field>
                    <Field label="Tag" htmlFor="store-edit-tag">
                      <input
                        id="store-edit-tag"
                        className="form-control"
                        value={draft.tag}
                        onChange={(event) =>
                          setDraft((prev) => ({ ...prev, tag: event.target.value }))
                        }
                      />
                    </Field>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => saveEdit(item)}>
                      Save
                    </button>
                    <button
                      type="button"
                      className="btn btn-quiet btn-sm"
                      onClick={() => setEditingId(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold">{item.title}</p>
                    <p className="gb-note mb-0">
                      {item.price} · {item.downloads} downloads · {item.rating || 0}★
                    </p>
                  </div>
                  <div className="ml-auto flex items-center gap-2">
                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      onClick={() => startEdit(item)}
                    >
                      <Pencil className="ic" aria-hidden="true" /> Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-quiet btn-sm"
                      onClick={() => {
                        removeMarketplaceItem(item.id);
                        say('ok', `“${item.title}” store se hata diya.`);
                      }}
                    >
                      <Trash2 className="ic" aria-hidden="true" /> Withdraw
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <button
        type="button"
        className="btn btn-quiet btn-sm"
        onClick={() => {
          setLibraryManageIntent({ contentType: 'Book', publishToStore: true });
          setCurrentView('ncert' as never);
        }}
      >
        Library se class → chapter ke saath publish karo
      </button>
    </section>
  );
};

export default StoreSellerDesk;
