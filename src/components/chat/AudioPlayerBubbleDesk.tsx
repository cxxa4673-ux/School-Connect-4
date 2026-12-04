import React, { useState, useEffect, useRef } from 'react';
import { Play, Pause, Volume2 } from 'lucide-react';
import { Button } from '../ui/Button';

interface AudioPlayerBubbleProps {
  duration?: string;
  isMine?: boolean;
  /** Real audio URL (recorded voice note / uploaded audio). When set we use a
   *  native <audio> element so it genuinely plays. When absent we fall back to
   *  the pseudo-waveform (demo/local messages without a real file). */
  src?: string;
}

export const AudioPlayerBubble: React.FC<AudioPlayerBubbleProps> = ({ duration = '0:35', isMine = false, src }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const intervalRef = useRef<any>(null);

  // Parse duration in seconds. Guard every branch against NaN — a malformed
  // "mm:ss" string used to yield NaN and freeze the progress bar forever.
  const totalSeconds = (() => {
    if (duration.includes(':')) {
      const [m, s] = duration.split(':');
      const mins = parseInt(m, 10);
      const secs = parseInt(s, 10);
      const total = (Number.isFinite(mins) ? mins : 0) * 60 + (Number.isFinite(secs) ? secs : 0);
      return total > 0 ? total : 30;
    }
    const n = parseInt(duration, 10);
    return Number.isFinite(n) && n > 0 ? n : 30;
  })();

  useEffect(() => {
    if (isPlaying) {
      intervalRef.current = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 100) {
            setIsPlaying(false);
            return 0;
          }
          return prev + (100 / totalSeconds) * 0.2;
        });
      }, 200);
    } else {
      clearInterval(intervalRef.current);
    }
    return () => clearInterval(intervalRef.current);
  }, [isPlaying, totalSeconds]);

  const togglePlay = () => {
    if (progress >= 100) setProgress(0);
    setIsPlaying(!isPlaying);
  };

  // Pseudo waveform bars
  const waveHeights = [24, 40, 16, 60, 80, 45, 90, 70, 40, 60, 85, 95, 60, 40, 75, 50, 30, 65, 80, 45, 25];

  // Real recorded audio → render a genuine, playable player.
  if (src) {
    return (
      <div
        className={`p-3 rounded-2xl flex items-center gap-3 w-full max-w-xs ${
          isMine
            ? 'bg-[var(--brand-soft)] border border-[var(--line)] text-[var(--ink)]'
            : 'bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink-2)]'
        }`}
      >
        <span className="flex items-center gap-1 text-xs font-mono shrink-0 opacity-80">
          <Volume2 className="w-3 h-3" />
          <span>Voice Note</span>
        </span>
        <audio ref={audioRef} controls src={src} preload="metadata" className="flex-1 min-w-0" />
        <span className="text-xs font-mono shrink-0 opacity-80">{duration}</span>
      </div>
    );
  }

  return (
    <div
      className={`p-3 rounded-2xl flex items-center gap-3 w-full max-w-xs ${
        isMine
          ? 'bg-[var(--brand-soft)] border border-[var(--line)] text-[var(--ink)]'
          : 'bg-[var(--surface-2)] border border-[var(--line)] text-[var(--ink-2)]'
      }`}
    >
      {/* Play/Pause Button */}
      <Button variant="ghost"
        type="button"
        onClick={togglePlay}
        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 shadow-md transition transform active:scale-95 ${
          isMine
            ? 'bg-[var(--brand-fill)] text-[var(--on-brand)] hover:bg-[var(--brand-strong)]'
            : 'bg-[var(--surface)] text-[var(--brand-ink)] border border-[var(--line-2)] hover:bg-[var(--surface-3)]'
        }`} stateful>
        {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
      </Button>

      {/* Waveform & Scrubber */}
      <div className="flex-1 space-y-1">
        <div className="flex items-center gap-0.5 h-6">
          {waveHeights.map((h, idx) => {
            const barProgress = (idx / waveHeights.length) * 100;
            const isPlayed = barProgress <= progress;
            return (
              <div
                key={idx}
                style={{ height: `${h}%` }}
                className={`w-1 rounded-full transition-[height] duration-150 ${
                  isPlayed
                    ? isMine
                      ? 'bg-[var(--brand-fill)]'
                      : 'bg-[var(--brand)]'
                    : isMine
                    ? 'bg-[var(--line-2)]'
                    : 'bg-[var(--line)]'
                }`}
              />
            );
          })}
        </div>

        <div className="flex items-center justify-between text-xs opacity-80 font-mono">
          <span className="flex items-center gap-1">
            <Volume2 className="w-2.5 h-2.5" />
            <span>Voice Note</span>
          </span>
          <span>{isPlaying ? `${Math.floor((progress / 100) * totalSeconds)}s` : duration}</span>
        </div>
      </div>
    </div>
  );
};
