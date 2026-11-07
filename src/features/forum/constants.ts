import type { ForumThread } from '../../types';
import {
  MAX_FORUM_CHAT_PREVIEW_CHARS,
  MIN_FORUM_TITLE_LENGTH,
} from '../../constants/validation';

export const FORUM_CATEGORIES: ReadonlyArray<ForumThread['category']> = [
  'Doubts',
  'Physics',
  'Chemistry',
  'Mathematics',
  'Biology',
  'Exam Strategy',
  'General',
];

export { MIN_FORUM_TITLE_LENGTH, MAX_FORUM_CHAT_PREVIEW_CHARS };
