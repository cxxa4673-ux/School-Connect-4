/**
 * Question-bank installer API client.
 *
 * The app ships curated content (JEE Main and WBJEE PYQ papers with solutions,
 * plus the NEET-UG / AIPMT PYQ bank) inside the server bundle. Staff install a bank from the
 * dashboard; the server writes it with the service role (the browser cannot
 * bulk-write `questions`, and the answer key never originates client-side).
 *
 * In local/demo mode there is no database: the server hands the papers back
 * (`mode: 'local'`) and AppContext.importQuestionBank stores them on-device.
 */
import type { Question, Test } from '../types';
import { authorizedFetch, authFailureMessage, explainAuthFailure } from './serverAuth';
import { getStorageMode } from '../lib/config';

/**
 * Fired on `window` after a bank lands (install/reinstall). The 📚 Question
 * Bank panel and the installer panel sit on the SAME screen: the exam filter
 * offers a shipped-but-not-installed exam with a 0 count, and installing that
 * bank must move that number without the admin having to guess that the panel
 * needs a manual Refresh.
 */
export const QUESTION_BANK_CHANGED_EVENT = 'school-connect:question-bank-changed';

export interface QuestionBankSummary {
  id: string;
  title: string;
  exam: string;
  description: string;
  licence: string;
  questionCount: number;
  tests: { id: string; title: string; questionCount: number }[];
  /** Large banks (ExamGOAL JEE Main PYQs) that cannot be stored on-device. */
  supabaseOnly?: boolean;
  /**
   * Repository-backed bank: content ships with the app and activation is a
   * server-side flag — nothing is copied into the database. `installed`
   * reports activation ({tests, questions}) or {tests: 0, questions: 0}.
   */
  repositoryBacked?: boolean;
  /** null when the server cannot look (no privileged backend access). */
  installed: { tests: number; questions: number } | null;
}

export interface QuestionBankList {
  ok: boolean;
  code?: string;
  message?: string;
  serverCanInstall: boolean;
  banks: QuestionBankSummary[];
}

export interface QuestionBankInstallResult {
  ok: boolean;
  code?: string;
  message: string;
  mode?: 'supabase' | 'local' | 'repository';
  installed?: { tests: number; questions: number };
  catalogReady?: boolean;
  /** Present only for `mode: 'local'` — the papers to store on this device. */
  tests?: Test[];
  questions?: Question[];
}

type ErrorBody = { ok?: boolean; message?: string; code?: string; error?: string };

function failure(res: Response, data: ErrorBody): { code?: string; message: string } {
  return {
    code: data.code || (res.status === 401 ? 'SESSION_EXPIRED' : res.status === 403 ? 'FORBIDDEN' : undefined),
    message:
      res.status === 401 || res.status === 403
        ? explainAuthFailure(res.status, data)
        : data.message || data.error || `Server answered with status ${res.status}. Please retry.`,
  };
}

export async function listQuestionBanks(): Promise<QuestionBankList> {
  let res: Response;
  try {
    res = await authorizedFetch('/api/question-banks', { method: 'GET' });
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', message: 'Could not reach the server. Check your connection and retry.', serverCanInstall: false, banks: [] };
  }
  let data: Partial<QuestionBankList> & ErrorBody = {};
  try {
    data = (await res.json()) as typeof data;
  } catch {
    const authMessage = authFailureMessage(res);
    return { ok: false, code: 'BAD_RESPONSE', message: authMessage || `Server answered with status ${res.status}. Please retry.`, serverCanInstall: false, banks: [] };
  }
  if (!res.ok || data.ok !== true) {
    return { ok: false, ...failure(res, data), serverCanInstall: false, banks: [] };
  }
  return {
    ok: true,
    serverCanInstall: Boolean(data.serverCanInstall),
    banks: Array.isArray(data.banks) ? data.banks : [],
  };
}

/**
 * Install one bank. Sends the client's storage mode so a local/demo browser
 * receives the papers instead of the server writing a database it does not use.
 */
export async function installQuestionBank(bankId: string): Promise<QuestionBankInstallResult> {
  const mode = getStorageMode() === 'supabase' ? 'supabase' : 'local';
  let res: Response;
  try {
    res = await authorizedFetch(`/api/question-banks/${encodeURIComponent(bankId)}/install`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode }),
    });
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', message: 'Could not reach the server. Check your connection and retry.' };
  }
  let data: Partial<QuestionBankInstallResult> & ErrorBody = {};
  try {
    data = (await res.json()) as typeof data;
  } catch {
    const authMessage = authFailureMessage(res);
    return { ok: false, code: 'BAD_RESPONSE', message: authMessage || `Server answered with status ${res.status}. Please retry.` };
  }
  if (!res.ok || data.ok !== true) return { ok: false, ...failure(res, data) };
  return {
    ok: true,
    code: data.code,
    mode: data.mode,
    message: data.message || 'Installed.',
    installed: data.installed,
    catalogReady: data.catalogReady,
    tests: Array.isArray(data.tests) ? (data.tests as Test[]) : undefined,
    questions: Array.isArray(data.questions) ? (data.questions as Question[]) : undefined,
  };
}

/**
 * Deactivate a repository-backed bank. The papers stop being served
 * immediately; the activation row stays server-side for the audit trail.
 * Not applicable to Supabase-installed banks (those are removed through the
 * admin purge flow).
 */
export async function deactivateQuestionBank(bankId: string): Promise<QuestionBankInstallResult> {
  let res: Response;
  try {
    res = await authorizedFetch(`/api/question-banks/${encodeURIComponent(bankId)}/deactivate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
  } catch {
    return { ok: false, code: 'NETWORK_ERROR', message: 'Could not reach the server. Check your connection and retry.' };
  }
  let data: Partial<QuestionBankInstallResult> & ErrorBody = {};
  try {
    data = (await res.json()) as typeof data;
  } catch {
    const authMessage = authFailureMessage(res);
    return { ok: false, code: 'BAD_RESPONSE', message: authMessage || `Server answered with status ${res.status}. Please retry.` };
  }
  if (!res.ok || data.ok !== true) return { ok: false, ...failure(res, data) };
  return {
    ok: true,
    code: data.code,
    mode: data.mode,
    message: data.message || 'Deactivated.',
    installed: data.installed,
  };
}
