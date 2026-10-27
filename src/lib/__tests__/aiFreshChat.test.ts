import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

/**
 * "Start Chat" / "solve this with AI" must start a NEW conversation (2026-10-26).
 *
 * The report: every entry point into the assistant — the hub's Start Chat, the
 * "AI help" buttons on a doubt, the booster/formula-sheet launchers — reopened
 * the PREVIOUS thread, so the new question landed on top of an old conversation
 * and the panel looked like it had simply been left open.
 *
 * Three separate causes, and the fix for each is easy to undo by accident:
 *
 *   1. `runAIAssistant()` appended to whatever was open. It now archives the old
 *      thread FIRST (`startNewAiChat`) and only then captures the generation, so
 *      a quick prompt is answered in the fresh thread it is displayed in.
 *   2. `App.tsx` keeps the panel mounted only on non-chat views, but the "open"
 *      flag survived the unmount, so `setIsAIAssistantOpen(true)` believed the
 *      panel was already open and skipped `startNewAiChat()`. The shell now
 *      closes the panel when its host view hides it.
 *   3. The hub's Start Chat only switched to the chat view; with turns already
 *      present it showed them. It now archives and re-asks in a new thread.
 *
 * These are source contracts (the components need the whole provider tree to
 * mount), matching the other guard-style tests in this folder.
 */

const ROOT = path.resolve(__dirname, '../../..');
const read = (rel: string) => readFileSync(path.join(ROOT, rel), 'utf8');

const MOBILE = read('src/components/ai/ConnectAIAssistant.tsx');
const DESK = read('src/components/ai/ConnectAIAssistantDesk.tsx');
const CONTEXT = read('src/context/AppContext.tsx');
const APP = read('src/App.tsx');

describe('AI chat freshness', () => {
  it.each([
    ['mobile', MOBILE],
    ['desk', DESK],
  ])('%s Start Chat archives the old thread instead of reopening it', (_name, source) => {
    // The handler must reach for the archiving path (`startNewTopic`) and then
    // ask the opener through the context launcher, which owns the reset.
    expect(source).toMatch(/startNewTopic\(\);\s*\n\s*triggerAIQuickPrompt\(opener\);/);
    // And it must stay on the chat view after `startNewTopic()` drops back to
    // the hub, or Start Chat would blank the panel instead of opening the new
    // thread.
    expect(source).toMatch(/triggerAIQuickPrompt\(opener\);[\s\S]{0,400}setIsFullChatView\(true\);/);
  });

  it.each([
    ['mobile', MOBILE],
    ['desk', DESK],
  ])('%s imports the shared key-source badge for both chat headers', (_name, source) => {
    expect(source).toContain("from '../../lib/aiKeySource'");
    // One chip in the hub hero, one in the full-chat header.
    expect(source.match(/data-ai-key-source=\{keyBadge\.source\}/g) || []).toHaveLength(1);
    expect(source).toContain('{keyBadgeChip}');
    expect(source.match(/\{keyBadgeChip\}/g)?.length).toBeGreaterThanOrEqual(2);
  });

  it('archives before capturing the generation, never after', () => {
    const run = CONTEXT.slice(CONTEXT.indexOf('const runAIAssistant = async'));
    const body = run.slice(0, run.indexOf('const requestGeneration'));
    expect(body).toMatch(/startNewAiChat\(\)/);
    // The reset has to precede the snapshot: `startNewAiChat()` bumps the
    // generation, and capturing first made the new answer land in the archived
    // thread (it vanished from the fresh one).
    const resetAt = run.indexOf('startNewAiChat()');
    const captureAt = run.indexOf('const requestGeneration');
    expect(resetAt).toBeGreaterThan(-1);
    expect(resetAt).toBeLessThan(captureAt);
  });

  it('opens a quick prompt as a fresh thread unless a caller opts out', () => {
    expect(CONTEXT).toMatch(/runAIAssistant\(promptText, \{ fresh: options\.fresh !== false \}\)/);
    // Booster + formula sheet are one-shot "solve this" launches too.
    expect(CONTEXT.match(/runAIAssistant\(prompt, \{ fresh: true \}\)/g) || []).toHaveLength(2);
  });

  it('never fires a quick prompt into a view that cannot mount the panel', () => {
    // The answer would land in a thread nobody can see and then be archived by
    // the next real open — a silent no-op.
    expect(CONTEXT).toMatch(
      /openAssistantForQuickPrompt[\s\S]{0,400}NO_ASSISTANT_VIEWS\.has\(currentView\)[\s\S]{0,200}setCurrentView\(ROLE_HOME\[currentUser\.role\]\)/,
    );
    // All three launchers go through it, so the guard cannot be bypassed.
    expect(CONTEXT.match(/openAssistantForQuickPrompt\(\)/g) || []).toHaveLength(3);
  });

  it.each([
    ['mobile', MOBILE],
    ['desk', DESK],
  ])('%s never treats the greeting as a conversation', (_name, source) => {
    // `visibleMessages` always carries the greeting, so the hub used to announce
    // "Continue this chat" on a brand-new empty thread and Start Chat could
    // never take its empty-thread branch.
    expect(source).toContain('const conversationTurns = visibleMessages.slice(1);');
    expect(source).toMatch(/\{conversationTurns\.length > 0 && \(\s*<div className="space-y-2">/);
    expect(source).toMatch(/conversationTurns\.slice\(-3\)/);
    expect(source).toMatch(/if \(conversationTurns\.length === 0\) \{/);
  });

  it('says so when a new chat actually starts', () => {
    // An invisible reset is indistinguishable from "nothing happened".
    expect(MOBILE).toMatch(/New chat started — the old conversation is saved in History/);
    expect(DESK).toMatch(/New chat started — the old conversation is saved in History/);
  });

  it('closes the panel when its host view stops mounting it', () => {
    // Without this, the open flag survives an unmount on the chat views and the
    // next launcher believes the panel is already open.
    expect(APP).toMatch(/NO_ASSISTANT_VIEWS\.has\(currentView\)[\s\S]{0,400}setIsAIAssistantOpen\(false\)/);
  });
});
