import React, { useCallback, useEffect, useRef, useState } from 'react';
import { saveReviewMistakes } from '../../services/offlineReviewHistory';
import { 
  Sparkles, 
  CheckCircle2, 
  ArrowRight, 
  Award, 
  Compass, 
  Check, 
  X, 
  ChevronRight, 
  Brain, 
  ShieldCheck, 
  GraduationCap, 
  MapPin, 
  ArrowLeft,
  Clock,
  LogOut
} from 'lucide-react';
import { 
  SCREENING_QUESTIONS, 
  ScreeningAnswer, 
  DiagnosticQuestion,
  JLPT_LEVELS,
  PlacementLevel,
  PLACEMENT_PASS_RATE
} from '../../data/placementQuestionBank';
import { 
  formatPlacementStageTitle,
  getPassedPlacementLevels,
  getPlacementLearningLevel,
  placementService,
  PlacementAssessmentResult 
} from '../../services/placementService';
import { User } from '../../types/auth';
import { PLACEMENT_CONFIDENCE_LABELS } from '../../services/placementAssessmentApi';
import { PlacementStudySurvey } from './PlacementStudySurvey';

interface AiPlacementModalProps {
  isOpen: boolean;
  fullscreen?: boolean;
  mandatory?: boolean;
  onClose: () => void;
  onLogout?: () => void;
  user: User | null;
  onAssessmentComplete: (result: PlacementAssessmentResult) => void;
  onNavigateToRoadmap?: () => void;
}

type ModalStep = 'SCREENING' | 'QUIZ' | 'EVALUATING' | 'RESULT';
const AUTO_ADVANCE_SECONDS = 5;

export const AiPlacementModal: React.FC<AiPlacementModalProps> = ({
  isOpen,
  fullscreen = false,
  mandatory = false,
  onClose,
  onLogout,
  user,
  onAssessmentComplete,
  onNavigateToRoadmap
}) => {
  const [currentStep, setCurrentStep] = useState<ModalStep>('SCREENING');
  const [screeningSubStep, setScreeningSubStep] = useState<number>(1);

  const [skipQuiz, setSkipQuiz] = useState(false);
  const [screening, setScreening] = useState<Omit<ScreeningAnswer, 'goal' | 'weeklyHours'> & { goal: ScreeningAnswer['goal'] | null; weeklyHours: ScreeningAnswer['weeklyHours'] | '' }>({
    studyBackground: 'never',
    certificate: 'none',
    goal: null,
    weeklyHours: ''
  });

  // Bộ đề theo cấp JLPT
  const [activeSetId, setActiveSetId] = useState<number>(1);
  const [activeStageLevel, setActiveStageLevel] = useState<PlacementLevel>('N5');
  const [questionsPool, setQuestionsPool] = useState<DiagnosticQuestion[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(0);
  const [userAnswers, setUserAnswers] = useState<Record<string, string>>({});
  const [selectedOption, setSelectedOption] = useState<'A' | 'B' | 'C' | 'D' | null>(null);
  const [showAnswerFeedback, setShowAnswerFeedback] = useState<boolean>(false);
  const [autoAdvanceSeconds, setAutoAdvanceSeconds] = useState<number | null>(null);
  const [testedQuestionsHistory, setTestedQuestionsHistory] = useState<DiagnosticQuestion[]>([]);

  const [assessmentResult, setAssessmentResult] = useState<PlacementAssessmentResult | null>(null);
  const [syncPending, setSyncPending] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [roadmapError, setRoadmapError] = useState<string | null>(null);
  const handleNextQuestionRef = useRef<() => Promise<void>>(async () => {});

  const startQuiz = () => {
    const startLevel = JLPT_LEVELS[0];
    const chosenSetId = placementService.pickRandomSetId();
    setActiveSetId(chosenSetId);
    setActiveStageLevel(startLevel);

    const initialQuestions = placementService.getQuestionsForLevel(startLevel, chosenSetId);
    setQuestionsPool(initialQuestions);
    setCurrentQuestionIndex(0);
    setUserAnswers({});
    setSelectedOption(null);
    setShowAnswerFeedback(false);
    setTestedQuestionsHistory(initialQuestions);
    setCurrentStep('QUIZ');
  };

  const handleGoalSubmit = () => {
    if (!screening.goal || isSaving) return;
    if (!skipQuiz) {
      startQuiz();
      return;
    }

    setTestedQuestionsHistory([]);
    setUserAnswers({});
    void finishAssessment([], {});
  };

  const handleSelectOption = (key: 'A' | 'B' | 'C' | 'D') => {
    if (showAnswerFeedback) return;
    setSelectedOption(key);
  };

  const handleConfirmAnswer = () => {
    if (!selectedOption) return;
    const currentQ = questionsPool[currentQuestionIndex];
    if (!currentQ) return;

    setUserAnswers(prev => ({ ...prev, [currentQ.id]: selectedOption }));
    setShowAnswerFeedback(true);
  };

  // Chuyển sang câu hỏi tiếp theo hoặc kết thúc chặng
  const handleNextQuestion = useCallback(async () => {
    setAutoAdvanceSeconds(null);
    setShowAnswerFeedback(false);
    setSelectedOption(null);

    if (currentQuestionIndex + 1 < questionsPool.length) {
      setCurrentQuestionIndex(prev => prev + 1);
      return;
    }

    const currentStageQuestions = questionsPool;
    let correctInStage = 0;
    currentStageQuestions.forEach(q => {
      if (userAnswers[q.id] === q.correctAnswer) {
        correctInStage += 1;
      }
    });

    const stagePassRate = correctInStage / currentStageQuestions.length;

    const nextLevel = JLPT_LEVELS[JLPT_LEVELS.indexOf(activeStageLevel) + 1];
    if (nextLevel && stagePassRate >= PLACEMENT_PASS_RATE) {
      const nextLevelQuestions = placementService.getQuestionsForLevel(nextLevel, activeSetId);
      setActiveStageLevel(nextLevel);
      setQuestionsPool(nextLevelQuestions);
      setCurrentQuestionIndex(0);
      setTestedQuestionsHistory(prev => [...prev, ...nextLevelQuestions]);
      return;
    }

    await finishAssessment();
  }, [currentQuestionIndex, questionsPool, userAnswers, activeStageLevel, activeSetId]);

  handleNextQuestionRef.current = handleNextQuestion;

  useEffect(() => {
    if (!isOpen || currentStep !== 'QUIZ' || !showAnswerFeedback) {
      setAutoAdvanceSeconds(null);
      return;
    }
    setAutoAdvanceSeconds(AUTO_ADVANCE_SECONDS);
    let remaining = AUTO_ADVANCE_SECONDS;
    const timer = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearInterval(timer);
        setAutoAdvanceSeconds(0);
        void handleNextQuestionRef.current();
      } else {
        setAutoAdvanceSeconds(remaining);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isOpen, currentStep, showAnswerFeedback, currentQuestionIndex, activeStageLevel]);

  const finishAssessment = async (
    questions = testedQuestionsHistory,
    answers = userAnswers,
    setId = activeSetId
  ) => {
    const { goal, weeklyHours } = screening;
    if (!user || !goal || !weeklyHours) return;
    setCurrentStep('EVALUATING');
    setIsSaving(true);
    setRoadmapError(null);

    try {
      const result = await placementService.evaluatePlacement(user.id, { ...screening, goal, weeklyHours }, answers, questions, setId);
      const saved = await placementService.savePlacementResult(result);
      saveReviewMistakes(user.id, questions, answers);
      setAssessmentResult(saved.result);
      setSyncPending(saved.status === 'pending');
      setCurrentStep('RESULT');
      onAssessmentComplete(saved.result);
    } catch (error) {
      console.error('Lỗi khi lưu kết quả xếp lớp:', error);
      setRoadmapError(error instanceof Error && error.message.startsWith('Cần tải lộ trình')
        ? error.message
        : 'Chưa lưu được kết quả. Vui lòng thử lại.');
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  const passedLevels = assessmentResult ? getPassedPlacementLevels(assessmentResult) : [];
  const surveySteps = skipQuiz ? 3 : 4;
  const displayedSurveyStep = skipQuiz && screeningSubStep > 2 ? screeningSubStep - 1 : screeningSubStep;
  const showCloseButton = !mandatory || currentStep === 'RESULT';

  return (
    <div role="dialog" aria-modal="true" aria-label="Bài trắc nghiệm trình độ"
      className={`fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-4 sm:p-6 ${
        fullscreen
          ? 'bg-[#f7f9f6] kanji-paper-bg dark:bg-slate-950'
          : 'bg-slate-900/70 backdrop-blur-sm'
      }`}>
      <div className="relative mx-auto my-auto w-full max-w-2xl overflow-hidden rounded-3xl border border-emerald-100 bg-white shadow-2xl shadow-emerald-950/10 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/40">
        <header className="flex items-center justify-between gap-3 border-b border-emerald-100 bg-emerald-50/50 px-6 py-4 dark:border-slate-800 dark:bg-slate-800/50 sm:px-8">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white font-black text-sm">
              絆
            </span>
            <h1 className="truncate text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
              Bài trắc nghiệm trình độ
            </h1>
          </div>
          {mandatory && currentStep !== 'RESULT' && onLogout ? (
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Đăng xuất</span>
            </button>
          ) : showCloseButton ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng bài trắc nghiệm"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition-all hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          ) : null}
        </header>

        {/* ========================================================
            BƯỚC 1: KHẢO SÁT TIỀN TRẮC NGHIỆM (SCREENING SURVEY)
        ======================================================== */}
        {currentStep === 'SCREENING' && (
          <div className="p-6 sm:p-8">
            <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 font-bold text-xs uppercase tracking-wider mb-2">
              <Compass className="w-4 h-4" />
              <span>Khảo Sát Định Hướng Học Viên • Bước {displayedSurveyStep}/{surveySteps}</span>
            </div>
            
            <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full mb-6 overflow-hidden">
              <div 
                className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                style={{ width: `${(displayedSurveyStep / surveySteps) * 100}%` }}
              />
            </div>

            {screeningSubStep === 1 && (
              <div className="space-y-4">
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                  {SCREENING_QUESTIONS.background.title}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {SCREENING_QUESTIONS.background.subtitle}
                </p>

                <div className="grid grid-cols-1 gap-3 pt-2">
                  {SCREENING_QUESTIONS.background.options.map((opt) => {
                    const isSelected = screening.studyBackground === opt.value;
                    return (
                      <div
                        key={opt.value}
                        onClick={() => setScreening(prev => ({ ...prev, studyBackground: opt.value }))}
                        className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-start gap-4 ${
                          isSelected 
                            ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/40 shadow-xs' 
                            : 'border-slate-100 hover:border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className={`w-5 h-5 rounded-full border-2 mt-0.5 flex items-center justify-center shrink-0 ${
                          isSelected ? 'border-emerald-600 bg-emerald-600' : 'border-slate-300 dark:border-slate-600'
                        }`}>
                          {isSelected && <Check className="w-3.5 h-3.5 text-white stroke-[3]" />}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="font-bold text-slate-800 dark:text-slate-100 text-sm sm:text-base">
                              {opt.label}
                            </span>
                            <span className="text-[11px] px-2 py-0.5 rounded-md font-semibold bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                              {opt.badge}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{opt.desc}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {screening.studyBackground === 'never' && (
                  <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800 rounded-2xl p-4 flex items-center justify-between gap-3 text-xs sm:text-sm text-amber-900 dark:text-amber-200">
                    <div className="flex items-center gap-2">
                      <GraduationCap className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
                      <span>Bạn chưa từng học bảng chữ cái? Có thể vào thẳng bài học Mốc 1 mà không cần thi.</span>
                    </div>
                    <button
                      onClick={() => {
                        setSkipQuiz(true);
                        setScreeningSubStep(3);
                      }}
                      className="shrink-0 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-xs transition-all cursor-pointer"
                    >
                      Chọn mục tiêu
                    </button>
                  </div>
                )}

                <div className="flex justify-end pt-4">
                  <button
                    onClick={() => {
                      setSkipQuiz(false);
                      setScreeningSubStep(2);
                    }}
                    className="flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl text-sm transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
                  >
                    <span>Tiếp tục</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {screeningSubStep === 2 && (
              <div className="space-y-4">
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                  {SCREENING_QUESTIONS.certificate.title}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {SCREENING_QUESTIONS.certificate.subtitle}
                </p>

                <div className="grid grid-cols-1 gap-3 pt-2">
                  {SCREENING_QUESTIONS.certificate.options.map((opt) => {
                    const isSelected = screening.certificate === opt.value;
                    return (
                      <div
                        key={opt.value}
                        onClick={() => setScreening(prev => ({ ...prev, certificate: opt.value }))}
                        className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-start gap-4 ${
                          isSelected 
                            ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/40 shadow-xs' 
                            : 'border-slate-100 hover:border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className={`w-5 h-5 rounded-full border-2 mt-0.5 flex items-center justify-center shrink-0 ${
                          isSelected ? 'border-emerald-600 bg-emerald-600' : 'border-slate-300 dark:border-slate-600'
                        }`}>
                          {isSelected && <Check className="w-3.5 h-3.5 text-white stroke-[3]" />}
                        </div>
                        <div className="flex-1">
                          <span className="font-bold text-slate-800 dark:text-slate-100 text-sm sm:text-base block">
                            {opt.label}
                          </span>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{opt.desc}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-4">
                  <button
                    onClick={() => setScreeningSubStep(1)}
                    className="flex items-center gap-1.5 px-4 py-2.5 text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white font-bold text-sm cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Quay lại</span>
                  </button>
                  <button
                    onClick={() => setScreeningSubStep(3)}
                    className="flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl text-sm transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
                  >
                    <span>Tiếp tục</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {screeningSubStep === 3 && (
              <PlacementStudySurvey weeklyHours={screening.weeklyHours} studyRecency={screening.studyRecency}
                onHoursChange={weeklyHours => setScreening(prev => ({ ...prev, weeklyHours }))}
                onRecencyChange={studyRecency => setScreening(prev => ({ ...prev, studyRecency }))}
                beginner={skipQuiz} onBack={() => setScreeningSubStep(skipQuiz ? 1 : 2)}
                onNext={() => setScreeningSubStep(4)} />
            )}

            {screeningSubStep === 4 && (
              <div className="space-y-4">
                <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
                  {SCREENING_QUESTIONS.goal.title}
                </h2>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  {SCREENING_QUESTIONS.goal.subtitle}
                </p>

                <div className="grid grid-cols-1 gap-3 pt-2">
                  {SCREENING_QUESTIONS.goal.options.map((opt) => {
                    const isSelected = screening.goal === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setScreening(prev => ({ ...prev, goal: opt.value }))}
                        className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-start gap-4 text-left ${
                          isSelected 
                            ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/40 shadow-xs' 
                            : 'border-slate-100 hover:border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className={`w-5 h-5 rounded-full border-2 mt-0.5 flex items-center justify-center shrink-0 ${
                          isSelected ? 'border-emerald-600 bg-emerald-600' : 'border-slate-300 dark:border-slate-600'
                        }`}>
                          {isSelected && <Check className="w-3.5 h-3.5 text-white stroke-[3]" />}
                        </div>
                        <div className="flex-1">
                          <span className="font-bold text-slate-800 dark:text-slate-100 text-sm sm:text-base block">
                            {opt.label}
                          </span>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{opt.desc}</p>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-4">
                  <button
                    onClick={() => setScreeningSubStep(3)}
                    className="flex items-center gap-1.5 px-4 py-2.5 text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white font-bold text-sm cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Quay lại</span>
                  </button>
                  <button
                    disabled={!screening.goal || isSaving}
                    onClick={handleGoalSubmit}
                    className="flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-2xl text-sm transition-all shadow-md shadow-emerald-600/20 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>{skipQuiz ? 'Bắt đầu học N5' : 'Bắt đầu bài trắc nghiệm'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================
            BƯỚC 2: BÀI TRẮC NGHIỆM THÍCH ỨNG (ADAPTIVE QUIZ)
        ======================================================== */}
        {currentStep === 'QUIZ' && questionsPool[currentQuestionIndex] && (
          <div className="p-6 sm:p-8">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <div className="inline-flex items-center gap-2 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 px-3 py-1 rounded-full text-xs font-bold">
                <Brain className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Cấp độ {activeStageLevel}</span>
              </div>
              <div className="text-xs font-extrabold text-slate-500 dark:text-slate-400">
                Câu {currentQuestionIndex + 1} / {questionsPool.length}
              </div>
            </div>

            <div className="w-full h-2 bg-slate-100 dark:bg-slate-800 rounded-full mb-6 overflow-hidden">
              <div 
                className="h-full bg-emerald-600 rounded-full transition-all duration-300"
                style={{ width: `${((currentQuestionIndex + 1) / questionsPool.length) * 100}%` }}
              />
            </div>

            {(() => {
              const question = questionsPool[currentQuestionIndex];
              const [instruction, ...contextLines] = question.question.split('\n');
              const context = question.contextJp ?? contextLines.join('\n');

              return (
                <div className="mb-6 space-y-3 text-center">
                  <h3 className="text-base sm:text-lg font-bold text-emerald-700 dark:text-emerald-400">{instruction}</h3>
                  {context && (
                    <div lang="ja" className="font-jp-sans whitespace-pre-line p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/90 dark:border-slate-700 text-lg sm:text-2xl font-bold text-slate-900 dark:text-white leading-relaxed">
                      {context}
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="space-y-3 mb-6">
              {questionsPool[currentQuestionIndex].options.map((opt) => {
                const isSelected = selectedOption === opt.key;
                const isCorrect = questionsPool[currentQuestionIndex].correctAnswer === opt.key;
                
                let btnStyle = 'border-slate-200 hover:border-emerald-300 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-100 dark:hover:border-emerald-500';
                if (showAnswerFeedback) {
                  if (isCorrect) {
                    btnStyle = 'border-emerald-500 bg-emerald-50 text-emerald-900 font-bold dark:bg-emerald-950/60 dark:text-emerald-200';
                  } else if (isSelected && !isCorrect) {
                    btnStyle = 'border-rose-400 bg-rose-50 text-rose-900 dark:bg-rose-950/50 dark:text-rose-200';
                  } else {
                    btnStyle = 'border-slate-100 bg-slate-50 text-slate-400 opacity-60 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500';
                  }
                } else if (isSelected) {
                  btnStyle = 'border-emerald-600 bg-emerald-50/70 text-emerald-900 font-bold shadow-xs dark:border-emerald-500 dark:bg-emerald-950/50 dark:text-emerald-100';
                }

                return (
                  <button
                    key={opt.key}
                    disabled={showAnswerFeedback}
                    onClick={() => handleSelectOption(opt.key)}
                    className={`w-full p-4 rounded-2xl border-2 text-left transition-all flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default ${btnStyle}`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={`w-7 h-7 rounded-xl flex items-center justify-center font-bold text-xs shrink-0 ${
                        isSelected 
                          ? 'bg-emerald-600 text-white' 
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                      }`}>
                        {opt.key}
                      </span>
                      <span className="text-sm sm:text-base">{opt.text}</span>
                    </div>

                    {showAnswerFeedback && isCorrect && (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>

            {showAnswerFeedback && (
              <div className="bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-2xl p-4 mb-6 text-xs sm:text-sm text-slate-700 dark:text-slate-200 space-y-2.5">
                <div className="font-bold flex items-center justify-between gap-2 text-emerald-800 dark:text-emerald-300 flex-wrap">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>Giải thích đáp án</span>
                  </span>
                  {autoAdvanceSeconds !== null && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 dark:text-slate-400">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Tự chuyển sau {autoAdvanceSeconds}s</span>
                    </span>
                  )}
                </div>
                <p className="text-slate-600 dark:text-slate-300">
                  {questionsPool[currentQuestionIndex].explanationVi}
                </p>
                {autoAdvanceSeconds !== null && (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-1000 ease-linear"
                      style={{ width: `${(autoAdvanceSeconds / AUTO_ADVANCE_SECONDS) * 100}%` }}
                    />
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end">
              {!showAnswerFeedback ? (
                <button
                  disabled={!selectedOption}
                  onClick={handleConfirmAnswer}
                  className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 text-white font-bold rounded-2xl text-sm transition-all shadow-md shadow-emerald-600/20 cursor-pointer disabled:cursor-not-allowed"
                >
                  Kiểm tra đáp án
                </button>
              ) : (
                <button
                  onClick={() => void handleNextQuestion()}
                  className="flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl text-sm transition-all shadow-md shadow-emerald-600/20 cursor-pointer"
                >
                  <span>
                    {currentQuestionIndex + 1 < questionsPool.length ? 'Câu tiếp theo' : 'Hoàn thành chặng'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* ========================================================
            BƯỚC ĐANG ĐÁNH GIÁ VÀ CHỌN CHẶNG
        ======================================================== */}
        {currentStep === 'EVALUATING' && (
          <div className="p-12 text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-3xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center animate-pulse">
              <Brain className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">
              {roadmapError ? 'Chưa thể lưu lộ trình' : 'Đang chấm điểm và chọn chặng học…'}
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              {roadmapError ?? 'Đang đối chiếu kết quả với các chặng học trong cơ sở dữ liệu.'}
            </p>
            {roadmapError && (
              <button
                onClick={() => void finishAssessment()}
                disabled={isSaving}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-sm font-bold cursor-pointer"
              >
                Thử lại
              </button>
            )}
          </div>
        )}

        {/* ========================================================
            BƯỚC 3: KẾT QUẢ THẨM ĐỊNH VÀ CHẶNG HỌC (RESULT)
        ======================================================== */}
        {currentStep === 'RESULT' && assessmentResult && (
          <div className="p-6 sm:p-8 space-y-5">
            
            <div className="text-center bg-emerald-50/70 dark:bg-emerald-950/30 rounded-3xl p-6 border border-emerald-100 dark:border-emerald-900">
              <div className="inline-flex items-center gap-2 bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 px-3.5 py-1 rounded-full text-xs font-extrabold mb-3">
                <Award className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>{assessmentResult.answeredCount > 0 ? 'KẾT QUẢ XẾP LỚP' : 'LỘ TRÌNH NHẬP MÔN'}</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                {assessmentResult.levelTitle}
              </h2>
              {assessmentResult.answeredCount > 0 && (
                <div className="flex items-center justify-center gap-4 mt-3 text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300">
                  <span>Tỷ lệ chính xác: <strong className="text-emerald-700 dark:text-emerald-400 font-extrabold">{assessmentResult.percentage}%</strong></span>
                  <span>•</span>
                  <span>Đúng {assessmentResult.correctCount}/{assessmentResult.answeredCount} câu</span>
                </div>
              )}
              {assessmentResult.aiAssessment && (
                <p className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                  Độ phù hợp đề xuất: <strong className="text-slate-800 dark:text-slate-100">{PLACEMENT_CONFIDENCE_LABELS[assessmentResult.aiAssessment.confidence]}</strong>
                </p>
              )}
              {syncPending && (
                <p role="status" className="mt-2 text-sm text-amber-700 dark:text-amber-300">Đã lưu trên thiết bị, đang chờ đồng bộ.</p>
              )}
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/70 border border-emerald-200 dark:border-emerald-900 rounded-2xl p-4 flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <MapPin className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-xs text-emerald-700 dark:text-emerald-400 font-bold uppercase">
                    {assessmentResult.answeredCount > 0 ? 'Chặng học đề xuất' : 'Điểm bắt đầu'}
                  </div>
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                    {formatPlacementStageTitle(getPlacementLearningLevel(assessmentResult), assessmentResult.recommendedStageTitle)}
                  </div>
                  {assessmentResult.recommendedMilestoneTitle && (
                    <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">{assessmentResult.recommendedMilestoneTitle}</div>
                  )}
                </div>
              </div>
              {assessmentResult.answeredCount > 0 && (
                <span className="text-xs font-bold bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 px-3 py-1.5 rounded-full border border-emerald-200 dark:border-emerald-800">
                  {passedLevels.length > 0
                    ? `Đã mở ${passedLevels.join(', ')} & các chặng trước để ôn lại`
                    : 'Đã mở chặng này & các chặng trước để ôn lại'}
                </span>
              )}
            </div>

            <div className="flex items-center justify-between gap-3 pt-2 flex-wrap">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Bài đánh giá trình độ chỉ thực hiện 1 lần duy nhất cho mỗi tài khoản.
              </p>

              <button
                onClick={() => {
                  onClose();
                  if (onNavigateToRoadmap) onNavigateToRoadmap();
                }}
                className="flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-2xl text-xs sm:text-sm transition-all shadow-md shadow-emerald-600/20 cursor-pointer ml-auto"
              >
                <span>Vào học chặng tương ứng</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
