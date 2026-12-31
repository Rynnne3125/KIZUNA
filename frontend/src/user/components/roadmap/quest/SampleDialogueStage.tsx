import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Languages, Loader2, Play, Square, Volume2 } from 'lucide-react';
import type { SampleDialogueLine } from '../../../services/aiSenseiService';
import { soundService } from '../../../services/soundService';
import { ROLEPLAY_CHARACTERS, type SpeakerGender } from './roleplayCharacters';

interface SampleDialogueStageProps {
  loading: boolean;
  summaryVi: string;
  lines: SampleDialogueLine[];
  vocabHighlights: string[];
  grammarHighlights: string[];
  onProceedToPractice: () => void;
}

export const SampleDialogueStage: React.FC<SampleDialogueStageProps> = ({
  loading,
  summaryVi,
  lines,
  vocabHighlights,
  grammarHighlights,
  onProceedToPractice
}) => {
  const [activeLineIdx, setActiveLineIdx] = useState<number | null>(null);
  const [isPlayingAll, setIsPlayingAll] = useState(false);
  const [rate, setRate] = useState<0.9 | 0.7>(0.9);
  const [showReading, setShowReading] = useState(true);
  const [showMeaning, setShowMeaning] = useState(true);
  const cancelRef = useRef(false);

  const stopPlayback = useCallback(() => {
    cancelRef.current = true;
    setIsPlayingAll(false);
    setActiveLineIdx(null);
    soundService.stop();
  }, []);

  useEffect(() => {
    return () => {
      cancelRef.current = true;
      soundService.stop();
    };
  }, []);

  const handlePlaySingle = async (idx: number, line: SampleDialogueLine) => {
    stopPlayback();
    cancelRef.current = false;
    setActiveLineIdx(idx);
    await soundService.speakJapanese(line.textJp, rate, line.speaker);
    if (!cancelRef.current) setActiveLineIdx(null);
  };

  const handlePlayAll = async () => {
    if (isPlayingAll) {
      stopPlayback();
      return;
    }
    if (lines.length === 0) return;
    cancelRef.current = false;
    setIsPlayingAll(true);
    for (let i = 0; i < lines.length; i++) {
      if (cancelRef.current) break;
      setActiveLineIdx(i);
      await soundService.speakJapanese(lines[i].textJp, rate, lines[i].speaker);
      if (cancelRef.current) break;
      await new Promise(resolve => setTimeout(resolve, 420));
    }
    if (!cancelRef.current) {
      setActiveLineIdx(null);
      setIsPlayingAll(false);
    }
  };

  const activeSpeaker: SpeakerGender | null =
    activeLineIdx !== null && lines[activeLineIdx] ? lines[activeLineIdx].speaker : null;

  return (
    <div className="space-y-5">
      {/* Two Japanese speakers spotlight */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {(['female', 'male'] as SpeakerGender[]).map(gender => {
          const ch = ROLEPLAY_CHARACTERS[gender];
          const speaking = activeSpeaker === gender;
          return (
            <div
              key={gender}
              className={`flex items-center gap-3.5 p-3.5 rounded-2xl border transition-all ${
                speaking
                  ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 shadow-sm'
                  : 'border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/60'
              }`}
            >
              <div className={`relative shrink-0 rounded-full p-0.5 transition-all ${speaking ? 'ring-2 ring-emerald-500 ring-offset-2 ring-offset-white dark:ring-offset-slate-900' : ''}`}>
                <img
                  src={ch.avatar}
                  alt={ch.name}
                  className="w-14 h-14 rounded-full object-cover border border-slate-200 dark:border-slate-600"
                />
              </div>
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">
                  {ch.name}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {ch.subtitle}
                </div>
                <div className={`text-[11px] font-bold mt-0.5 ${speaking ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400 dark:text-slate-500'}`}>
                  {speaking ? 'Đang nói...' : ch.voiceLabel}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Summary & controls */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3">
        <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
          {summaryVi}
        </p>

        {(vocabHighlights.length > 0 || grammarHighlights.length > 0) && (
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="inline-flex items-center gap-1 font-bold text-slate-500 dark:text-slate-400 mr-1">
              <BookOpen className="w-3.5 h-3.5" /> Trọng tâm bài:
            </span>
            {grammarHighlights.slice(0, 3).map(g => (
              <span key={g} className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-semibold">
                {g}
              </span>
            ))}
            {vocabHighlights.slice(0, 4).map(v => (
              <span key={v} className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-semibold">
                {v}
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
          <button
            type="button"
            disabled={loading || lines.length === 0}
            onClick={() => void handlePlayAll()}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50 ${
              isPlayingAll
                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                : 'bg-emerald-600 hover:bg-emerald-700 text-white'
            }`}
          >
            {isPlayingAll ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            <span>{isPlayingAll ? 'Dừng nghe' : 'Nghe toàn bộ hội thoại'}</span>
          </button>

          <button
            type="button"
            onClick={() => setRate(prev => (prev === 0.9 ? 0.7 : 0.9))}
            className="px-3 py-2 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            Tốc độ: {rate === 0.9 ? 'Tự nhiên' : 'Chậm'} ({rate}×)
          </button>

          <button
            type="button"
            onClick={() => setShowReading(v => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
              showReading
                ? 'border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
            }`}
          >
            Cách đọc
          </button>

          <button
            type="button"
            onClick={() => setShowMeaning(v => !v)}
            className={`px-3 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1 cursor-pointer ${
              showMeaning
                ? 'border-sky-300 bg-sky-50 dark:bg-sky-950/30 text-sky-800 dark:text-sky-300'
                : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
            }`}
          >
            <Languages className="w-3.5 h-3.5" /> Nghĩa Việt
          </button>
        </div>
      </div>

      {/* Dialogue lines */}
      {loading ? (
        <div className="py-14 flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400 text-sm">
          <Loader2 className="w-6 h-6 animate-spin text-emerald-600" />
          <span>Đang chuẩn bị đoạn hội thoại mẫu theo bài học...</span>
        </div>
      ) : (
        <div className="space-y-3">
          {lines.map((line, idx) => {
            const isMale = line.speaker === 'male';
            const ch = ROLEPLAY_CHARACTERS[line.speaker];
            const isActive = activeLineIdx === idx;
            return (
              <div
                key={`${idx}-${line.textJp.slice(0, 8)}`}
                className={`flex items-start gap-3 ${isMale ? 'flex-row-reverse' : 'flex-row'}`}
              >
                <img
                  src={ch.avatar}
                  alt={ch.name}
                  className={`w-11 h-11 rounded-full object-cover shrink-0 border-2 transition-all ${
                    isActive
                      ? 'border-emerald-500 scale-105'
                      : 'border-slate-200 dark:border-slate-700'
                  }`}
                />
                <div className={`max-w-[82%] space-y-1 ${isMale ? 'items-end' : 'items-start'} flex flex-col`}>
                  <div className={`flex items-center gap-2 text-[11px] font-bold text-slate-500 dark:text-slate-400 ${isMale ? 'flex-row-reverse' : ''}`}>
                    <span>{ch.shortName}</span>
                    {line.focusTag && (
                      <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 text-[10px]">
                        {line.focusTag}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handlePlaySingle(idx, line)}
                    className={`text-left rounded-2xl px-4 py-3 border transition-all cursor-pointer w-full ${
                      isMale ? 'rounded-tr-sm' : 'rounded-tl-sm'
                    } ${
                      isActive
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 shadow-sm'
                        : isMale
                          ? 'border-sky-200 dark:border-sky-900 bg-sky-50/70 dark:bg-slate-800'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <span className="text-[15px] font-bold text-slate-900 dark:text-slate-100 leading-relaxed" style={{ fontFamily: 'var(--font-jp, "Noto Sans JP", sans-serif)' }}>
                        {line.textJp}
                      </span>
                      <Volume2 className={`w-4 h-4 shrink-0 mt-1 ${isActive ? 'text-emerald-600' : 'text-slate-400'}`} />
                    </div>
                    {showReading && line.readingJp && (
                      <div className="text-xs text-emerald-700 dark:text-emerald-400 mt-1">
                        {line.readingJp}
                      </div>
                    )}
                    {showMeaning && line.meaningVi && (
                      <div className="text-xs text-slate-600 dark:text-slate-400 italic mt-1 pt-1 border-t border-slate-200/70 dark:border-slate-700/70">
                        {line.meaningVi}
                      </div>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Next step CTA */}
      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={() => {
            stopPlayback();
            onProceedToPractice();
          }}
          className="px-5 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-sm inline-flex items-center gap-2 shadow-sm cursor-pointer transition-colors"
        >
          <span>Chọn vai & bắt đầu hội thoại 1-1</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
