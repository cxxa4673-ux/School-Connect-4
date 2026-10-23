import React, { useEffect, useRef, useState } from 'react';
import { AudioLines, Image as ImageIcon, Languages, Loader2, Sparkles } from 'lucide-react';
import { freeaiTts, freeaiImage, freeaiTranslate } from '../../services/freeaiService';
import { AIStudyTools } from './AIStudyTools';
import { isDevPanelEnabled } from '../../lib/devPanel';
import { AI_UNAVAILABLE, displayError } from '../../lib/userFacingError';
import { Button } from '../ui/Button';

// AI Tools — thin client UI over the server's free.ai proxies (/api/freeai/*).
// The API key lives only on the server (.env); these call same-origin endpoints.
//
// AI Study Tools is the main thing on this page: it sits at the top and is what
// a student sees first. The single-shot utilities (TTS, image, translate) stay
// below it as smaller cards.

const card = 'bg-slate-800/70 border border-slate-700/60 rounded-2xl p-5 backdrop-blur';
const input =
  'w-full bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2.5 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent';

export const AITools: React.FC = () => {
  const [ttsText, setTtsText] = useState('Namaste! Main aapka AI study assistant hoon.');
  const [ttsUrl, setTtsUrl] = useState<string | null>(null);
  const ttsAudioRef = useRef<HTMLAudioElement | null>(null);
  // "Listen" should start playback, not just mount a silent player. If the
  // browser blocks autoplay, the controls are right there — say so quietly.
  useEffect(() => {
    if (!ttsUrl) return;
    const started = ttsAudioRef.current?.play();
    if (started && typeof started.catch === 'function') {
      started.catch(() => setError('Audio tayyar hai — play dabayein (browser ne auto-play rok diya).'));
    }
  }, [ttsUrl]);
  const [busyTts, setBusyTts] = useState(false);

  const [imgPrompt, setImgPrompt] = useState('A serene study desk at sunrise');
  const [imgUrl, setImgUrl] = useState<string | null>(null);
  const [busyImg, setBusyImg] = useState(false);

  const [trText, setTrText] = useState('Learning is a treasure that follows its owner everywhere.');
  const [trTarget, setTrTarget] = useState('hi');
  const [trOut, setTrOut] = useState<string | null>(null);
  const [busyTr, setBusyTr] = useState(false);

  const [error, setError] = useState<string | null>(null);

  const runTts = async () => {
    setError(null); setBusyTts(true);
    try {
      const blob = await freeaiTts(ttsText);
      setTtsUrl((old) => { if (old) URL.revokeObjectURL(old); return URL.createObjectURL(blob); });
    } catch (e) { setError(String((e as Error)?.message || e || 'unknown error')); }
    finally { setBusyTts(false); }
  };

  const runImg = async () => {
    setError(null); setBusyImg(true); setImgUrl(null);
    try {
      const data = await freeaiImage(imgPrompt);
      const url = data.url || data.images?.[0] || data.image || null;
      setImgUrl(typeof url === 'string' ? url : null);
      if (!url) setError('Provider se image URL nahi mila.');
    } catch (e) { setError(String((e as Error)?.message || e || 'unknown error')); }
    finally { setBusyImg(false); }
  };

  const runTr = async () => {
    setError(null); setBusyTr(true);
    try {
      const data = await freeaiTranslate(trText, trTarget);
      setTrOut(data.translated || data.translation || data.text || JSON.stringify(data));
    } catch (e) { setError(String((e as Error)?.message || e || 'unknown error')); }
    finally { setBusyTr(false); }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      <div>
        <h1 className="text-2xl font-extrabold text-white flex items-center gap-2">
          <Sparkles className="text-purple-400" /> AI Tools
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          {isDevPanelEnabled()
            ? 'Study tools, Text-to-Speech, Image generation aur Translation — free.ai API se (key server par, .env me).'
            : 'Study tools, Text-to-Speech, Image generation aur Translation — sab ek jagah.'}
        </p>
      </div>

      {/* Primary surface: the study tools */}
      <AIStudyTools />

      {/* Secondary: the single-shot utilities */}
      <div className="pt-2">
        <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500 mb-3">More AI tools</h2>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 text-rose-300 text-sm px-4 py-3">
          {/* free.ai ke failure upstream quota/model ki baat karte hain — dev gate
              khula ho to poori detail, warna sirf itna ki AI abhi jawab nahi de
              paya (server ki API key ki charcha visitor ke liye nahi). */}
          {displayError(error, AI_UNAVAILABLE)}
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {/* TTS */}
        <div className={card}>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <AudioLines className="text-cyan-400" /> Text-to-Speech
          </h2>
          <textarea className={`${input} mt-3`} rows={3} aria-label="Text to read aloud" value={ttsText} onChange={(e) => setTtsText(e.target.value)} />
          <Button variant="primary" className="mt-3" onClick={runTts} disabled={busyTts || !ttsText.trim()}>
            {busyTts ? <Loader2 className="animate-spin" /> : <AudioLines />} Sunen
          </Button>
          {ttsUrl && <audio ref={ttsAudioRef} controls src={ttsUrl} className="w-full mt-3" />}
        </div>

        {/* Image */}
        <div className={card}>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <ImageIcon className="text-emerald-400" /> Image Generator
          </h2>
          <textarea className={`${input} mt-3`} rows={3} aria-label="Describe the image" value={imgPrompt} onChange={(e) => setImgPrompt(e.target.value)} />
          <Button variant="primary" className="mt-3" onClick={runImg} disabled={busyImg || !imgPrompt.trim()}>
            {busyImg ? <Loader2 className="animate-spin" /> : <ImageIcon />} Generate
          </Button>
          {imgUrl && (
            <img
              src={imgUrl}
              alt={imgPrompt ? `Generated study illustration: ${imgPrompt}` : 'Generated study illustration'}
              width={512}
              height={512}
              loading="lazy"
              className="rounded-xl mt-3 w-full object-cover"
            />
          )}
        </div>

        {/* Translate */}
        <div className={card}>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Languages className="text-amber-400" /> Translator
          </h2>
          <textarea className={`${input} mt-3`} rows={3} aria-label="Text to translate" value={trText} onChange={(e) => setTrText(e.target.value)} />
          <div className="flex gap-2 mt-3">
            <select className={input} aria-label="Translate to" value={trTarget} onChange={(e) => setTrTarget(e.target.value)}>
              <option value="hi">Hindi</option>
              <option value="en">English</option>
              <option value="es">Spanish</option>
              <option value="fr">French</option>
            </select>
            <Button variant="primary" onClick={runTr} disabled={busyTr || !trText.trim()}>
              {busyTr ? <Loader2 className="animate-spin" /> : <Languages />} Translate
            </Button>
          </div>
          {trOut && <p className="mt-3 text-sm text-slate-200 bg-slate-900/60 border border-slate-700 rounded-lg px-3 py-2">{trOut}</p>}
        </div>
      </div>
    </div>
  );
};
