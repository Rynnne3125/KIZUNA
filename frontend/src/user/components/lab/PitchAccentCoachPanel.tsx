import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Sparkles, Volume2, AlertTriangle } from 'lucide-react';
import {
  PITCH_MINIMAL_PAIRS,
  type PitchPairItem,
  buildSimulatedLearnerCurve,
  computePitchDtwScore,
  estimateFrameF0,
  normalizeF0Contour,
  resampleCurve
} from '../../services/acousticCoach';
import { authService } from '../../services/authService';
import { fetchWithBackendJwt } from '../../services/backendFetch';
import { soundService } from '../../services/soundService';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export const PitchAccentCoachPanel: React.FC = () => {
  const [pairs, setPairs] = useState<PitchPairItem[]>(PITCH_MINIMAL_PAIRS);
  const [selectedId, setSelectedId] = useState(PITCH_MINIMAL_PAIRS[0].id);
  const [recording, setRecording] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [learnerCurve, setLearnerCurve] = useState<number[] | null>(null);
  const [scoreInfo, setScoreInfo] = useState<{ score: number; meanAbsSemitoneError: number; feedbackVi: string } | null>(null);
  const [curveMode, setCurveMode] = useState<'MIC' | 'DEMO_GOOD' | 'DEMO_TRAP' | null>(null);
  const [playingSample, setPlayingSample] = useState(false);
  const [speaker, setSpeaker] = useState<'female' | 'male'>('female');
  const [playingGuide, setPlayingGuide] = useState(false);
  const [activeMoraIdx, setActiveMoraIdx] = useState<number | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const samplesRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);

  const item = pairs.find(p => p.id === selectedId) || pairs[0] || PITCH_MINIMAL_PAIRS[0];
  const targetResampled = resampleCurve(item.targetCurve, 32);

  useEffect(() => {
    if (!authService.getCurrentUser()) return;
    let active = true;
    fetchWithBackendJwt(`${API_BASE_URL}/api/v1/lab/content?kind=PITCH_ACCENT`)
      .then(res => (res.ok ? res.json() : null))
      .then(env => {
        if (!active || !Array.isArray(env?.data) || env.data.length === 0) return;
        const mapped: PitchPairItem[] = env.data
          .filter((d: any) => d?.word && Array.isArray(d?.morae) && Array.isArray(d?.pattern) && d.morae.length > 0)
          .map((d: any) => ({
            id: String(d.id),
            word: String(d.word),
            reading: String(d.reading || ''),
            meaningVi: String(d.meaningVi || ''),
            contrastWord: String(d.contrastWord || ''),
            contrastMeaningVi: String(d.contrastMeaningVi || ''),
            morae: d.morae.map(String),
            pattern: d.pattern.map((n: any) => (Number(n) > 0 ? 1 : 0)),
            patternLabel: String(d.patternLabel || 'H/L'),
            targetCurve: Array.isArray(d.targetCurve) && d.targetCurve.length >= 2
              ? d.targetCurve.map(Number)
              : d.pattern.map((n: any) => (Number(n) > 0 ? 2.6 : -2.0)),
            vietnameseTrapVi: String(d.vietnameseTrapVi || '')
          }));
        if (mapped.length > 0) {
          setPairs(mapped);
          setSelectedId(prev => (mapped.some(p => p.id === prev) ? prev : mapped[0].id));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setLearnerCurve(null);
    setScoreInfo(null);
    setCurveMode(null);
    setMicError(null);
  }, [selectedId]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const y = (h / 4) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const toY = (st: number) => h / 2 - (st / 5.5) * (h * 0.4);
    const toX = (idx: number, len: number) => 28 + (idx / Math.max(1, len - 1)) * (w - 56);

    // Draw target canonical curve (Teal/Emerald solid)
    ctx.strokeStyle = '#0d9488';
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    targetResampled.forEach((v, i) => {
      const x = toX(i, targetResampled.length);
      const y = toY(v);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Draw learner F0 curve (Rose dashed)
    if (learnerCurve && learnerCurve.length >= 2) {
      ctx.strokeStyle = '#e11d48';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      learnerCurve.forEach((v, i) => {
        const x = toX(i, learnerCurve.length);
        const y = toY(v);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Mora labels along bottom
    ctx.fillStyle = '#64748b';
    ctx.font = '700 13px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    item.morae.forEach((m, i) => {
      const x = toX(i, item.morae.length);
      ctx.fillText(m, x, h - 10);
      ctx.fillStyle = item.pattern[i] === 1 ? '#0d9488' : '#94a3b8';
      ctx.font = '700 10px Inter, sans-serif';
      ctx.fillText(item.pattern[i] === 1 ? 'H' : 'L', x, 16);
      ctx.fillStyle = '#64748b';
      ctx.font = '700 13px "Noto Sans JP", sans-serif';
    });
  }, [item, learnerCurve, targetResampled]);

  const stopRecording = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    if (audioCtxRef.current) {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    setRecording(false);

    const normalized = normalizeF0Contour(samplesRef.current, 32);
    if (normalized.length < 2) {
      setMicError('Chưa thu được đủ tín hiệu giọng nói. Bạn có thể nói gần mic hơn hoặc bấm mẫu minh họa để xem cách máy chấm.');
      return;
    }
    setLearnerCurve(normalized);
    setCurveMode('MIC');
    setScoreInfo(computePitchDtwScore(targetResampled, normalized));
  };

  const startRecording = async () => {
    setMicError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      samplesRef.current = [];
      setRecording(true);

      const poll = () => {
        analyser.getFloatTimeDomainData(buf);
        const f0 = estimateFrameF0(buf, ctx.sampleRate);
        if (f0 !== null) samplesRef.current.push(f0);
        rafRef.current = requestAnimationFrame(poll);
      };
      rafRef.current = requestAnimationFrame(poll);
    } catch {
      setMicError('Không mở được micro. Bạn có thể bấm hai nút xem mẫu bên cạnh để nghe và so sánh lên xuống giọng.');
      setRecording(false);
    }
  };

  const handlePlaySample = async () => {
    setMicError(null);
    setPlayingSample(true);
    // Use Kanji headword when present so TTS pronounces authentic pitch accent for homophones (雨 vs 飴, 箸 vs 橋)
    const kanjiHeadword = item.word.split(/[（(]/)[0].trim() || item.morae.join('');
    try {
      await soundService.speakJapanese(kanjiHeadword, 0.9, speaker);
    } finally {
      setPlayingSample(false);
    }
  };

  const handlePlayPitchGuide = async () => {
    if (playingGuide) return;
    setMicError(null);
    setPlayingGuide(true);
    try {
      const ctx = new AudioContext();
      const stepMs = 260;
      item.pattern.forEach((level, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = level === 1 ? 392 : 262; // G4 = High, C4 = Low
        const start = ctx.currentTime + (idx * stepMs) / 1000;
        const end = start + 0.21;
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.18, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, end);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(end);
        setTimeout(() => setActiveMoraIdx(idx), idx * stepMs);
      });
      await new Promise(resolve => setTimeout(resolve, item.pattern.length * stepMs + 80));
      void ctx.close();
    } catch {
      setMicError('Trình duyệt không phát được âm hướng dẫn.');
    } finally {
      setActiveMoraIdx(null);
      setPlayingGuide(false);
    }
  };

  const runSimulation = (variant: 'GOOD' | 'VN_TRAP') => {
    setMicError(null);
    const sim = buildSimulatedLearnerCurve(item.targetCurve, variant);
    setLearnerCurve(sim);
    setCurveMode(variant === 'GOOD' ? 'DEMO_GOOD' : 'DEMO_TRAP');
    setScoreInfo(computePitchDtwScore(targetResampled, sim));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {pairs.map(pair => (
          <button
            key={pair.id}
            type="button"
            onClick={() => setSelectedId(pair.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
              pair.id === selectedId
                ? 'bg-rose-600 text-white border-rose-600'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            {pair.word}
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div>
            <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white font-jp-serif">
              {item.word} <span className="text-sm font-semibold text-teal-600">({item.patternLabel})</span>
            </div>
            <div className="text-xs text-slate-600 dark:text-slate-400 mt-1">
              Nghĩa: <b>{item.meaningVi}</b> • Cặp dễ nhầm: <b className="font-jp-serif">{item.contrastWord}</b> ({item.contrastMeaningVi})
            </div>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setSpeaker('female')}
                className={`px-2.5 py-1 rounded-lg cursor-pointer transition-colors ${
                  speaker === 'female' ? 'bg-rose-600 text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Giọng nữ
              </button>
              <button
                type="button"
                onClick={() => setSpeaker('male')}
                className={`px-2.5 py-1 rounded-lg cursor-pointer transition-colors ${
                  speaker === 'male' ? 'bg-slate-900 dark:bg-teal-600 text-white' : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Giọng nam
              </button>
            </div>
            <button
              type="button"
              disabled={playingSample}
              onClick={() => void handlePlaySample()}
              className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Volume2 className="w-4 h-4" />
              {playingSample ? 'Đang phát mẫu...' : 'Nghe mẫu'}
            </button>
            <button
              type="button"
              disabled={playingGuide}
              onClick={() => void handlePlayPitchGuide()}
              className="px-3 py-2 rounded-xl bg-white dark:bg-slate-800 border border-teal-300 dark:border-teal-800 text-teal-700 dark:text-teal-300 text-xs font-bold cursor-pointer hover:bg-teal-50 dark:hover:bg-teal-950/40"
            >
              {playingGuide ? 'Đang phát nhịp...' : 'Nghe nhịp cao–thấp'}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {item.morae.map((m, idx) => (
            <span
              key={`${m}_${idx}`}
              className={`px-3 py-1 rounded-xl border text-xs font-black font-jp-serif transition-transform ${
                activeMoraIdx === idx ? 'scale-110 ring-2 ring-rose-500 ' : ''
              }${
                item.pattern[idx] === 1
                  ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-400 text-teal-800 dark:text-teal-300 -translate-y-1'
                  : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 translate-y-0.5'
              }`}
            >
              {m} <span className="text-[10px] font-sans opacity-75">{item.pattern[idx] === 1 ? '↑' : '↓'}</span>
            </span>
          ))}
        </div>

        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
          <span><b>Bẫy thanh điệu người Việt:</b> {item.vietnameseTrapVi}</span>
        </div>

        <div className="rounded-2xl bg-stone-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3">
          <canvas ref={canvasRef} width={720} height={210} className="w-full h-[180px] sm:h-[210px] block" />
          <div className="flex items-center justify-center gap-5 text-[11px] font-bold text-slate-500 mt-2">
            <span className="flex items-center gap-1.5"><span className="w-5 h-1 rounded bg-teal-600 inline-block" /> Giọng mẫu chuẩn Nhật</span>
            <span className="flex items-center gap-1.5"><span className="w-5 h-0.5 border-b-2 border-dashed border-rose-600 inline-block" /> Giọng đọc của bạn</span>
          </div>
          <p className="text-center text-[10px] text-slate-400 mt-1.5">Giọng đọc tiếng Nhật: VOICEVOX (四国めたん・青山龍星)</p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => (recording ? stopRecording() : void startRecording())}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer text-white ${
              recording ? 'bg-rose-600 animate-pulse' : 'bg-slate-800 dark:bg-rose-600 hover:bg-rose-700'
            }`}
          >
            {recording ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            {recording ? 'Dừng & Xem kết quả' : 'Thu âm giọng của bạn'}
          </button>
          <button
            type="button"
            onClick={() => runSimulation('GOOD')}
            className="px-3.5 py-2.5 rounded-xl text-xs font-bold border border-teal-300 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300 flex items-center gap-1.5 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" /> Thử mẫu đọc chuẩn
          </button>
          <button
            type="button"
            onClick={() => runSimulation('VN_TRAP')}
            className="px-3.5 py-2.5 rounded-xl text-xs font-bold border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 cursor-pointer"
          >
            Thử mẫu hay ngọng kiểu Việt
          </button>
        </div>

        {micError && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
            {micError}
          </div>
        )}

        {scoreInfo && (
          <div className={`p-4 rounded-2xl border text-xs space-y-1 ${
            scoreInfo.score >= 80
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
          }`}>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="font-black text-sm">
                Độ giống giọng mẫu: {scoreInfo.score}/100
              </span>
              <span className="text-[11px] font-semibold">
                {scoreInfo.score >= 82 ? 'Độ lên xuống rất chuẩn' : scoreInfo.score >= 60 ? 'Hơi lệch nhẹ ở giữa/cuối' : 'Lệch rõ cao – thấp'} · {curveMode === 'MIC' ? 'Giọng thu trực tiếp' : 'Minh họa tham khảo'}
              </span>
            </div>
            <p>{scoreInfo.feedbackVi}</p>
          </div>
        )}
      </div>
    </div>
  );
};
