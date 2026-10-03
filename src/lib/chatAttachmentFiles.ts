/** File categories available in the chat attachment picker. */
export type ChatAttachmentFileKind = 'image' | 'video' | 'file';

/** Classify only file types the chat picker can actually send. Voice notes use
 *  their separate MediaRecorder flow; arbitrary documents are not supported. */
export function chatAttachmentFileKind(file: Pick<File, 'type'>): ChatAttachmentFileKind | null {
  const type = String(file.type || '').toLowerCase();
  if (type.startsWith('image/')) return 'image';
  if (type.startsWith('video/')) return 'video';
  if (type === 'application/pdf') return 'file';
  return null;
}
