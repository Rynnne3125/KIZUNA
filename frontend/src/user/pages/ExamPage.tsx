import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  Target,
  Clock,
  FileText,
  Headphones,
  Lightbulb,
  CheckCircle2,
  Check,
  X,
  ArrowRight,
  ChevronLeft,
  RotateCcw,
  Search,
  Award,
  BookOpen,
  AlertCircle,
  Sparkles,
  FileCheck,
  Calendar,
  Timer,
  Eye,
  EyeOff
} from 'lucide-react';
import { kizunaService } from '../services/kizunaService';
import { authService } from '../services/authService';
import { progressService, UserExamResult } from '../services/progressService';
import { Exam } from '../types/kizuna';
import { ChoukaiAudioPlayer } from '../components/exam/ChoukaiAudioPlayer';
import { ExamCatalogView } from './exam/ExamCatalogView';
import { CommunityArenaView } from './exam/CommunityArenaView';
import { ExamConfirmModals } from './exam/ExamConfirmModals';
import { ExamScoreSummary } from './exam/ExamScoreSummary';
import { useExamBehaviorTracker, type ExamBehaviorSummary } from './exam/useExamBehaviorTracker';
import {
  formatExamTime,
  JLPT_STANDARD_DURATIONS,
  type ExamMode,
  type ScoreDetail
} from './exam/examConstants';

export const ExamPage: React.FC = () => {
  const currentUser = authService.getCurrentUser();
  const [exams, setExams] = useState<Exam[]>([]);
  const [catalogTotalExams, setCatalogTotalExams] = useState<number>(105);
  const [loading, setLoading] = useState(true);
  const [levelFilter, setLevelFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [catalogSection, setCatalogSection] = useState<'JLPT' | 'ARENA'>('JLPT');

  // Lịch sử làm bài của học viên
  const [examResults, setExamResults] = useState<Record<string, UserExamResult>>({});

  // Phòng thi (Exam Room): 'exam' (Thi thật - ẩn furigana) hoặc 'practice' (Luyện tập - hiện đáp án & furigana)
  const [activeExam, setActiveExam] = useState<Exam | null>(null);
  const [examMode, setExamMode] = useState<ExamMode>('exam');
  const [showPracticeFurigana, setShowPracticeFurigana] = useState<boolean>(true);
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [scoreResult, setScoreResult] = useState<ScoreDetail | null>(null);
  const [behaviorSummary, setBehaviorSummary] = useState<ExamBehaviorSummary | null>(null);
  const behaviorTracker = useExamBehaviorTracker();
  const [loadingExamDetail, setLoadingExamDetail] = useState(false);

  // Modals xác nhận
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);
  const [loadErrorMsg, setLoadErrorMsg] = useState<string | null>(null);

  // Đồng hồ đếm ngược thời gian thực theo chuẩn JLPT
  const [secondsRemaining, setSecondsRemaining] = useState<number>(0);
  const [totalDurationSeconds, setTotalDurationSeconds] = useState<number>(0);
  const [isTimerRunning, setIsTimerRunning] = useState<boolean>(false);

  useEffect(() => {
    kizunaService.getAppCatalogStats().then((stats) => {
      if (stats?.examsCount && stats.examsCount > 0) {
        setCatalogTotalExams(stats.examsCount);
      }
    }).catch(() => {});
  }, []);

  // Nạp danh mục đề thi
  useEffect(() => {
    async function loadCatalog() {
      setLoading(true);
      try {
        const list = await kizunaService.getExamCatalog(levelFilter);
        setExams(list);
        if (levelFilter === 'ALL' && list.length > 0) {
          setCatalogTotalExams(list.length);
        }
      } finally {
        setLoading(false);
      }
    }
    loadCatalog();
  }, [levelFilter]);

  // Nạp lịch sử tiến trình thi
  useEffect(() => {
    if (currentUser?.id) {
      progressService.getUserExamResults(currentUser.id).then(results => {
        setExamResults(results);
      });
    }
  }, [currentUser?.id]);

  const autoSubmitRef = useRef<() => void>(() => {});

  // Bộ đếm ngược thời gian (chỉ chạy ở chế độ Thi thật)
  useEffect(() => {
    if (examMode === 'exam' && isTimerRunning && secondsRemaining > 0 && !isSubmitted) {
      const timer = setInterval(() => {
        setSecondsRemaining(prev => {
          if (prev <= 1) {
            clearInterval(timer);
            autoSubmitRef.current();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [examMode, isTimerRunning, secondsRemaining, isSubmitted]);

  const formatTime = formatExamTime;

  const filteredExams = useMemo(() => {
    if (!searchQuery.trim()) return exams;
    const q = searchQuery.toLowerCase().trim();
    return exams.filter(ex =>
      ex.label.toLowerCase().includes(q) ||
      ex.level.toLowerCase().includes(q) ||
      (ex.year && ex.year.toString().includes(q))
    );
  }, [exams, searchQuery]);

  const handleStartExam = async (examId: string, mode: ExamMode = 'exam') => {
    setLoadingExamDetail(true);
    setLoadErrorMsg(null);
    try {
      const fullExam = await kizunaService.getExamById(examId);
      const hasQuestions = Boolean(
        fullExam &&
        Array.isArray(fullExam.questionSets) &&
        fullExam.questionSets.some(qs => Array.isArray(qs.questions) && qs.questions.length > 0)
      );
      if (fullExam && hasQuestions) {
        setActiveExam(fullExam);
        setExamMode(mode);
        setShowPracticeFurigana(true);
        setUserAnswers({});
        setIsSubmitted(false);
        setScoreResult(null);
        setBehaviorSummary(null);
        behaviorTracker.reset();

        const standardDurationMin = JLPT_STANDARD_DURATIONS[fullExam.level?.toUpperCase()] || 120;
        const examDurationMin = (fullExam.durationMinutes && fullExam.durationMinutes > 0)
          ? fullExam.durationMinutes
          : standardDurationMin;

        const totalSecs = examDurationMin * 60;
        setSecondsRemaining(totalSecs);
        setTotalDurationSeconds(totalSecs);
        setIsTimerRunning(mode === 'exam');

        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setLoadErrorMsg('Đề thi này hiện chưa có dữ liệu câu hỏi hoặc không thể tải chi tiết. Vui lòng chọn đề thi khác!');
      }
    } catch {
      setLoadErrorMsg('Đã có lỗi xảy ra khi nạp chi tiết đề thi. Vui lòng thử lại!');
    } finally {
      setLoadingExamDetail(false);
    }
  };

  const handleSelectOption = (questionId: string, optionId: string) => {
    if (isSubmitted) return;
    if (examMode === 'practice' && userAnswers[questionId]) return;
    behaviorTracker.recordAnswer(questionId, userAnswers[questionId], optionId);
    setUserAnswers(prev => ({ ...prev, [questionId]: optionId }));
  };

  const handleRetryQuestion = (questionId: string) => {
    if (isSubmitted || examMode !== 'practice') return;
    setUserAnswers(prev => {
      const next = { ...prev };
      delete next[questionId];
      return next;
    });
  };

  const handleSwitchExamMode = (nextMode: ExamMode) => {
    if (nextMode === examMode) return;
    if (isSubmitted) {
      handleResetExam(nextMode);
      return;
    }
    if (nextMode === 'practice') {
      setExamMode('practice');
      setShowPracticeFurigana(true);
      setIsTimerRunning(false);
    } else {
      setUserAnswers({});
      setExamMode('exam');
      setSecondsRemaining(totalDurationSeconds);
      setIsTimerRunning(true);
    }
  };

  const handleAutoSubmitOnTimeUp = () => {
    executeSubmission(true);
  };
  autoSubmitRef.current = handleAutoSubmitOnTimeUp;

  const handleSubmitExam = () => {
    if (!activeExam || !activeExam.questionSets) return;
    setShowSubmitModal(true);
  };

  const handleConfirmSubmit = () => {
    setShowSubmitModal(false);
    executeSubmission(false);
  };

  const handleCancelSubmit = () => {
    setShowSubmitModal(false);
  };

  const countUnansweredQuestions = () => {
    if (!activeExam || !activeExam.questionSets) return 0;
    let count = 0;
    for (const qs of activeExam.questionSets) {
      for (const q of (qs.questions || [])) {
        if (!userAnswers[q.id]) count++;
      }
    }
    return count;
  };

  const executeSubmission = async (isTimeExpired: boolean) => {
    if (!activeExam || !activeExam.questionSets) return;
    setIsTimerRunning(false);

    let total = 0;
    let correct = 0;
    let wrong = 0;
    let unanswered = 0;

    for (const qs of activeExam.questionSets) {
      for (const q of (qs.questions || [])) {
        total++;
        const chosen = userAnswers[q.id];
        if (!chosen) {
          unanswered++;
        } else if (chosen === q.correctAnswer) {
          correct++;
        } else {
          wrong++;
        }
      }
    }

    const timeSpent = Math.max(1, totalDurationSeconds - secondsRemaining);
    const percentage = Math.round((correct / (total || 1)) * 100);
    const isPassed = percentage >= 50;

    const scoreData: ScoreDetail = {
      total,
      correct,
      wrong,
      unanswered,
      percentage,
      isPassed,
      timeSpentSeconds: timeSpent,
      isTimeUp: isTimeExpired
    };

    setScoreResult(scoreData);
    setBehaviorSummary(behaviorTracker.buildSummary(activeExam.questionSets, timeSpent));
    setIsSubmitted(true);

    if (currentUser?.id) {
      const resultPayload: UserExamResult = {
        userId: currentUser.id,
        examId: activeExam.id,
        examLabel: activeExam.label,
        level: activeExam.level,
        score: correct,
        total,
        percentage,
        isPassed,
        timeSpentSeconds: timeSpent,
        answeredCount: Object.keys(userAnswers).length,
        totalQuestions: total,
        completedAt: new Date().toISOString(),
        userAnswers
      };

      await progressService.saveExamResult(resultPayload);
      setExamResults(prev => ({ ...prev, [activeExam.id]: resultPayload }));
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetExam = (targetMode: ExamMode = examMode) => {
    setUserAnswers({});
    setIsSubmitted(false);
    setScoreResult(null);
    setExamMode(targetMode);
    if (targetMode === 'practice') {
      setShowPracticeFurigana(true);
    }
    if (activeExam) {
      const standardDurationMin = JLPT_STANDARD_DURATIONS[activeExam.level?.toUpperCase()] || 120;
      const examDurationMin = (activeExam.durationMinutes && activeExam.durationMinutes > 0)
        ? activeExam.durationMinutes
        : standardDurationMin;
      const totalSecs = examDurationMin * 60;
      setSecondsRemaining(totalSecs);
      setTotalDurationSeconds(totalSecs);
      setIsTimerRunning(targetMode === 'exam');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleExitExam = () => {
    if (examMode === 'exam' && !isSubmitted && Object.keys(userAnswers).length > 0) {
      setShowExitModal(true);
      return;
    }
    performExit();
  };

  const performExit = () => {
    setShowExitModal(false);
    setActiveExam(null);
    setUserAnswers({});
    setIsSubmitted(false);
    setScoreResult(null);
    setIsTimerRunning(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // =========================================================================
  // GIAO DIỆN PHÒNG THI & LUYỆN TẬP (EXAM ROOM)
  // =========================================================================
  if (activeExam) {
    const answeredCount = Object.keys(userAnswers).length;
    let totalQuestionsCount = 0;
    let liveCorrectCount = 0;
    let liveWrongCount = 0;
    if (activeExam.questionSets) {
      for (const qs of activeExam.questionSets) {
        const qsList = qs.questions || [];
        totalQuestionsCount += qsList.length;
        for (const q of qsList) {
          const chosen = userAnswers[q.id];
          if (chosen) {
            if (chosen === q.correctAnswer) liveCorrectCount++;
            else liveWrongCount++;
          }
        }
      }
    }
    if (totalQuestionsCount === 0) {
      totalQuestionsCount = activeExam.actualQuestionCount || activeExam.totalQuestions || 1;
    }
    const progressPercent = Math.min(100, Math.round((answeredCount / totalQuestionsCount) * 100));

    // Quy tắc Furigana:
    // - Trong chế độ Thi thật (khi chưa nộp bài): LUÔN ẨN Furigana để mô phỏng đúng đề thi JLPT thực tế
    // - Trong chế độ Luyện tập hoặc sau khi nộp bài: HIỂN THỊ Furigana (kèm nút bật/tắt nhanh nếu muốn)
    const shouldHideFurigana = (examMode === 'exam' && !isSubmitted) || !showPracticeFurigana;

    return (
      <div className="max-w-4xl mx-auto pb-16 space-y-5">
        <style>{`
          @keyframes kanjiSpin {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
          @keyframes kizunaModalIn {
            from { opacity: 0; transform: scale(0.96) translateY(6px); }
            to { opacity: 1; transform: scale(1) translateY(0); }
          }
        `}</style>

        {/* 1. THANH ĐIỀU HƯỚNG GHIM PHÒNG THI (STICKY HEADER) */}
        <div className="sticky top-14 lg:top-4 z-20 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-3.5 sm:px-5 transition-colors">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 rounded-md px-2 py-0.5 text-xs font-black">
                  {activeExam.level}
                </span>
                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white m-0 font-jp-serif truncate">
                  {activeExam.label}
                </h2>
              </div>

              <div className="flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400 mt-1 flex-wrap">
                {examMode === 'exam' ? (
                  <span className="inline-flex items-center gap-1">
                    <Timer size={13} className={secondsRemaining < 300 && !isSubmitted ? 'text-rose-500' : 'text-slate-400'} />
                    Thời gian:{' '}
                    <strong className={secondsRemaining < 300 && !isSubmitted ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-slate-100'}>
                      {formatTime(secondsRemaining)}
                    </strong>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-teal-700 dark:text-teal-400 font-bold">
                    <Lightbulb size={13} />
                    <span>Chế độ Luyện tập · Xem đáp án ngay</span>
                  </span>
                )}
                <span>•</span>
                <span>
                  Tiến độ: <strong className="text-rose-600 dark:text-rose-400">{answeredCount}</strong> / {totalQuestionsCount} câu ({progressPercent}%)
                </span>
                {examMode === 'practice' && answeredCount > 0 && (
                  <>
                    <span>•</span>
                    <span className="text-emerald-700 dark:text-emerald-400 font-extrabold">Đúng: {liveCorrectCount}</span>
                    <span className="text-rose-600 dark:text-rose-400 font-extrabold">Sai: {liveWrongCount}</span>
                  </>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {/* Bộ chuyển đổi 2 chế độ: Thi thật / Luyện tập */}
              <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700 gap-1">
                <button
                  type="button"
                  onClick={() => handleSwitchExamMode('exam')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    examMode === 'exam'
                      ? 'bg-slate-900 dark:bg-rose-600 text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Thi thật
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchExamMode('practice')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    examMode === 'practice'
                      ? 'bg-teal-600 text-white shadow-2xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  Luyện tập
                </button>
              </div>

              {/* Nút Bật/Tắt Furigana (chỉ hiện trong Luyện tập hoặc khi xem lại sau nộp bài; Thi thật ẩn bắt buộc) */}
              {(examMode === 'practice' || isSubmitted) ? (
                <button
                  type="button"
                  onClick={() => setShowPracticeFurigana(prev => !prev)}
                  title={showPracticeFurigana ? 'Ẩn phiên âm Furigana' : 'Hiện phiên âm Furigana'}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                    showPracticeFurigana
                      ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  {showPracticeFurigana ? <Eye size={13} /> : <EyeOff size={13} />}
                  <span>Furigana: {showPracticeFurigana ? 'Bật' : 'Tắt'}</span>
                </button>
              ) : (
                <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 inline-flex items-center gap-1">
                  <EyeOff size={12} /> Ẩn Furigana
                </span>
              )}

              {!isSubmitted ? (
                examMode === 'exam' ? (
                  <button
                    type="button"
                    onClick={handleSubmitExam}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                  >
                    <CheckCircle2 size={15} /> Nộp bài chấm điểm
                  </button>
                ) : (
                  <>
                    {answeredCount > 0 && (
                      <button
                        type="button"
                        onClick={() => executeSubmission(false)}
                        className="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <CheckCircle2 size={15} /> Tổng kết & Lưu
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleResetExam('practice')}
                      className="px-3.5 py-2 bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 dark:hover:bg-slate-600 text-white rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RotateCcw size={14} /> Làm lại
                    </button>
                  </>
                )
              ) : (
                <button
                  type="button"
                  onClick={() => handleResetExam()}
                  className="px-4 py-2 bg-slate-800 dark:bg-slate-700 hover:bg-rose-600 text-white rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <RotateCcw size={15} /> Làm lại bài thi
                </button>
              )}

              <button
                type="button"
                onClick={handleExitExam}
                className="px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl font-semibold text-xs sm:text-sm flex items-center gap-1 transition-colors cursor-pointer"
              >
                <ChevronLeft size={15} /> Thoát
              </button>
            </div>
          </div>

          {/* Thanh tiến trình */}
          <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mt-2.5">
            <div
              className={`h-full transition-all duration-300 ${
                isSubmitted ? 'bg-emerald-600' : examMode === 'practice' ? 'bg-teal-600' : 'bg-rose-600'
              }`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* 2. BẢNG TỔNG KẾT KẾT QUẢ THI KHI NỘP BÀI */}
        {isSubmitted && scoreResult && (
          <ExamScoreSummary
            scoreResult={scoreResult}
            totalDurationSeconds={totalDurationSeconds}
            behaviorSummary={behaviorSummary}
          />
        )}

        {/* 3. AUDIO PLAYER CHUNG CHO CHOUKAI */}
        {activeExam.audioUrl && !(activeExam.questionSets || []).some(qs => Boolean(qs.audioUrl)) && (
          <ChoukaiAudioPlayer
            src={activeExam.audioUrl}
            label="File Nghe Audio Chính Thức (JLPT Official Choukai Audio):"
          />
        )}

        {/* 4. TOÀN BỘ CÁC PHẦN THI (MONDAI QUESTION SETS) */}
        <div className={shouldHideFurigana ? 'kizuna-hide-furigana space-y-6' : 'space-y-6'}>
          {activeExam.questionSets && activeExam.questionSets.map((qs, setIdx) => {
            const isListeningPart = qs.part === 2;
            const anyQuestionAnsweredInSet = qs.questions.some(q => Boolean(userAnswers[q.id]));
            const showSetScript = Boolean(qs.script) && (isSubmitted || (examMode === 'practice' && anyQuestionAnsweredInSet));

            return (
              <div
                key={qs.id || setIdx}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-xs transition-colors"
              >
                {/* Tiêu đề Mondai */}
                <div className={`bg-slate-50 dark:bg-slate-800/80 p-3 px-4 rounded-xl text-sm font-extrabold text-slate-900 dark:text-slate-100 mb-4 border border-slate-200 dark:border-slate-700 border-l-4 flex items-center gap-2.5 flex-wrap ${
                  isListeningPart ? 'border-l-teal-600 dark:border-l-teal-500' : 'border-l-rose-600 dark:border-l-rose-500'
                }`}>
                  <span className={`text-[11px] font-black px-2 py-0.5 rounded-md ${
                    isListeningPart
                      ? 'text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800'
                      : 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800'
                  }`}>
                    {isListeningPart ? 'CHOUKAI' : 'BUNPOU / DOKKAI'}
                  </span>
                  <span>
                    Phần {qs.part === 1 ? 'Kiến Thức Ngôn Ngữ & Đọc Hiểu' : 'Nghe Hiểu (Choukai)'}:{' '}
                    <span className="kizuna-passage-html" dangerouslySetInnerHTML={{ __html: qs.title }} />
                  </span>
                </div>

                {/* Audio player riêng cho Mondai */}
                {qs.audioUrl && (
                  <div className="mb-4">
                    <ChoukaiAudioPlayer
                      src={qs.audioUrl}
                      label="File nghe Mondai này:"
                      compact
                    />
                  </div>
                )}

                {/* Ảnh minh họa Mondai */}
                {qs.imageUrl && (
                  <div className="mb-4 text-center">
                    <img
                      src={qs.imageUrl}
                      alt={qs.title || 'Mondai illustration'}
                      className="max-w-full max-h-[420px] mx-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white"
                    />
                  </div>
                )}

                {/* Đoạn văn đọc hiểu (Dokkai) */}
                {qs.content && (
                  <div
                    className="kizuna-passage-html bg-stone-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl p-4 sm:p-5 mb-5 text-sm sm:text-[15px] leading-relaxed whitespace-pre-wrap text-slate-800 dark:text-slate-100 font-jp-serif"
                    dangerouslySetInnerHTML={{ __html: qs.content }}
                  />
                )}

                {/* Kịch bản nghe tổng thể Mondai */}
                {showSetScript && qs.script && (
                  <details className="bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-700 rounded-xl p-3 mb-4 text-xs">
                    <summary className="font-bold text-teal-700 dark:text-teal-400 cursor-pointer">
                      Xem kịch bản & dịch nghĩa Mondai
                    </summary>
                    <div
                      className="kizuna-passage-html mt-2 text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap"
                      dangerouslySetInnerHTML={{ __html: qs.script }}
                    />
                  </details>
                )}

                {/* Danh sách câu hỏi */}
                <div className="flex flex-col gap-5">
                  {(qs.questions || []).map((q, qIdx) => {
                    const userChoice = userAnswers[q.id];
                    const hasAnswered = !!userChoice;
                    const isGraded = isSubmitted || (examMode === 'practice' && hasAnswered);
                    const isCorrect = isGraded && userChoice === q.correctAnswer;
                    const isWrong = isGraded && hasAnswered && userChoice !== q.correctAnswer;
                    const isUnanswered = isSubmitted && !hasAnswered;

                    let cardCls =
                      'bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 transition-all';
                    if (isGraded) {
                      if (isCorrect) {
                        cardCls =
                          'bg-emerald-50/40 dark:bg-emerald-950/20 border-2 border-emerald-300 dark:border-emerald-800/80 border-l-4 border-l-emerald-600 dark:border-l-emerald-500 rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 transition-all';
                      } else {
                        cardCls =
                          'bg-rose-50/40 dark:bg-rose-950/20 border-2 border-rose-300 dark:border-rose-800/80 border-l-4 border-l-rose-600 dark:border-l-rose-500 rounded-2xl p-4 sm:p-5 flex flex-col gap-3.5 transition-all';
                      }
                    }

                    return (
                      <div key={q.id || qIdx} className={cardCls}>
                        {/* Đoạn văn riêng của câu hỏi */}
                        {q.content && (
                          <div
                            className="kizuna-passage-html bg-stone-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl p-3.5 sm:p-4 text-sm leading-relaxed whitespace-pre-wrap text-slate-800 dark:text-slate-100 font-jp-serif"
                            dangerouslySetInnerHTML={{ __html: q.content }}
                          />
                        )}

                        {q.imageUrl && (
                          <div className="text-center">
                            <img
                              src={q.imageUrl}
                              alt={`Câu ${q.index || qIdx + 1}`}
                              className="max-w-full max-h-96 mx-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white"
                            />
                          </div>
                        )}
                        {q.audioUrl && (
                          <ChoukaiAudioPlayer src={q.audioUrl} compact />
                        )}

                        {/* Tiêu đề câu hỏi kèm huy hiệu đúng/sai */}
                        <div className="flex items-start justify-between gap-3 flex-wrap">
                          <div className="text-[15px] font-bold text-slate-900 dark:text-slate-100 leading-relaxed font-jp-serif flex-1 min-w-0">
                            <span
                              className={`inline-flex items-center justify-center px-2 py-0.5 rounded-md text-xs font-black mr-2 border ${
                                isGraded
                                  ? isCorrect
                                    ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                                    : 'bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-800'
                                  : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                              }`}
                            >
                              Câu {q.index || qIdx + 1}
                            </span>
                            <span className="kizuna-passage-html" dangerouslySetInnerHTML={{ __html: q.question }} />
                          </div>

                          {isGraded && (
                            <div className="shrink-0 flex items-center gap-1.5 flex-wrap">
                              {isCorrect && (
                                <span className="inline-flex items-center gap-1 bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 px-2.5 py-1 rounded-md text-[11px] font-extrabold">
                                  <Check size={13} strokeWidth={3} /> ĐÚNG
                                </span>
                              )}
                              {isWrong && (
                                <span className="inline-flex items-center gap-1 bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 px-2.5 py-1 rounded-md text-[11px] font-extrabold">
                                  <X size={13} strokeWidth={3} /> CÂU SAI
                                </span>
                              )}
                              {isUnanswered && (
                                <span className="inline-flex items-center gap-1 bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 border border-rose-300 dark:border-rose-800 px-2.5 py-1 rounded-md text-[11px] font-extrabold">
                                  <AlertCircle size={13} /> CHƯA LÀM
                                </span>
                              )}
                              {examMode === 'practice' && hasAnswered && !isSubmitted && (
                                <button
                                  type="button"
                                  onClick={() => handleRetryQuestion(q.id)}
                                  title="Xóa chọn câu này để làm lại"
                                  className="inline-flex items-center gap-1 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 px-2 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors"
                                >
                                  <RotateCcw size={11} /> Làm lại
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {/* Các phương án lựa chọn (1, 2, 3, 4) */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {(q.options || []).map(opt => {
                            const isChosen = userChoice === opt.id;
                            const isOfficialCorrect = isGraded && q.correctAnswer === opt.id;
                            const isOptionLocked = isGraded;

                            let optCls =
                              'text-left p-3 px-3.5 rounded-xl border text-sm flex items-center gap-2.5 transition-all ';
                            let badgeCls =
                              'w-6 h-6 rounded-full inline-flex items-center justify-center text-xs font-extrabold shrink-0 ';

                            if (isGraded) {
                              if (isOfficialCorrect) {
                                optCls +=
                                  'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 dark:border-emerald-600 text-emerald-800 dark:text-emerald-200 font-bold';
                                badgeCls += 'bg-emerald-600 text-white';
                              } else if (isChosen && !isOfficialCorrect) {
                                optCls +=
                                  'bg-rose-50 dark:bg-rose-950/50 border-2 border-rose-500 dark:border-rose-600 text-rose-800 dark:text-rose-200 font-bold';
                                badgeCls += 'bg-rose-600 text-white';
                              } else {
                                optCls +=
                                  'bg-slate-50/70 dark:bg-slate-900/60 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500 opacity-70';
                                badgeCls += 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400';
                              }
                            } else if (isChosen) {
                              optCls +=
                                'bg-rose-50 dark:bg-rose-950/50 border-rose-500 dark:border-rose-500 text-rose-700 dark:text-rose-200 font-bold shadow-xs cursor-pointer';
                              badgeCls += 'bg-rose-600 text-white';
                            } else {
                              optCls +=
                                'bg-white dark:bg-slate-800/90 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-rose-400 dark:hover:border-rose-500 hover:-translate-y-0.5 font-medium cursor-pointer';
                              badgeCls += 'bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-200';
                            }

                            return (
                              <button
                                key={opt.id}
                                type="button"
                                disabled={isOptionLocked}
                                onClick={() => handleSelectOption(q.id, opt.id)}
                                className={optCls}
                              >
                                <span className={badgeCls}>{opt.id}</span>

                                <span className="flex-1 font-jp-serif leading-relaxed">
                                  {opt.value ? (
                                    <span className="kizuna-passage-html" dangerouslySetInnerHTML={{ __html: opt.value }} />
                                  ) : (
                                    <span className="text-slate-400 italic text-xs">
                                      Phương án ({opt.id})
                                    </span>
                                  )}
                                </span>

                                {isGraded && isOfficialCorrect && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/70 border border-emerald-300 dark:border-emerald-700 px-2 py-0.5 rounded shrink-0">
                                    <Check size={12} strokeWidth={3} />
                                    <span>Đáp án đúng</span>
                                  </span>
                                )}

                                {isGraded && isChosen && !isOfficialCorrect && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-950/70 border border-rose-300 dark:border-rose-700 px-2 py-0.5 rounded shrink-0">
                                    <X size={12} strokeWidth={3} />
                                    <span>Bạn chọn</span>
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>

                        {/* Bảng đối chiếu đáp án & giải thích chi tiết / dịch nghĩa */}
                        {isGraded && (
                          <div className={`mt-1 rounded-xl p-3.5 sm:p-4 text-xs sm:text-[13px] flex flex-col gap-2.5 border border-l-4 ${
                            isCorrect
                              ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/80 border-l-emerald-600'
                              : 'bg-rose-50/80 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/80 border-l-rose-600'
                          }`}>
                            <div className="flex items-center flex-wrap gap-2 font-extrabold">
                              {isCorrect && (
                                <div className="text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                                  <CheckCircle2 size={16} />
                                  <span>Chính xác! Bạn đã chọn đúng phương án ({q.correctAnswer})</span>
                                </div>
                              )}
                              {isWrong && (
                                <div className="text-rose-700 dark:text-rose-300 flex items-center gap-1.5 flex-wrap">
                                  <X size={16} strokeWidth={3} />
                                  <span>
                                    Bạn đã chọn sai: <strong className="line-through">Phương án ({userChoice})</strong> — Đáp án đúng:{' '}
                                    <strong className="text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/70 px-1.5 py-0.5 rounded border border-emerald-300 dark:border-emerald-700">
                                      Phương án ({q.correctAnswer})
                                    </strong>
                                  </span>
                                </div>
                              )}
                              {isUnanswered && (
                                <div className="text-rose-700 dark:text-rose-300 flex items-center gap-1.5 flex-wrap">
                                  <AlertCircle size={16} />
                                  <span>
                                    Chưa chọn đáp án — Đáp án đúng:{' '}
                                    <strong className="text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/70 px-1.5 py-0.5 rounded border border-emerald-300 dark:border-emerald-700">
                                      Phương án ({q.correctAnswer})
                                    </strong>
                                  </span>
                                </div>
                              )}
                            </div>

                            {q.explanation ? (
                              <div className="flex items-start gap-2.5 text-slate-700 dark:text-slate-200 leading-relaxed bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 rounded-lg p-3">
                                <Lightbulb size={16} className="text-amber-500 mt-0.5 shrink-0" />
                                <div className="min-w-0 flex-1">
                                  <div className="font-extrabold text-amber-800 dark:text-amber-400 text-xs mb-1">
                                    Giải thích & Từ vựng / Hán tự:
                                  </div>
                                  <div className="kizuna-passage-html" dangerouslySetInnerHTML={{ __html: q.explanation }} />
                                </div>
                              </div>
                            ) : null}

                            {q.script ? (
                              <div className="flex items-start gap-2.5 text-slate-700 dark:text-slate-200 leading-relaxed bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 rounded-lg p-3">
                                <BookOpen size={16} className="text-teal-600 dark:text-teal-400 mt-0.5 shrink-0" />
                                <div className="min-w-0 flex-1">
                                  <div className="font-extrabold text-teal-800 dark:text-teal-400 text-xs mb-1">
                                    Phân tích từ vựng · Ngữ pháp & Dịch câu:
                                  </div>
                                  <div className="kizuna-passage-html whitespace-pre-wrap" dangerouslySetInnerHTML={{ __html: q.script }} />
                                </div>
                              </div>
                            ) : null}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* 5. THANH ĐIỀU HƯỚNG / NỘP BÀI CUỐI TRANG */}
        {!isSubmitted ? (
          examMode === 'exam' ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex justify-between items-center flex-wrap gap-4 shadow-xs">
              <div>
                <div className="text-base font-extrabold text-slate-900 dark:text-white">
                  Đã hoàn thành các câu hỏi của đề thi?
                </div>
                <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Đã trả lời: <strong className="text-rose-600 dark:text-rose-400">{answeredCount}</strong> / {totalQuestionsCount} câu ({progressPercent}%)
                  {countUnansweredQuestions() > 0 && (
                    <span className="text-rose-600 dark:text-rose-400 ml-2 font-bold">
                      (Còn {countUnansweredQuestions()} câu chưa làm)
                    </span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleSubmitExam}
                className="px-6 py-3 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-extrabold text-sm flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
              >
                <CheckCircle2 size={18} /> Nộp bài chấm điểm
              </button>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-teal-200 dark:border-teal-800/70 border-l-4 border-l-teal-600 p-5 flex justify-between items-center flex-wrap gap-4 shadow-xs">
              <div>
                <div className="text-base font-extrabold text-slate-900 dark:text-white">
                  Chế độ Luyện tập · Đáp án hiển thị ngay sau khi chọn
                </div>
                <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                  Đã làm: <strong className="text-teal-700 dark:text-teal-400">{answeredCount}</strong> / {totalQuestionsCount} câu ·{' '}
                  <strong className="text-emerald-700 dark:text-emerald-400">Đúng {liveCorrectCount}</strong> ·{' '}
                  <strong className="text-rose-600 dark:text-rose-400">Sai {liveWrongCount}</strong>
                </div>
              </div>

              <div className="flex gap-2.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => handleResetExam('practice')}
                  className="px-4 py-2.5 bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 text-white rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer transition-colors"
                >
                  <RotateCcw size={15} /> Làm lại từ đầu
                </button>
                {answeredCount > 0 && (
                  <button
                    type="button"
                    onClick={() => executeSubmission(false)}
                    className="px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-extrabold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <CheckCircle2 size={16} /> Tổng kết & Lưu kết quả
                  </button>
                )}
              </div>
            </div>
          )
        ) : (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex justify-between items-center flex-wrap gap-4 shadow-xs">
            <div>
              <div className="text-base font-extrabold text-slate-900 dark:text-white">
                Bạn đã xem lại xong kết quả bài thi!
              </div>
              <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
                Đạt{' '}
                <strong className={scoreResult?.isPassed ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
                  {scoreResult?.correct} / {scoreResult?.total}
                </strong>{' '}
                câu đúng ({scoreResult?.percentage}%)
              </div>
            </div>

            <div className="flex gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => handleResetExam()}
                className="px-4 py-2.5 bg-slate-800 dark:bg-slate-700 hover:bg-rose-600 text-white rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <RotateCcw size={15} /> Làm lại đề này
              </button>
              <button
                type="button"
                onClick={handleExitExam}
                className="px-4 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-xl font-bold text-xs sm:text-sm flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ChevronLeft size={15} /> Trở về danh mục
              </button>
            </div>
          </div>
        )}

        <ExamConfirmModals
          examLabel={activeExam.label}
          examLevel={activeExam.level}
          showSubmitModal={showSubmitModal}
          showExitModal={showExitModal}
          answeredCount={answeredCount}
          unansweredCount={countUnansweredQuestions()}
          totalQuestionsCount={totalQuestionsCount}
          secondsRemaining={secondsRemaining}
          onCancelSubmit={handleCancelSubmit}
          onConfirmSubmit={handleConfirmSubmit}
          onCancelExit={() => setShowExitModal(false)}
          onConfirmExit={performExit}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="max-w-6xl mx-auto">
        <div className="inline-flex rounded-2xl bg-white dark:bg-slate-900 p-1.5 border border-slate-200 dark:border-slate-800 shadow-2xs gap-1">
          <button
            type="button"
            onClick={() => setCatalogSection('JLPT')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold cursor-pointer transition-all flex items-center gap-1.5 ${
              catalogSection === 'JLPT'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-slate-800 hover:text-rose-700'
            }`}
          >
            <Headphones size={15} />
            <span>Đề thi JLPT & Choukai</span>
          </button>
          <button
            type="button"
            onClick={() => setCatalogSection('ARENA')}
            className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold cursor-pointer transition-all flex items-center gap-1.5 ${
              catalogSection === 'ARENA'
                ? 'bg-rose-600 text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-rose-50 dark:hover:bg-slate-800 hover:text-rose-700'
            }`}
          >
            <Target size={15} />
            <span>Phòng Ôn Tập Cộng Đồng</span>
          </button>
        </div>
      </div>

      {catalogSection === 'ARENA' ? (
        <CommunityArenaView />
      ) : (
        <ExamCatalogView
          catalogTotalExams={catalogTotalExams}
          levelFilter={levelFilter}
          searchQuery={searchQuery}
          filteredExams={filteredExams}
          examResults={examResults}
          loading={loading}
          loadingExamDetail={loadingExamDetail}
          loadErrorMsg={loadErrorMsg}
          onChangeLevelFilter={setLevelFilter}
          onChangeSearchQuery={setSearchQuery}
          onStartExam={handleStartExam}
          onClearError={() => setLoadErrorMsg(null)}
        />
      )}
    </div>
  );
};
