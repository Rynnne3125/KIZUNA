import { useState, useEffect, useRef, useCallback } from 'react';
import { estimateFrameF0, normalizeF0Contour } from '../../services/acousticCoach';
import { soundService } from '../../services/soundService';
import { progressService } from '../../services/progressService';
import { practiceSessionService } from '../../services/practiceSessionService';
import { VocabularyItem, VocabularyBook, VocabularyUnit } from '../../types/kizuna';
import { shuffleArray } from './vocabTypes';
import {
  evaluatePronunciation,
  extractReferencePitchFromTts,
  type SpeakingEvaluation
} from './vocabSpeakingHelpers';

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((evt: any) => void) | null;
  onerror: ((evt: any) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface UseVocabSpeakingParams {
  isActive: boolean;
  unitVocabList: VocabularyItem[];
  isShuffle: boolean;
  currentUserId?: string;
  selectedBook: VocabularyBook | null;
  selectedUnit: VocabularyUnit | null;
  setSlideDirection: React.Dispatch<React.SetStateAction<'next' | 'prev'>>;
  onUnitCompleted: (unitId: string) => void;
}

export function useVocabSpeaking({
  isActive,
  unitVocabList,
  isShuffle,
  currentUserId,
  selectedBook,
  selectedUnit,
  setSlideDirection,
  onUnitCompleted
}: UseVocabSpeakingParams) {
  const [studyList, setStudyList] = useState<VocabularyItem[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [speaker, setSpeaker] = useState<'female' | 'male'>('female');
  const [playingSample, setPlayingSample] = useState(false);
  const [recording, setRecording] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [referenceCurve, setReferenceCurve] = useState<number[]>([]);
  const [learnerCurve, setLearnerCurve] = useState<number[] | null>(null);
  const [evaluation, setEvaluation] = useState<SpeakingEvaluation | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [passedIds, setPassedIds] = useState<Set<string>>(new Set());
  const [skippedIds, setSkippedIds] = useState<Set<string>>(new Set());
  const [finished, setFinished] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const samplesRef = useRef<number[]>([]);
  const rafRef = useRef<number | null>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const transcriptRef = useRef<string>('');
  const autoAdvanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isStoppingRef = useRef(false);

  const currentItem = studyList[activeIndex];

  const clearAutoAdvance = useCallback(() => {
    if (autoAdvanceTimerRef.current) {
      clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  }, []);

  const cleanupCapture = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onresult = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {}
      recognitionRef.current = null;
    }
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    if (audioCtxRef.current) {
      void audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
  }, []);

  const resetSpeakingForWords = useCallback((words: VocabularyItem[]) => {
    clearAutoAdvance();
    cleanupCapture();
    setRecording(false);
    setStudyList(words);
    setActiveIndex(0);
    setLiveTranscript('');
    setLearnerCurve(null);
    setEvaluation(null);
    setMicError(null);
    setPassedIds(new Set());
    setSkippedIds(new Set());
    setFinished(false);
  }, [clearAutoAdvance, cleanupCapture]);

  const initSpeakingMode = useCallback(() => {
    const list = isShuffle ? shuffleArray(unitVocabList) : unitVocabList;
    resetSpeakingForWords(list);
  }, [isShuffle, unitVocabList, resetSpeakingForWords]);

  // Extract real reference F0 contour from the saved VOICEVOX/cached voice audio
  useEffect(() => {
    if (!isActive || finished || !currentItem) {
      setReferenceCurve([]);
      return;
    }
    let cancelled = false;
    setLearnerCurve(null);
    setEvaluation(null);
    setLiveTranscript('');
    setMicError(null);
    transcriptRef.current = '';

    extractReferencePitchFromTts(currentItem.term || currentItem.reading, speaker).then(curve => {
      if (!cancelled) setReferenceCurve(curve);
    });
    return () => {
      cancelled = true;
    };
  }, [isActive, finished, currentItem?.id, speaker]); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-stop capture when leaving speaking mode
  useEffect(() => {
    if (!isActive) {
      clearAutoAdvance();
      cleanupCapture();
      setRecording(false);
    }
    return () => {
      clearAutoAdvance();
      cleanupCapture();
    };
  }, [isActive, clearAutoAdvance, cleanupCapture]);

  const goNext = useCallback((markSkipped = false) => {
    clearAutoAdvance();
    cleanupCapture();
    setRecording(false);
    if (markSkipped && currentItem) {
      setSkippedIds(prev => new Set(prev).add(currentItem.id));
    }
    setSlideDirection('next');
    if (activeIndex + 1 < studyList.length) {
      setActiveIndex(activeIndex + 1);
      setLearnerCurve(null);
      setEvaluation(null);
      setLiveTranscript('');
      setMicError(null);
    } else {
      setFinished(true);
      const finalPassed = Array.from(passedIds);
      if (finalPassed.length > 0 && currentUserId && selectedBook && selectedUnit) {
        progressService.saveVocabExerciseProgress(
          currentUserId,
          selectedBook.bookId,
          selectedUnit.unitId,
          unitVocabList.length,
          finalPassed,
          'speaking'
        );
        if (finalPassed.length >= unitVocabList.length) {
          onUnitCompleted(selectedUnit.unitId);
        }
      }
      if (currentUserId && selectedBook && selectedUnit && studyList.length > 0) {
        const weakItems = studyList
          .filter(item => !passedIds.has(item.id))
          .map(item => item.term || item.reading)
          .filter(Boolean);
        void practiceSessionService.recordSession({
          skill: 'SPEAKING',
          level: selectedBook.bookName.match(/\bN[1-5]\b/)?.[0] || undefined,
          refId: selectedUnit.unitId,
          title: `${selectedUnit.unitTitle} (Luyện phát âm)`,
          scorePercent: Math.round((finalPassed.length / studyList.length) * 100),
          totalItems: studyList.length,
          correctItems: finalPassed.length,
          weakItems,
          coachMode: 'VOICEVOX_DTW'
        });
      }
    }
  }, [
    clearAutoAdvance,
    cleanupCapture,
    currentItem,
    activeIndex,
    studyList.length,
    passedIds,
    currentUserId,
    selectedBook,
    selectedUnit,
    unitVocabList.length,
    onUnitCompleted,
    setSlideDirection
  ]);

  const playSample = useCallback(async (overrideSpeaker?: 'female' | 'male', rate = 0.9) => {
    if (!currentItem) return;
    setMicError(null);
    setPlayingSample(true);
    try {
      await soundService.speakJapanese(currentItem.term || currentItem.reading, rate, overrideSpeaker ?? speaker);
    } finally {
      setPlayingSample(false);
    }
  }, [currentItem, speaker]);

  const stopRecording = useCallback(() => {
    if (isStoppingRef.current) return;
    isStoppingRef.current = true;
    const finalTranscript = transcriptRef.current;
    const f0Snapshot = [...samplesRef.current];
    cleanupCapture();
    setRecording(false);

    if (!currentItem) {
      isStoppingRef.current = false;
      return;
    }

    const normCurve = normalizeF0Contour(f0Snapshot, 32);
    setLearnerCurve(normCurve.length >= 2 ? normCurve : null);

    const evalRes = evaluatePronunciation({
      transcript: finalTranscript,
      targetTerm: currentItem.term || '',
      targetReading: currentItem.reading || '',
      referenceCurve,
      learnerCurve: normCurve
    });
    setEvaluation(evalRes);

    if (evalRes.passed) {
      setPassedIds(prev => new Set(prev).add(currentItem.id));
      setSkippedIds(prev => {
        const next = new Set(prev);
        next.delete(currentItem.id);
        return next;
      });
      clearAutoAdvance();
      autoAdvanceTimerRef.current = setTimeout(() => {
        goNext(false);
      }, 1600);
    }
    isStoppingRef.current = false;
  }, [cleanupCapture, currentItem, referenceCurve, clearAutoAdvance, goNext]);

  const startRecording = useCallback(async () => {
    if (!currentItem || recording) return;
    clearAutoAdvance();
    soundService.stop();
    setMicError(null);
    setEvaluation(null);
    setLearnerCurve(null);
    setLiveTranscript('');
    transcriptRef.current = '';
    samplesRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);

      const win = window as unknown as {
        SpeechRecognition?: new () => BrowserSpeechRecognition;
        webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
      };
      const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (RecognitionCtor) {
        try {
          const rec = new RecognitionCtor();
          rec.lang = 'ja-JP';
          rec.interimResults = true;
          rec.continuous = false;
          rec.maxAlternatives = 3;
          rec.onresult = (evt: any) => {
            let bestText = '';
            for (let i = 0; i < evt.results.length; i++) {
              const res = evt.results[i];
              if (res && res[0]?.transcript) {
                bestText += res[0].transcript;
              }
            }
            transcriptRef.current = bestText;
            setLiveTranscript(bestText);
          };
          rec.onerror = () => {
            // Keep F0 contour capture running cleanly if SpeechRecognition fails
          };
          rec.onend = () => {
            // Let user click stop or finish naturally
          };
          recognitionRef.current = rec;
          rec.start();
        } catch {
          recognitionRef.current = null;
        }
      }

      setRecording(true);
      const poll = () => {
        analyser.getFloatTimeDomainData(buf);
        const f0 = estimateFrameF0(buf, ctx.sampleRate);
        if (f0 !== null) samplesRef.current.push(f0);
        rafRef.current = requestAnimationFrame(poll);
      };
      rafRef.current = requestAnimationFrame(poll);
    } catch {
      setMicError('Không mở được micro. Hãy cấp quyền truy cập micro cho trình duyệt rồi thử lại.');
      cleanupCapture();
      setRecording(false);
    }
  }, [currentItem, recording, clearAutoAdvance, cleanupCapture]);

  const restartUnpassed = useCallback(() => {
    let retry = unitVocabList.filter(it => !passedIds.has(it.id));
    if (retry.length === 0) {
      initSpeakingMode();
      return;
    }
    if (isShuffle) retry = shuffleArray(retry);
    setStudyList(retry);
    setActiveIndex(0);
    setEvaluation(null);
    setLearnerCurve(null);
    setLiveTranscript('');
    setMicError(null);
    setFinished(false);
  }, [unitVocabList, passedIds, isShuffle, initSpeakingMode]);

  return {
    studyList,
    activeIndex,
    currentItem,
    speaker,
    setSpeaker,
    playingSample,
    recording,
    liveTranscript,
    referenceCurve,
    learnerCurve,
    evaluation,
    micError,
    passedCount: passedIds.size,
    skippedCount: skippedIds.size,
    finished,
    resetSpeakingForWords,
    initSpeakingMode,
    playSample,
    startRecording,
    stopRecording,
    goNext,
    restartUnpassed,
    restartAll: initSpeakingMode
  };
}
