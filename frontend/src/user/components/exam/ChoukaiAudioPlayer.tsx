import React, { useEffect, useRef, useState } from 'react';
import { Headphones, Mic, Repeat, RotateCcw, RotateCw, Square, Trash2 } from 'lucide-react';

interface ChoukaiAudioPlayerProps {
  src: string;
  label?: string;
  compact?: boolean;
}

const SPEED_OPTIONS = [0.75, 1, 1.25] as const;

function formatTime(sec: number | null): string {
  if (sec === null || !Number.isFinite(sec) || sec < 0) return '--:--';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Enhanced JLPT Choukai audio player supporting playback speed (preserving pitch),
 * +/-5s skip, A-B segment looping, and client-side Shadowing recording (no upload).
 */
export const ChoukaiAudioPlayer: React.FC<ChoukaiAudioPlayerProps> = ({
  src,
  label,
  compact = false
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [speed, setSpeed] = useState<number>(1);
  const [loopA, setLoopA] = useState<number | null>(null);
  const [loopB, setLoopB] = useState<number | null>(null);

  // Local-only Shadowing voice recorder state
  const [isRecording, setIsRecording] = useState(false);
  const [recordedUrl, setRecordedUrl] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = speed;
    if ('preservesPitch' in audio) {
      (audio as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true;
    }
  }, [speed, src]);

  useEffect(() => {
    setLoopA(null);
    setLoopB(null);
  }, [src]);

  useEffect(() => {
    return () => {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach(t => t.stop());
      if (recordedUrl) {
        URL.revokeObjectURL(recordedUrl);
      }
    };
  }, [recordedUrl]);

  const handleTimeUpdate = () => {
    const audio = audioRef.current;
    if (!audio || loopA === null || loopB === null || loopB <= loopA) return;
    if (audio.currentTime >= loopB) {
      audio.currentTime = loopA;
      void audio.play().catch(() => {});
    }
  };

  const handleSkip = (deltaSec: number) => {
    const audio = audioRef.current;
    if (!audio) return;
    const dur = Number.isFinite(audio.duration) ? audio.duration : Infinity;
    audio.currentTime = Math.max(0, Math.min(dur, audio.currentTime + deltaSec));
  };

  const handleLoopClick = () => {
    const audio = audioRef.current;
    const now = audio ? audio.currentTime : 0;
    if (loopA === null) {
      setLoopA(now);
      setLoopB(null);
      return;
    }
    if (loopB === null) {
      if (now > loopA + 0.5) {
        setLoopB(now);
        if (audio) audio.currentTime = loopA;
      } else {
        setLoopA(null);
      }
      return;
    }
    setLoopA(null);
    setLoopB(null);
  };

  const canRecord =
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined';

  const startRecording = async () => {
    if (!canRecord) {
      setMicError('Trình duyệt này chưa hỗ trợ ghi âm Shadowing.');
      return;
    }
    setMicError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorder.ondataavailable = e => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        const nextUrl = URL.createObjectURL(blob);
        setRecordedUrl(prev => {
          if (prev) URL.revokeObjectURL(prev);
          return nextUrl;
        });
        stream.getTracks().forEach(t => t.stop());
        streamRef.current = null;
        setIsRecording(false);
      };
      recorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
    } catch {
      setMicError('Không truy cập được micro. Vui lòng cấp quyền để luyện Shadowing.');
      setIsRecording(false);
    }
  };

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const clearRecording = () => {
    if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    setRecordedUrl(null);
    setMicError(null);
  };

  const loopLabel =
    loopA === null
      ? 'Đặt lặp A'
      : loopB === null
        ? `A=${formatTime(loopA)} · Đặt B`
        : `Lặp ${formatTime(loopA)}–${formatTime(loopB)}`;

  return (
    <div
      className={
        compact
          ? 'bg-teal-50/60 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800/70 rounded-xl p-2.5 space-y-2'
          : 'p-4 sm:p-5 bg-teal-50/70 dark:bg-teal-950/30 rounded-2xl border border-teal-200 dark:border-teal-800/70 border-l-4 border-l-teal-600 dark:border-l-teal-500 space-y-2.5'
      }
    >
      {label && (
        <div className={`${compact ? 'text-xs' : 'text-xs sm:text-sm'} font-extrabold text-teal-800 dark:text-teal-300 flex items-center gap-1.5`}>
          <Headphones size={compact ? 14 : 16} />
          <span>{label}</span>
        </div>
      )}

      <audio
        ref={audioRef}
        src={src}
        controls
        preload="none"
        onTimeUpdate={handleTimeUpdate}
        className={`w-full ${compact ? 'h-9' : 'h-10'} outline-none`}
      />

      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
        <button
          type="button"
          onClick={() => handleSkip(-5)}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-200 hover:bg-teal-100/70 dark:hover:bg-teal-900/40"
          title="Tua lùi 5 giây"
        >
          <RotateCcw size={12} /> -5s
        </button>
        <button
          type="button"
          onClick={() => handleSkip(5)}
          className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-200 hover:bg-teal-100/70 dark:hover:bg-teal-900/40"
          title="Tua tới 5 giây"
        >
          +5s <RotateCw size={12} />
        </button>

        <div className="inline-flex rounded-lg border border-teal-200 dark:border-teal-800 overflow-hidden bg-white dark:bg-slate-900">
          {SPEED_OPTIONS.map(opt => (
            <button
              key={opt}
              type="button"
              onClick={() => setSpeed(opt)}
              className={`px-2 py-1 transition-colors ${
                speed === opt
                  ? 'bg-teal-600 text-white'
                  : 'text-teal-800 dark:text-teal-200 hover:bg-teal-100/60 dark:hover:bg-teal-900/40'
              }`}
            >
              {opt}x
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleLoopClick}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border transition-colors ${
            loopA !== null
              ? 'bg-teal-600 text-white border-teal-700'
              : 'bg-white dark:bg-slate-900 border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-200 hover:bg-teal-100/70 dark:hover:bg-teal-900/40'
          }`}
          title="Bấm lần 1 đặt điểm A, lần 2 đặt điểm B để lặp đoạn, lần 3 xóa lặp"
        >
          <Repeat size={12} /> {loopLabel}
        </button>

        {canRecord && (
          <button
            type="button"
            onClick={isRecording ? stopRecording : () => void startRecording()}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border transition-colors ${
              isRecording
                ? 'bg-rose-600 text-white border-rose-700'
                : 'bg-white dark:bg-slate-900 border-teal-200 dark:border-teal-800 text-teal-800 dark:text-teal-200 hover:bg-teal-100/70 dark:hover:bg-teal-900/40'
            }`}
            title="Ghi âm cục bộ để tự nghe lại (không tải lên máy chủ)"
          >
            {isRecording ? <Square size={11} /> : <Mic size={12} />}
            {isRecording ? 'Dừng ghi' : 'Shadowing'}
          </button>
        )}
      </div>

      {micError && (
        <div className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">{micError}</div>
      )}

      {recordedUrl && (
        <div className="flex items-center gap-2 pt-1">
          <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 shrink-0">Bản ghi của bạn:</span>
          <audio src={recordedUrl} controls className="flex-1 h-8 outline-none" />
          <button
            type="button"
            onClick={clearRecording}
            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-100 dark:hover:bg-rose-950/50"
            title="Xóa bản ghi"
          >
            <Trash2 size={13} />
          </button>
        </div>
      )}
    </div>
  );
};
