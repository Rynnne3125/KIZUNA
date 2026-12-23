import React, { useMemo, useState } from 'react';
import {
  X,
  Sparkles,
  Volume2,
  CheckCircle2,
  XCircle,
  RotateCcw,
  BookOpen,
  Award,
  Loader2,
  SlidersHorizontal,
  ArrowRight,
  Lightbulb,
  ChevronDown,
  ChevronUp,
  ShieldCheck
} from 'lucide-react';
import {
  aiLessonChallengeService,
  type AiChallengeBundle,
  type AiChallengeDifficulty,
  type AiChallengeKind,
  type AiChallengeLessonItem,
  type AiChallengeQuestion
} from '../services/aiLessonChallengeService';
import { soundService } from '../services/soundService';

export interface AiLessonChallengeModalProps {
  isOpen: boolean;
  kind: AiChallengeKind;
  level: string;
  bookName: string;
  unitTitle: string;
  items: AiChallengeLessonItem[];
  onClose: () => void;
  onSpeakJapanese?: (text: string) => void;
}

type ModalPhase = 'setup' | 'loading' | 'quiz' | 'result';

const DIFFICULTY_OPTIONS: Array<{
  id: AiChallengeDifficulty;
  label: string;
  badge: string;
  desc: string;
  activeCls: string;
}> = [
  {
    id: 'EASY',
    label: 'Dễ',
    badge: 'Cơ bản',
    desc: 'Nhận diện nghĩa, cách đọc và điền khuyết câu ngắn rõ ràng.',
    activeCls: 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40 ring-2 ring-emerald-500/20'
  },
  {
    id: 'MEDIUM',
    label: 'Trung bình',
    badge: 'Chuẩn JLPT',
    desc: 'Điền khuyết ngữ cảnh đời sống, phân biệt cách dùng và sắc thái.',
    activeCls: 'border-indigo-500 bg-indigo-50/80 dark:bg-indigo-950/40 ring-2 ring-indigo-500/20'
  },
  {
    id: 'HARD',
    label: 'Khó',
    badge: 'Nâng cao',
    desc: 'Câu phức, bẫy từ gần nghĩa và đọc hiểu suy luận thực chiến.',
    activeCls: 'border-rose-500 bg-rose-50/80 dark:bg-rose-950/40 ring-2 ring-rose-500/20'
  }
];

const QUICK_COUNTS = [8, 10, 12, 15, 20];
const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

export const AiLessonChallengeModal: React.FC<AiLessonChallengeModalProps> = ({
  isOpen,
  kind,
  level,
  bookName,
  unitTitle,
  items,
  onClose,
  onSpeakJapanese
}) => {
  // Setup states
  const [difficulty, setDifficulty] = useState<AiChallengeDifficulty>('MEDIUM');
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [allowOutOfLevelVocab, setAllowOutOfLevelVocab] = useState<boolean>(false);

  // Runtime states
  const [phase, setPhase] = useState<ModalPhase>('setup');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bundle, setBundle] = useState<AiChallengeBundle | null>(null);
  const [activeQuestions, setActiveQuestions] = useState<AiChallengeQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [showPassage, setShowPassage] = useState<boolean>(true);
  const [showPassageVi, setShowPassageVi] = useState<boolean>(false);

  const speak = (text: string) => {
    if (!text) return;
    if (onSpeakJapanese) {
      onSpeakJapanese(text);
      return;
    }
    soundService.speakJapanese(text);
  };

  const currentQuestion = activeQuestions[currentIdx] || null;
  const selectedIdx = currentQuestion ? answers[currentQuestion.id] : undefined;
  const isAnswered = selectedIdx !== undefined;

  const stats = useMemo(() => {
    let correct = 0;
    const wrongList: Array<{ question: AiChallengeQuestion; chosenIdx: number }> = [];
    for (const q of activeQuestions) {
      const chosen = answers[q.id];
      if (chosen === q.correctIndex) {
        correct += 1;
      } else if (chosen !== undefined) {
        wrongList.push({ question: q, chosenIdx: chosen });
      }
    }
    const total = activeQuestions.length;
    const percentage = total > 0 ? Math.round((correct / total) * 100) : 0;
    return { total, correct, wrongList, percentage };
  }, [activeQuestions, answers]);

  if (!isOpen) return null;

  const handleClose = () => {
    if (phase === 'loading') return;
    setPhase('setup');
    setErrorMsg(null);
    onClose();
  };

  const handleStartGenerate = async () => {
    if (items.length === 0) {
      setErrorMsg('Bài học hiện chưa có nội dung để tạo thử thách.');
      return;
    }
    setPhase('loading');
    setErrorMsg(null);
    try {
      const result = await aiLessonChallengeService.generateChallenge({
        kind,
        level,
        bookName,
        unitTitle,
        difficulty,
        questionCount,
        allowOutOfLevelVocab,
        items
      });
      setBundle(result);
      setActiveQuestions(result.questions);
      setCurrentIdx(0);
      setAnswers({});
      setShowPassage(Boolean(result.readingPassageJp));
      setShowPassageVi(false);
      setPhase('quiz');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Không thể tạo bộ câu hỏi A.I. Challenge lúc này. Vui lòng thử lại.');
      setPhase('setup');
    }
  };

  const handleChooseOption = (optIdx: number) => {
    if (!currentQuestion || isAnswered) return;
    setAnswers(prev => ({ ...prev, [currentQuestion.id]: optIdx }));
  };

  const handleNext = () => {
    if (currentIdx < activeQuestions.length - 1) {
      setCurrentIdx(prev => prev + 1);
    } else {
      setPhase('result');
    }
  };

  const handleRetryWrong = () => {
    const wrongs = stats.wrongList.map(w => w.question);
    if (wrongs.length === 0) return;
    setActiveQuestions(wrongs);
    setCurrentIdx(0);
    setAnswers({});
    setPhase('quiz');
  };

  const difficultyLabel = DIFFICULTY_OPTIONS.find(d => d.id === difficulty)?.label || 'Trung bình';
  const kindLabel = kind === 'GRAMMAR' ? 'Ngữ pháp' : 'Từ vựng';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-0 sm:p-4"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-label="A.I. Challenge"
        className="relative w-full h-full sm:h-auto sm:max-h-[92vh] sm:max-w-3xl bg-white dark:bg-slate-900 sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* TOP HEADER */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-indigo-50/90 via-white to-amber-50/70 dark:from-indigo-950/40 dark:via-slate-900 dark:to-slate-900 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-indigo-600 text-white">
                <Sparkles className="w-3 h-3" /> A.I. CHALLENGE
              </span>
              <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                JLPT {level} · {kindLabel}
              </span>
              {bundle && phase !== 'setup' && (
                <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                  {bundle.source === 'GEMINI_LIVE' ? `Gemini AI (${bundle.model})` : 'Bộ câu hỏi giáo trình'}
                </span>
              )}
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate mt-1">
              {unitTitle}
            </h2>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {bookName} · {items.length} mục kiến thức trong bài
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            disabled={phase === 'loading'}
            className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0 disabled:opacity-40"
            aria-label="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* BODY */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* PHASE 1: SETUP */}
          {phase === 'setup' && (
            <div className="space-y-5">
              {/* 1. Độ khó */}
              <div className="space-y-2.5">
                <div className="text-xs font-extrabold text-slate-800 dark:text-white flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600" />
                  1. Chọn mức độ thử thách
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {DIFFICULTY_OPTIONS.map(opt => {
                    const active = difficulty === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDifficulty(opt.id)}
                        className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer space-y-1 ${
                          active
                            ? opt.activeCls
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/40 hover:border-indigo-300'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-extrabold text-slate-900 dark:text-white">{opt.label}</span>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/90 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                            {opt.badge}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">{opt.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Số lượng câu (8 -> 20) */}
              <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="ai-challenge-count" className="text-xs font-extrabold text-slate-800 dark:text-white">
                    2. Số lượng câu hỏi trắc nghiệm
                  </label>
                  <span className="px-3 py-1 rounded-xl bg-indigo-600 text-white text-xs font-black">
                    {questionCount} câu
                  </span>
                </div>

                <input
                  id="ai-challenge-count"
                  type="range"
                  min={8}
                  max={20}
                  step={1}
                  value={questionCount}
                  onChange={e => setQuestionCount(Number(e.target.value))}
                  className="w-full accent-indigo-600 cursor-pointer"
                />

                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-[11px] text-slate-500">Tối thiểu 8 câu · Tối đa 20 câu</span>
                  <div className="flex items-center gap-1.5">
                    {QUICK_COUNTS.map(n => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setQuestionCount(n)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                          questionCount === n
                            ? 'bg-indigo-600 text-white border-indigo-600'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* 3. Checkbox sử dụng từ vựng ngoài trình độ */}
              <label className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-indigo-300 transition-colors flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowOutOfLevelVocab}
                  onChange={e => setAllowOutOfLevelVocab(e.target.checked)}
                  className="mt-1 w-4 h-4 rounded accent-indigo-600 cursor-pointer shrink-0"
                />
                <div className="space-y-0.5">
                  <div className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span>Cho phép sử dụng từ vựng ngoài trình độ ({level})</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    {allowOutOfLevelVocab
                      ? `Đang bật: A.I. có thể lồng ghép thêm từ giao tiếp thực tế hoặc cao hơn ${level} và chú thích nghĩa trong phần giải thích.`
                      : `Đang tắt (Khuyên dùng): A.I. chỉ bám sát từ vựng và cấu trúc trong trình độ ${level} của bài học hiện tại.`}
                  </p>
                </div>
              </label>

              {errorMsg && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-700 dark:text-rose-300">
                  {errorMsg}
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-1 flex-wrap">
                <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Gửi nội dung bài học lên Gemini AI và sinh câu hỏi JSON trực tiếp</span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleStartGenerate()}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white text-sm font-extrabold shadow-md shadow-indigo-600/20 inline-flex items-center gap-2 cursor-pointer transition-all"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Tạo {questionCount} câu A.I. Challenge</span>
                </button>
              </div>
            </div>
          )}

          {/* PHASE 2: LOADING */}
          {phase === 'loading' && (
            <div className="py-16 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 flex items-center justify-center">
                <Loader2 className="w-7 h-7 text-indigo-600 animate-spin" />
              </div>
              <div className="space-y-1">
                <div className="text-base font-extrabold text-slate-900 dark:text-white">
                  Gemini AI đang soạn {questionCount} câu hỏi mức độ {difficultyLabel}...
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Đang phân tích {items.length} mục trong bài <strong>{unitTitle}</strong>{' '}
                  ({allowOutOfLevelVocab ? 'có mở rộng từ vựng thực tế' : `giữ chặt trình độ ${level}`}).
                </p>
              </div>
            </div>
          )}

          {/* PHASE 3: QUIZ */}
          {phase === 'quiz' && currentQuestion && (
            <div className="space-y-4">
              {/* Progress bar */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-extrabold text-slate-800 dark:text-white">
                    Câu {currentIdx + 1} / {activeQuestions.length}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-[11px]">
                      Mức: {difficultyLabel}
                    </span>
                    <span className="text-emerald-700 dark:text-emerald-400 font-extrabold">
                      Đúng: {stats.correct}
                    </span>
                  </div>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-indigo-600 to-emerald-500 transition-all duration-300"
                    style={{ width: `${Math.round(((currentIdx + 1) / activeQuestions.length) * 100)}%` }}
                  />
                </div>
              </div>

              {/* Optional Reading Passage from Gemini */}
              {bundle?.readingPassageJp && (
                <div className="rounded-2xl border border-amber-200/80 dark:border-amber-800/60 bg-amber-50/50 dark:bg-amber-950/20 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setShowPassage(v => !v)}
                    className="w-full px-4 py-2.5 flex items-center justify-between text-xs font-extrabold text-amber-900 dark:text-amber-200 cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-amber-600" />
                      Đoạn văn ngữ cảnh của bài (A.I. tạo)
                    </span>
                    {showPassage ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </button>
                  {showPassage && (
                    <div className="px-4 pb-3.5 pt-1 border-t border-amber-200/60 dark:border-amber-800/50 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-wrap font-jp-serif">
                          {bundle.readingPassageJp}
                        </p>
                        <button
                          type="button"
                          onClick={() => speak(bundle.readingPassageJp || '')}
                          className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 text-amber-700 hover:bg-amber-100 cursor-pointer shrink-0"
                          title="Nghe đoạn văn tiếng Nhật"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>
                      {bundle.readingPassageVi && (
                        <div>
                          <button
                            type="button"
                            onClick={() => setShowPassageVi(v => !v)}
                            className="text-[11px] font-bold text-amber-800 dark:text-amber-300 hover:underline cursor-pointer"
                          >
                            {showPassageVi ? 'Ẩn bản dịch tiếng Việt' : 'Xem bản dịch tiếng Việt'}
                          </button>
                          {showPassageVi && (
                            <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                              {bundle.readingPassageVi}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Question Card */}
              <div className="p-4 sm:p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0 flex-1">
                    <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300">
                      {currentQuestion.questionType}
                    </span>
                    <div className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-relaxed font-jp-serif">
                      {currentQuestion.questionJp}
                    </div>
                    {currentQuestion.contextVi && (
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Gợi ý ngữ cảnh: {currentQuestion.contextVi}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => speak(currentQuestion.questionJp)}
                    className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-indigo-600 hover:bg-indigo-50 cursor-pointer shrink-0"
                    title="Nghe câu hỏi"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* 4 Options */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {currentQuestion.options.map((opt, idx) => {
                  const isChosen = selectedIdx === idx;
                  const isCorrect = idx === currentQuestion.correctIndex;
                  let cls =
                    'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-indigo-400 text-slate-800 dark:text-slate-100';
                  if (isAnswered) {
                    if (isCorrect) {
                      cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-bold';
                    } else if (isChosen) {
                      cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 font-bold';
                    } else {
                      cls = 'border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 text-slate-400 opacity-70';
                    }
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={isAnswered}
                      onClick={() => handleChooseOption(idx)}
                      className={`p-3.5 rounded-xl border text-left text-sm flex items-center justify-between gap-2.5 transition-all cursor-pointer disabled:cursor-default ${cls}`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-black flex items-center justify-center shrink-0">
                          {OPTION_LETTERS[idx] || idx + 1}
                        </span>
                        <span className="break-words font-jp-serif">{opt}</span>
                      </span>
                      {isAnswered && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                      {isAnswered && isChosen && !isCorrect && <XCircle className="w-4 h-4 text-rose-600 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {/* Explanation after answering */}
              {isAnswered && (
                <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/70 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="text-xs font-extrabold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                      <Lightbulb className="w-4 h-4 text-amber-600" />
                      {selectedIdx === currentQuestion.correctIndex ? 'Chính xác!' : 'Chưa đúng — Xem giải thích'}
                    </div>
                    {currentQuestion.targetItem && (
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800 text-slate-800 dark:text-slate-200">
                        Trọng tâm: {currentQuestion.targetItem}
                      </span>
                    )}
                  </div>
                  <p className="text-xs sm:text-[13px] text-slate-700 dark:text-slate-200 leading-relaxed">
                    {currentQuestion.explanationVi}
                  </p>
                </div>
              )}

              {/* Footer nav */}
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setPhase('setup')}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Đổi cấu hình
                </button>
                <button
                  type="button"
                  disabled={!isAnswered}
                  onClick={handleNext}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition-colors"
                >
                  <span>{currentIdx < activeQuestions.length - 1 ? 'Câu tiếp theo' : 'Xem kết quả'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* PHASE 4: RESULT */}
          {phase === 'result' && (
            <div className="space-y-5">
              <div className="p-6 rounded-2xl border border-emerald-200 dark:border-emerald-800/70 bg-gradient-to-br from-emerald-50/80 via-white to-indigo-50/60 dark:from-emerald-950/30 dark:via-slate-900 dark:to-indigo-950/30 text-center space-y-2">
                <Award className="w-10 h-10 text-amber-500 mx-auto" />
                <div className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white">
                  {stats.correct} / {stats.total} câu đúng ({stats.percentage}%)
                </div>
                <div className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300">
                  {stats.percentage >= 80
                    ? 'Xuất sắc! Bạn đã nắm rất vững nội dung bài học này.'
                    : stats.percentage >= 50
                    ? 'Khá tốt! Hãy xem lại các câu sai bên dưới để nhớ sâu hơn.'
                    : 'Cần ôn thêm một lượt nữa — thử làm lại các câu sai nhé!'}
                </div>
              </div>

              {stats.wrongList.length > 0 && (
                <div className="space-y-2.5">
                  <div className="text-xs font-extrabold text-rose-700 dark:text-rose-400">
                    Các câu cần xem lại ({stats.wrongList.length} câu)
                  </div>
                  <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                    {stats.wrongList.map(({ question, chosenIdx }) => (
                      <div
                        key={question.id}
                        className="p-3.5 rounded-xl border border-rose-200/80 dark:border-rose-800/60 bg-rose-50/40 dark:bg-rose-950/20 space-y-1 text-xs"
                      >
                        <div className="font-bold text-slate-900 dark:text-white font-jp-serif">
                          {question.questionJp}
                        </div>
                        <div className="text-rose-700 dark:text-rose-300">
                          Bạn chọn: {question.options[chosenIdx]} ·{' '}
                          <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                            Đáp án đúng: {question.options[question.correctIndex]}
                          </span>
                        </div>
                        <div className="text-slate-600 dark:text-slate-300">{question.explanationVi}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleClose}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 cursor-pointer"
                >
                  Đóng
                </button>
                <div className="flex items-center gap-2 flex-wrap">
                  {stats.wrongList.length > 0 && (
                    <button
                      type="button"
                      onClick={handleRetryWrong}
                      className="px-4 py-2 rounded-xl border border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300 hover:bg-rose-50 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Làm lại {stats.wrongList.length} câu sai
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPhase('setup')}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> Tạo thử thách mới
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
