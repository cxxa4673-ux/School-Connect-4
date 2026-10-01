import React, { useEffect, useState } from 'react';
import { X, ZoomIn, ZoomOut, Play, Pause } from 'lucide-react';
import { Button } from '../ui/Button';
import { ChatAttachment } from '../../types';
import { PLACEHOLDER_IMAGE } from '../../lib/remoteImageFallback';

interface MediaLightboxModalProps {
  attachment: ChatAttachment;
  onClose: () => void;
}

export const MediaLightboxModal: React.FC<MediaLightboxModalProps> = ({ attachment, onClose }) => {
  const [zoomLevel, setZoomLevel] = useState(1);
  const [isPlaying, setIsPlaying] = useState(true);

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
      className="fixed inset-0 bg-black/90 backdrop-blur-md z-50 flex flex-col items-center justify-center p-4"
    >
      {/* Top Controls Bar */}
      <div className="w-full max-w-4xl flex items-center justify-between py-3 px-4 bg-slate-900/80 border border-slate-800 rounded-2xl mb-3 text-white">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-indigo-600/30 text-indigo-300 border border-indigo-500/30">
            {attachment.type === 'video' ? '🎥 Video Player' : '📷 Image Viewer'}
          </span>
          <span className="text-sm font-semibold truncate max-w-md">{attachment.title}</span>
        </div>

        <div className="flex items-center gap-2">
          {attachment.type === 'image' && (
            <>
              {/* Audit #3: these two carried a `title` and nothing else. A title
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
            <X className="w-5 h-5 text-rose-300" aria-hidden="true" />
          </Button>
        </div>
      </div>

      {/* Main Preview Container */}
      <div className="w-full max-w-4xl flex-1 bg-slate-950/70 border border-slate-800/80 rounded-2xl flex items-center justify-center p-4 overflow-hidden relative">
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
          <div className="relative w-full max-w-2xl aspect-video rounded-xl overflow-hidden bg-black shadow-2xl flex flex-col items-center justify-center group">
            <img
              src={attachment.previewUrl || PLACEHOLDER_IMAGE}
              alt={attachment.title}
              className="w-full h-full object-cover opacity-80"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/30" />

            {/* Play/Pause Centre Button — a 64px circular media control: its
                geometry IS the control, so it stays a marked glyph cell rather
                than being crushed into the rectangular Button grid. */}
            <Button variant="ghost"
              type="button"
              data-glyph-cell=""
              onClick={() => setIsPlaying(!isPlaying)}
              aria-label={isPlaying ? 'Pause video' : 'Play video'}
              className="absolute grid h-16 w-16 place-items-center rounded-full bg-indigo-600/90 text-white shadow-2xl transition hover:bg-indigo-500 active:scale-95"
            >
              {isPlaying ? (
                <Pause className="w-8 h-8 fill-current" aria-hidden="true" />
              ) : (
                <Play className="w-8 h-8 fill-current ml-1" aria-hidden="true" />
              )}
            </Button>

            {/* Video Controls Bar */}
            <div className="absolute bottom-0 inset-x-0 p-3 bg-slate-950/80 flex items-center justify-between text-xs text-white">
              <div className="flex items-center gap-2">
                <span className="font-mono text-indigo-400 font-bold">{isPlaying ? '00:45' : '00:00'}</span>
                <span className="text-slate-400">/</span>
                <span className="font-mono text-slate-400">{attachment.duration || '02:45'}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded font-bold">
                  HD 1080p
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Caption footer */}
      {attachment.content && (
        <div className="w-full max-w-4xl mt-2 p-3 bg-slate-900/90 border border-slate-800 rounded-xl text-xs text-slate-300 text-center">
          {attachment.content}
        </div>
      )}
    </div>
  );
};
