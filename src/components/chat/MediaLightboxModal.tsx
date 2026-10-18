import React, { useEffect, useState } from 'react';
import { X, ZoomIn, ZoomOut } from 'lucide-react';
import { Button } from '../ui/Button';
import { ChatAttachment } from '../../types';
import { PLACEHOLDER_IMAGE } from '../../lib/remoteImageFallback';

interface MediaLightboxModalProps {
  attachment: ChatAttachment;
  onClose: () => void;
}

export const MediaLightboxModal: React.FC<MediaLightboxModalProps> = ({ attachment, onClose }) => {
  const [zoomLevel, setZoomLevel] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);

  // Escape closes the lightbox; click on the dark backdrop closes it too.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={attachment.title || 'Media preview'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 bg-[var(--ink)] backdrop-blur-md z-50 flex flex-col items-center justify-center p-4"
    >
      {/* Top Controls Bar */}
      <div className="w-full max-w-4xl flex items-center justify-between py-3 px-4 bg-[var(--surface)] border border-[var(--line)] rounded-2xl mb-3 text-[var(--ink)]">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[var(--brand-fill)] text-[var(--on-brand)] border border-[var(--brand)]">
            {attachment.type === 'video' ? '🎥 Video Player' : '📷 Image Viewer'}
          </span>
          <span className="text-sm font-semibold truncate max-w-md">{attachment.title}</span>
        </div>

        <div className="flex items-center gap-2">
          {attachment.type === 'image' && (
            <>
              {/* these two carried a `title` and nothing else. A title
                  is only a last-resort accessible name, so each now has a real
                  `aria-label` as well as the shared ghost geometry. */}
              <Button
                variant="ghost"
                onClick={() => setZoomLevel((z) => Math.max(0.6, z - 0.2))}
                aria-label="Zoom out"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" aria-hidden="true" />
              </Button>
              <Button
                variant="ghost"
                onClick={() => setZoomLevel((z) => Math.min(2.5, z + 0.2))}
                aria-label="Zoom in"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" aria-hidden="true" />
              </Button>
            </>
          )}

          <Button variant="ghost" onClick={onClose} aria-label="Close" title="Close">
            <X className="w-5 h-5 text-[var(--danger)]" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Main Preview Container */}
      <div className="w-full max-w-4xl flex-1 bg-[var(--bg)] border border-[var(--line)] rounded-2xl flex items-center justify-center p-4 overflow-hidden relative">
        {attachment.type === 'image' && (
          <img
            src={attachment.previewUrl || attachment.mediaUrl}
            alt={attachment.title}
            style={{ transform: `scale(${zoomLevel})` }}
            className="max-h-[70vh] max-w-full object-contain rounded-xl transition-transform duration-200"
            referrerPolicy="no-referrer"
          />
        )}

        {attachment.type === 'video' && (
          attachment.mediaUrl ? (
            // Real playable element: the old markup drew a static <img> with a
            // play icon glued on top that only toggled local state — nothing
            // ever actually played. The native <video> element with controls
            // gives real playback, seeking, volume and fullscreen for free.
            <video
              key={attachment.id}
              src={attachment.mediaUrl}
              poster={attachment.previewUrl || PLACEHOLDER_IMAGE}
              controls
              autoPlay={isPlaying}
              className="w-full max-w-2xl max-h-[70vh] rounded-xl bg-[var(--ink)] shadow-2xl"
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
            >
              Your browser does not support embedded video playback.
            </video>
          ) : (
            // No real media URL was attached to this message — be honest about
            // it instead of faking a player that can never actually play.
            <div className="relative w-full max-w-2xl aspect-video rounded-xl overflow-hidden bg-[var(--ink)] shadow-2xl flex flex-col items-center justify-center text-center p-6">
              <img
                src={attachment.previewUrl || PLACEHOLDER_IMAGE}
                alt={attachment.title}
                className="absolute inset-0 w-full h-full object-cover opacity-40"
                referrerPolicy="no-referrer"
              />
              <div className="relative text-[var(--surface)] text-sm font-medium">
                Video source unavailable — this attachment has no playable media URL.
              </div>
            </div>
          )
        )}
      </div>

      {/* Caption footer */}
      {attachment.content && (
        <div className="w-full max-w-4xl mt-2 p-3 bg-[var(--surface)] border border-[var(--line)] rounded-xl text-xs text-[var(--ink-2)] text-center">
          {attachment.content}
        </div>
      )}
    </div>
  );
};
