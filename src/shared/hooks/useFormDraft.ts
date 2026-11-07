import { useCallback, useEffect, useRef, useState } from 'react';
import { FORM_DRAFT_KEY_PREFIX } from '../../constants/storageKeys';
import type { FormDraftOptions } from '../../types/resilience';

const SENSITIVE_CREDENTIAL_FIELDS = new Set([
  'password',
  'confirmPassword',
  'currentPassword',
  'newPassword',
  'otp',
  'token',
  'apiKey',
  'secret',
]);

/**
 * useFormDraft — Auto-saves form input to localStorage.
 *
 * Scrubs credential fields before saving (SECURITY).
 * Clears draft on successful submit or logout.
 *
 * Known limitation: Won't sync across tabs. If we need that later,
 * switch to BroadcastChannel API instead of storage event polling.
 */
export function useFormDraft<T extends Record<string, unknown>>(
  formId: string,
  initialValues: T,
  options?: FormDraftOptions,
) {
  if (!formId.trim()) {
    throw new Error('useFormDraft: formId is required — check caller');
  }

  // Using localStorage over IndexedDB here — drafts are <4KB and we need
  // synchronous hydration on mount so controlled inputs don't flash empty.
  // TODO: Wire BroadcastChannel sync if teachers start opening two tabs of the
  // same composer simultaneously.
  const storageKey = `${FORM_DRAFT_KEY_PREFIX}${formId}`;
  const scrubbedFieldNames = useRef(
    new Set([...SENSITIVE_CREDENTIAL_FIELDS, ...(options?.excludeFields ?? [])]),
  );

  const [hydratedSnapshot] = useState<{ initial: T; restored: boolean }>(() => {
    if (typeof window === 'undefined') return { initial: initialValues, restored: false };
    try {
      const persistedDraftJson = window.localStorage.getItem(storageKey);
      if (!persistedDraftJson) return { initial: initialValues, restored: false };
      const parsedDraft = JSON.parse(persistedDraftJson) as Partial<T>;
      if (!parsedDraft || typeof parsedDraft !== 'object') {
        return { initial: initialValues, restored: false };
      }

      const hydratedFields = { ...initialValues };
      let didRestoreAnyField = false;
      for (const fieldName of Object.keys(initialValues) as Array<keyof T>) {
        if (scrubbedFieldNames.current.has(String(fieldName))) continue;
        if (fieldName in parsedDraft && parsedDraft[fieldName] !== undefined) {
          hydratedFields[fieldName] = parsedDraft[fieldName] as T[keyof T];
          if (parsedDraft[fieldName] !== initialValues[fieldName]) didRestoreAnyField = true;
        }
      }
      return { initial: hydratedFields, restored: didRestoreAnyField };
    } catch {
      return { initial: initialValues, restored: false };
    }
  });

  const [values, setValues] = useState<T>(hydratedSnapshot.initial);
  const [hasRestoredDraft, setHasRestoredDraft] = useState<boolean>(hydratedSnapshot.restored);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const scrubbedDraft: Record<string, unknown> = {};
      for (const [fieldName, fieldValue] of Object.entries(values)) {
        if (!scrubbedFieldNames.current.has(fieldName)) {
          scrubbedDraft[fieldName] = fieldValue;
        }
      }
      window.localStorage.setItem(storageKey, JSON.stringify(scrubbedDraft));
    } catch {
      // Safari Private Browsing or full quota shouldn't block typing
    }
  }, [storageKey, values]);

  const updateField = useCallback(<K extends keyof T>(field: K, value: T[K]) => {
    setValues((prevValues) => ({ ...prevValues, [field]: value }));
  }, []);

  const clearDraft = useCallback(() => {
    setValues(initialValues);
    setHasRestoredDraft(false);
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // Ignore storage teardown errors
    }
  }, [initialValues, storageKey]);

  return { values, setValues, updateField, clearDraft, hasRestoredDraft };
}
