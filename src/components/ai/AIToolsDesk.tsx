import React, { useEffect, useRef, useState } from 'react';
import { AudioLines, Image as ImageIcon, Languages, Loader2, Sparkles } from 'lucide-react';
import { freeaiTts, freeaiImage, freeaiTranslate } from '../../services/freeaiService';
import { AIStudyTools } from './AIStudyToolsDesk';
import { isDevPanelEnabled } from '../../lib/devPanel';
import { AI_UNAVAILABLE, displayError } from '../../lib/userFacingError';
import { Button } from '../ui/Button';

// AI Tools — thin client UI over the server's free.ai proxies (/api/freeai/*).
// The API key lives only on the server (.env); these call same-origin endpoints.
//
// AI Study Tools is the main thing on this page: it sits at the top and is what
// a student sees first. The single-shot utilities (TTS, image, translate) stay
// below it as smaller cards.

const card = 'card-desk';
const input = 'form-control';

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
      <div className="page-head">
        <div className="page-head-text">
          <span className="eyebrow">AI Tools</span>
          <h1>Study tools that do the boring part</h1>
          <p className="lede">
            {isDevPanelEnabled()
              ? 'Study tools, Text-to-Speech, Image generation aur Translation — free.ai API se (key server par, .env me).'
              : 'Study tools, Text-to-Speech, Image generation aur Translation — sab ek jagah.'}
          </p>
        </div>
      </div>

      {/* Primary surface: the study tools */}
      <div className="gb-legacy">
        <AIStudyTools />
      </div>

      {/* Secondary: the single-shot utilities */}
      <div className="pt-2">
        <p className="card-eyebrow mb-3">More AI tools</p>
      </div>

      {error && (
        <div className="gb-alert-card">
          {/* free.ai ke failure upstream quota/model ki baat karte hain — dev gate
              khula ho to poori detail, warna sirf itna ki AI abhi jawab nahi de
              paya (server ki API key ki charcha visitor ke liye nahi). */}
          <p className="gb-note">{displayError(error, AI_UNAVAILABLE)}</p>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {/* TTS */}
        <div className={card}>
          <h2 className="card-title flex items-center gap-2">
            <AudioLines className="w-4 h-4 text-brand" aria-hidden="true" /> Text-to-Speech
          </h2>
          <label className="form-label mt-3" htmlFor="ai-tts-text">Text to read aloud</label>
          <textarea id="ai-tts-text" className={input} rows={3} value={ttsText} onChange={(e) => setTtsText(e.target.value)} />
          <Button variant="primary" className="mt-3" onClick={runTts} disabled={busyTts || !ttsText.trim()}>
            {busyTts ? <Loader2 className="animate-spin" /> : <AudioLines />} Sunen
          </Button>
          {ttsUrl && <audio ref={ttsAudioRef} controls src={ttsUrl} className="w-full mt-3" />}
        </div>

        {/* Image */}
        <div className={card}>
          <h2 className="card-title flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-brand" aria-hidden="true" /> Image Generator
          </h2>
          <label className="form-label mt-3" htmlFor="ai-img-prompt">Describe the image</label>
          <textarea id="ai-img-prompt" className={input} rows={3} value={imgPrompt} onChange={(e) => setImgPrompt(e.target.value)} />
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
          <h2 className="card-title flex items-center gap-2">
            <Languages className="w-4 h-4 text-brand" aria-hidden="true" /> Translator
          </h2>
          <label className="form-label mt-3" htmlFor="ai-tr-text">Text to translate</label>
          <textarea id="ai-tr-text" className={input} rows={3} value={trText} onChange={(e) => setTrText(e.target.value)} />
          <div className="flex gap-2 mt-3">
            <select
              className={input}
              aria-label="Translate to"
              value={trTarget}
              onChange={(e) => setTrTarget(e.target.value)}
            >
              <option value="hi">Hindi</option>
              <option value="en">English</option>
              <option value="es">Spanish</option>
              <option value="fr">French</option>
            </select>
            <Button variant="primary" onClick={runTr} disabled={busyTr || !trText.trim()}>
              {busyTr ? <Loader2 className="animate-spin" /> : <Languages />} Translate
            </Button>
          </div>
          {trOut && <p className="mt-3 form-control">{trOut}</p>}
        </div>
      </div>
    </div>
  );
};
