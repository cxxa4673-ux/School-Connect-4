import React from 'react';
import { Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import type { Question, Test } from '../../types';
import { RichText } from '../../utils/mathRenderer';
import { teacherSubjectTone } from './TeacherPortalShell';

interface TeacherQuestionBankProps {
  questions: Question[];
  tests: Test[];
  onUpdate: (id: string, patch: Partial<Question>) => boolean;
  onDelete: (id: string) => boolean;
  onGoCreate: () => void;
}

const difficultyPill = (difficulty: Question['difficulty']) => {
  if (difficulty === 'Easy') return 'pill pill-ok';
  if (difficulty === 'Hard') return 'pill pill-late';
  return 'pill pill-marking';
};

interface EditDraft {
  questionText: string;
  chapter: string;
  explanation: string;
  difficulty: Question['difficulty'];
  options: string[];
  correctOptionIndex: number;
}

const blankDraft: EditDraft = {
  questionText: '',
  chapter: '',
  explanation: '',
  difficulty: 'Medium',
  options: ['', '', '', ''],
  correctOptionIndex: 0,
};

const TeacherQuestionBank: React.FC<TeacherQuestionBankProps> = ({
  questions,
  tests,
  onUpdate,
  onDelete,
  onGoCreate,
}) => {
  const [query, setQuery] = React.useState('');
  const [subject, setSubject] = React.useState('all');
  const [difficulty, setDifficulty] = React.useState('all');
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState<EditDraft>(blankDraft);
  const [pendingDeleteId, setPendingDeleteId] = React.useState<string | null>(null);
  const [msg, setMsg] = React.useState<{ text: string; kind: 'ok' | 'err' } | null>(null);

  const flash = (text: string, kind: 'ok' | 'err' = 'ok') => {
    setMsg({ text, kind });
    window.setTimeout(() => setMsg(null), 4000);
  };

  const subjects = React.useMemo(
    () => Array.from(new Set(questions.map((q) => q.subject).filter(Boolean))).sort(),
    [questions],
  );

  const visible = questions.filter((q) => {
    if (subject !== 'all' && q.subject !== subject) return false;
    if (difficulty !== 'all' && q.difficulty !== difficulty) return false;
    const needle = query.trim().toLowerCase();
    if (!needle) return true;
    return `${q.questionText || ''} ${q.chapter || ''} ${q.subject || ''}`
      .toLowerCase()
      .includes(needle);
  });

  const usedIn = (questionId: string) =>
    tests.filter((test) => (test.questions || []).some((tq) => tq.id === questionId)).length;

  const startEdit = (q: Question) => {
    setPendingDeleteId(null);
    setEditingId(q.id);
    setDraft({
      questionText: q.questionText || '',
      chapter: q.chapter || '',
      explanation: q.explanation || '',
      difficulty: q.difficulty || 'Medium',
      options: [0, 1, 2, 3].map((i) => q.options?.[i] ?? ''),
      correctOptionIndex:
        typeof q.correctOptionIndex === 'number' ? q.correctOptionIndex : 0,
    });
  };

  const saveEdit = () => {
    if (!editingId) return;
    const text = draft.questionText.trim();
    if (text.length < 10) {
      flash('Question text must be at least 10 characters.', 'err');
      return;
    }
    const options = draft.options.map((option) => option.trim());
    if (options.some((option) => !option)) {
      flash('Every option needs text before you can save.', 'err');
      return;
    }
    const ok = onUpdate(editingId, {
      questionText: text,
      chapter: draft.chapter.trim(),
      explanation: draft.explanation.trim(),
      difficulty: draft.difficulty,
      options,
      correctOptionIndex: draft.correctOptionIndex,
    });
    if (!ok) {
      flash('That question could not be updated — it is not yours to edit.', 'err');
      return;
    }
    setEditingId(null);
    flash('Question updated. Every test built from it picks up the change.');
  };

  const confirmDelete = (questionId: string) => {
    const ok = onDelete(questionId);
    setPendingDeleteId(null);
    if (editingId === questionId) setEditingId(null);
    if (!ok) {
      flash('That question could not be deleted — it is not yours to withdraw.', 'err');
      return;
    }
    flash('Question withdrawn from the bank. Tests already composed from it keep their copy.');
  };

  return (
    <section className="card-desk" aria-labelledby="bank-title">
      <header className="card-desk-head">
        <div>
          <p className="card-eyebrow">Question bank</p>
          <h2 id="bank-title" className="card-title">
            Published questions ({questions.length})
          </h2>
        </div>
        <button type="button" className="btn btn-accent" onClick={onGoCreate}>
          <Plus className="ic" aria-hidden="true" />
          New question
        </button>
      </header>

      <p className="gb-bank-lede">
        Questions you authored. Edit to correct the text, options, answer key or
        explanation; withdraw to pull it out of every student&rsquo;s practice pool.
      </p>

      {msg && (
        <p
          role={msg.kind === 'err' ? 'alert' : 'status'}
          className={`gb-bank-msg${msg.kind === 'err' ? ' is-red' : ''}`}
        >
          {msg.text}
        </p>
      )}

      {questions.length === 0 ? (
        <div className="gb-bank-empty">
          <p className="empty-note">You have not published any questions yet.</p>
          <button type="button" className="btn btn-accent" onClick={onGoCreate}>
            <Plus className="ic" aria-hidden="true" />
            Add your first question
          </button>
        </div>
      ) : (
        <>
          <div className="toolbar toolbar-inset">
            <div className="toolbar-field toolbar-grow">
              <label className="toolbar-label" htmlFor="bank-search">
                Search
              </label>
              <input
                id="bank-search"
                type="search"
                className="form-control"
                placeholder="Question text or chapter"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <div className="toolbar-field">
              <label className="toolbar-label" htmlFor="bank-subject">
                Subject
              </label>
              <select
                id="bank-subject"
                className="form-select"
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
              >
                <option value="all">All subjects</option>
                {subjects.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
            <div className="toolbar-field">
              <label className="toolbar-label" htmlFor="bank-difficulty">
                Difficulty
              </label>
              <select
                id="bank-difficulty"
                className="form-select"
                value={difficulty}
                onChange={(event) => setDifficulty(event.target.value)}
              >
                <option value="all">Any level</option>
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
            </div>
            <p className="toolbar-status" role="status">
              {visible.length} of {questions.length} shown
            </p>
          </div>

          {visible.length === 0 ? (
            <p className="empty-note">No question matches those filters.</p>
          ) : (
            <div className="table-responsive">
              <table className="table gb-bank-table align-middle">
                <caption className="visually-hidden">
                  Questions you authored, with their difficulty and how many of your
                  tests use them
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Question</th>
                    <th scope="col">Difficulty</th>
                    <th scope="col">Used in</th>
                    <th scope="col" className="text-end">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((q) => {
                    const isEditing = editingId === q.id;
                    const used = usedIn(q.id);
                    return (
                      <React.Fragment key={q.id}>
                        <tr className={isEditing ? 'is-editing' : undefined}>
                          <td>
                            <p className="gb-bank-q">
                              <RichText text={q.questionText} />
                            </p>
                            <p className="gb-bank-meta">
                              <span className={`chip chip-${teacherSubjectTone(q.subject)}`}>
                                <span className="chip-dot" aria-hidden="true" />
                                {q.subject}
                              </span>
                              <span>{q.chapter || 'No chapter'}</span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {q.examType}
                                {q.year ? ` ${q.year}` : ''}
                              </span>
                            </p>
                          </td>
                          <td>
                            <span className={difficultyPill(q.difficulty)}>{q.difficulty}</span>
                          </td>
                          <td className="gb-bank-used">
                            {used} {used === 1 ? 'test' : 'tests'}
                          </td>
                          <td>
                            <div className="gb-bank-actions">
                              {isEditing ? (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-accent"
                                    onClick={saveEdit}
                                    title="Save the changes to this question"
                                  >
                                    <Save className="ic" aria-hidden="true" />
                                    Save
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-quiet"
                                    onClick={() => setEditingId(null)}
                                    title="Discard the changes"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : pendingDeleteId === q.id ? (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-accent"
                                    onClick={() => confirmDelete(q.id)}
                                    title="Withdraw this question for good"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-quiet"
                                    onClick={() => setPendingDeleteId(null)}
                                    title="Keep this question"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline"
                                    onClick={() => startEdit(q)}
                                    title="Edit this question"
                                  >
                                    <Pencil className="ic" aria-hidden="true" />
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-danger-text"
                                    onClick={() => setPendingDeleteId(q.id)}
                                    title="Withdraw this question from the bank"
                                  >
                                    <Trash2 className="ic" aria-hidden="true" />
                                    Delete
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>

                        {isEditing && (
                          <tr className="gb-bank-edit-row">
                            <td colSpan={4}>
                              <div className="gb-bank-edit">
                                <div className="toolbar-field">
                                  <label className="toolbar-label" htmlFor={`eq-text-${q.id}`}>
                                    Question text
                                  </label>
                                  <textarea
                                    id={`eq-text-${q.id}`}
                                    className="form-control"
                                    rows={3}
                                    maxLength={4000}
                                    value={draft.questionText}
                                    onChange={(event) =>
                                      setDraft((prev) => ({
                                        ...prev,
                                        questionText: event.target.value,
                                      }))
                                    }
                                  />
                                  <span className="gb-bank-hint">
                                    Image: <code>![diagram](/question-assets/folder/file.png)</code> —
                                    file pehle repo ke <code>public/question-assets/</code> me add/deploy karein.
                                  </span>
                                </div>

                                <div className="gb-bank-two">
                                  <label className="toolbar-field" htmlFor={`eq-chapter-${q.id}`}>
                                    <span className="toolbar-label">Chapter</span>
                                    <input
                                      id={`eq-chapter-${q.id}`}
                                      className="form-control"
                                      maxLength={120}
                                      value={draft.chapter}
                                      onChange={(event) =>
                                        setDraft((prev) => ({ ...prev, chapter: event.target.value }))
                                      }
                                    />
                                  </label>
                                  <label className="toolbar-field" htmlFor={`eq-difficulty-${q.id}`}>
                                    <span className="toolbar-label">Difficulty</span>
                                    <select
                                      id={`eq-difficulty-${q.id}`}
                                      className="form-select"
                                      value={draft.difficulty}
                                      onChange={(event) =>
                                        setDraft((prev) => ({
                                          ...prev,
                                          difficulty: event.target.value as Question['difficulty'],
                                        }))
                                      }
                                    >
                                      <option value="Easy">Easy</option>
                                      <option value="Medium">Medium</option>
                                      <option value="Hard">Hard</option>
                                    </select>
                                  </label>
                                </div>

                                <fieldset className="gb-bank-options">
                                  <legend className="toolbar-label">Options (tick the correct one)</legend>
                                  {draft.options.map((option, index) => (
                                    <div className="gb-bank-opt" key={index}>
                                      <input
                                        type="radio"
                                        className="form-check-input"
                                        name={`correct-option-${q.id}`}
                                        id={`eq-correct-${q.id}-${index}`}
                                        checked={draft.correctOptionIndex === index}
                                        onChange={() =>
                                          setDraft((prev) => ({ ...prev, correctOptionIndex: index }))
                                        }
                                        aria-label={`Mark option ${String.fromCharCode(65 + index)} as correct`}
                                      />
                                      <span className="gb-bank-letter" aria-hidden="true">
                                        {String.fromCharCode(65 + index)}
                                      </span>
                                      <input
                                        className="form-control"
                                        maxLength={500}
                                        value={option}
                                        aria-label={`Option ${String.fromCharCode(65 + index)} text`}
                                        onChange={(event) =>
                                          setDraft((prev) => ({
                                            ...prev,
                                            options: prev.options.map((item, itemIndex) =>
                                              itemIndex === index ? event.target.value : item,
                                            ),
                                          }))
                                        }
                                      />
                                    </div>
                                  ))}
                                </fieldset>

                                <label className="toolbar-field" htmlFor={`eq-explanation-${q.id}`}>
                                  <span className="toolbar-label">Explanation</span>
                                  <textarea
                                    id={`eq-explanation-${q.id}`}
                                    className="form-control"
                                    rows={2}
                                    maxLength={4000}
                                    value={draft.explanation}
                                    onChange={(event) =>
                                      setDraft((prev) => ({
                                        ...prev,
                                        explanation: event.target.value,
                                      }))
                                    }
                                  />
                                </label>

                                <div className="gb-bank-preview">
                                  <p className="card-eyebrow">Student preview</p>
                                  <div className="gb-bank-preview-q">
                                    <RichText text={draft.questionText} />
                                  </div>
                                  <div className="gb-bank-preview-opts">
                                    {draft.options.map((option, index) =>
                                      option.trim() ? (
                                        <p
                                          key={index}
                                          className={
                                            draft.correctOptionIndex === index ? 'is-correct' : undefined
                                          }
                                        >
                                          <strong>{String.fromCharCode(65 + index)}.</strong>{' '}
                                          <RichText text={option} />
                                        </p>
                                      ) : null,
                                    )}
                                  </div>
                                  {draft.explanation.trim() && (
                                    <p className="gb-bank-preview-expl">
                                      <RichText text={draft.explanation} />
                                    </p>
                                  )}
                                </div>

                                <div className="gb-bank-edit-foot">
                                  <button type="button" className="btn btn-accent" onClick={saveEdit}>
                                    <Save className="ic" aria-hidden="true" />
                                    Save changes
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-quiet"
                                    onClick={() => setEditingId(null)}
                                  >
                                    <X className="ic" aria-hidden="true" />
                                    Close editor
                                  </button>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
};

export default TeacherQuestionBank;
