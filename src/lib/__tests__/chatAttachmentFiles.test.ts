import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { chatAttachmentFileKind } from '../chatAttachmentFiles';

describe('chatAttachmentFileKind', () => {
  it('classifies supported photo, video and PDF attachments', () => {
    expect(chatAttachmentFileKind({ type: 'image/jpeg' })).toBe('image');
    expect(chatAttachmentFileKind({ type: 'video/mp4' })).toBe('video');
    expect(chatAttachmentFileKind({ type: 'application/pdf' })).toBe('file');
  });

  it('does not treat voice notes or unsupported documents as picker files', () => {
    expect(chatAttachmentFileKind({ type: 'audio/webm' })).toBeNull();
    expect(chatAttachmentFileKind({ type: 'application/msword' })).toBeNull();
    expect(chatAttachmentFileKind({ type: '' })).toBeNull();
  });
});

describe('chat attachment UI matches server-supported types', () => {
  const component = readFileSync('src/components/chat/DoubtChatSystem.tsx', 'utf8');

  it('limits the document picker to PDF instead of advertising rejected formats', () => {
    expect(component).toContain("renderFilePicker('.pdf,application/pdf', 'a PDF document')");
    expect(component).not.toContain("renderFilePicker('.pdf,.doc,.docx,.txt,.ppt,.pptx'");
  });

  it('rejects a selected file that does not match the active attachment tab', () => {
    expect(component).toContain('chatAttachmentFileKind(selectedFile)');
    expect(component).toContain('fileKind !== selectedAttachType');
    expect(component).toContain('if (selectedAttachType !== item.type) {');
  });

  it('does not send a voice-note bubble when upload or recording failed', () => {
    expect(component).toContain("if (!blob.size)");
    expect(component).toContain('if (!up.ok || !up.url)');
    expect(component).toContain("setMicError(displayError(up.error, 'Voice note could not be uploaded. Please record again.'))");
  });
});
