import React from 'react';
import { normalizeQuestionImageUrl } from '../../lib/imageUrl';

/**
 * Renders a question's diagram/graph, if it has one. The URL is normalized
 * client-side too (the server already stores the normalized form, but a row
 * written before this existed — or pasted straight into a CSV — may still
 * carry the raw Google Drive "Share" link).
 *
 * Fails visibly instead of silently: a broken/expired link shows a small
 * notice rather than a blank gap, because a diagram question is unanswerable
 * without it and the gap alone gives no clue why.
 */
export const QuestionImage: React.FC<{ src?: string; alt?: string; className?: string }> = ({
  src,
  alt = 'Question diagram',
  className = '',
}) => {
  const [failed, setFailed] = React.useState(false);
  const url = normalizeQuestionImageUrl(src);
  if (!url) return null;

  if (failed) {
    return (
      <div className={`rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 ${className}`}>
        Diagram load nahi hua — link check karein (Drive file "Anyone with the link" par set hona chahiye).
      </div>
    );
  }

  return (
    <img
      src={url}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={`max-w-full max-h-80 rounded-lg border border-slate-800 bg-white/5 object-contain ${className}`}
    />
  );
};
