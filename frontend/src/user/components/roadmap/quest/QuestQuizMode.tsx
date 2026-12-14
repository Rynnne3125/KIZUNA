import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Shield, Volume2 } from 'lucide-react';
import { Milestone } from '../../../types/kizuna';
import { buildActiveQuizItems, buildGatekeeperQuestions } from './questHelpers';
import { SrsCardItem } from './questTypes';
import { QuestRoundSummary } from './QuestRoundSummary';

interface QuestQuizModeProps {
  milestone: Milestone;
  questData?: any;
  displayVocabList: SrsCardItem[];
  vocabList: any[];
  questSaved: boolean;
  onAutoSaveQuest: () => Promise<void>;
  onSpeakJapanese: (text: string) => void;
  onBack: () => void;
}

export const QuestQuizMode: React.FC<QuestQuizModeProps> = ({
  milestone,
  questData,
  displayVocabList,
  vocabList,
  questSaved,
  onAutoSaveQuest,
  onSpeakJapanese,
  onBack
}) => {
  const [quizAttemptSeed, setQuizAttemptSeed] = useState(0);
  const [quizRoundSeed, setQuizRoundSeed] = useState(0);
  const [quizStudyIndices, setQuizStudyIndices] = useState<number[] | null>(null);
  const [masteredQuizIds, setMasteredQuizIds] = useState<Set<number>>(new Set());

  const gatekeeperQuestions = useMemo(
    () =>
      buildGatekeeperQuestions(
        questData?.quizQuestions,
        milestone.gatekeeperQuiz,
        displayVocabList,
        vocabList,
        quizAttemptSeed
      ),
    [questData?.quizQuestions, milestone.gatekeeperQuiz, displayVocabList, vocabList, quizAttemptSeed]
  );

  const activeQuizItems = useMemo(
    () => buildActiveQuizItems(gatekeeperQuestions, quizStudyIndices, quizRoundSeed),
    [gatekeeperQuestions, quizStudyIndices, quizRoundSeed]
  );

  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [quizAnswered, setQuizAnswered] = useState(false);
  const [quizFinished, setQuizFinished] = useState(false);
  const [quizCountdown, setQuizCountdown] = useState<number | null>(null);

  const handleFinishQuizRound = useCallback(
    (overrideMastered?: Set<number>) => {
      setQuizCountdown(null);
      setQuizFinished(true);
      const masteredSet = overrideMastered || masteredQuizIds;
      if (gatekeeperQuestions.length > 0 && masteredSet.size >= gatekeeperQuestions.length) {
        void onAutoSaveQuest();
      }
    },
    [masteredQuizIds, gatekeeperQuestions.length, onAutoSaveQuest]
  );

  const handleNextQuizQuestion = useCallback(
    (overrideMastered?: Set<number>) => {
      setQuizCountdown(null);
      if (quizIndex < activeQuizItems.length - 1) {
        setQuizIndex(prev => prev + 1);
        setSelectedAnswer(null);
        setQuizAnswered(false);
      } else {
        handleFinishQuizRound(overrideMastered);
      }
    },
    [quizIndex, activeQuizItems.length, handleFinishQuizRound]
  );

  const handleSelectQuizOption = (opt: string) => {
    if (quizAnswered || !activeQuizItems[quizIndex]) return;
    const currentQ = activeQuizItems[quizIndex];
    setSelectedAnswer(opt);
    setQuizAnswered(true);
    const nextMastered = new Set(masteredQuizIds);
    if (opt === currentQ.correctAnswer) {
      nextMastered.add(currentQ.origIdx);
    } else {
      nextMastered.delete(currentQ.origIdx);
    }
    setMasteredQuizIds(nextMastered);
    setQuizCountdown(5);
  };

  useEffect(() => {
    if (!quizAnswered || quizFinished || quizCountdown === null) return;
    if (quizCountdown <= 0) {
      handleNextQuizQuestion();
      return;
    }
    const timer = setTimeout(() => {
      setQuizCountdown(prev => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => clearTimeout(timer);
  }, [quizAnswered, quizFinished, quizCountdown, handleNextQuizQuestion]);

  const handleRetryQuiz = () => {
    setQuizStudyIndices(null);
    setMasteredQuizIds(new Set());
    setQuizAttemptSeed(s => s + 1);
    setQuizRoundSeed(s => s + 1);
    setQuizIndex(0);
    setSelectedAnswer(null);
    setQuizAnswered(false);
    setQuizFinished(false);
    setQuizCountdown(null);
  };

  const handleRetryQuizWrong = () => {
    const remaining = gatekeeperQuestions.map((_, i) => i).filter(i => !masteredQuizIds.has(i));
    if (remaining.length === 0) {
      handleRetryQuiz();
      return;
    }
    setQuizStudyIndices(remaining);
    setQuizRoundSeed(s => s + 1);
    setQuizIndex(0);
    setSelectedAnswer(null);
    setQuizAnswered(false);
    setQuizFinished(false);
    setQuizCountdown(null);
  };

  const totalQ = gatekeeperQuestions.length;
  const wrongCount = Math.max(0, totalQ - masteredQuizIds.size);
  const fullPass = totalQ > 0 && masteredQuizIds.size >= totalQ;

  return (
    <div
      className="roadmap-runner-card"
      style={{
        backgroundColor: '#ffffff',
        borderRadius: 16,
        padding: '24px 28px',
        border: '1px solid #e2e8f0',
        boxShadow: 'var(--shadow-sm)'
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 18,
          flexWrap: 'wrap',
          gap: 10
        }}
      >
        <h3
          className="roadmap-runner-title"
          style={{ fontSize: 17, fontWeight: 900, color: '#0f172a', margin: 0, display: 'flex', alignItems: 'center', gap: 6 }}
        >
          <Shield size={18} style={{ color: '#047857' }} />
          <span>Cổng Phản Xạ 100%</span>
        </h3>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span className="roadmap-runner-title" style={{ fontSize: 13.5, fontWeight: 800, color: '#0f172a' }}>
            Câu {quizIndex + 1}/{activeQuizItems.length || 1} • Đạt:{' '}
            <b style={{ color: '#16a34a' }}>
              {masteredQuizIds.size}/{gatekeeperQuestions.length}
            </b>
          </span>
          {!quizFinished && activeQuizItems.length > 0 && (
            <button
              type="button"
              onClick={() => handleFinishQuizRound()}
              className="roadmap-btn-back"
              style={{
                padding: '4px 10px',
                borderRadius: 8,
                border: '1px solid #cbd5e1',
                backgroundColor: '#f8fafc',
                color: '#334155',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              Tổng kết lượt
            </button>
          )}
        </div>
      </div>

      {!quizFinished ? (
        activeQuizItems[quizIndex] ? (
          <div>
            <div
              className="roadmap-gatekeeper-wordbox"
              style={{
                backgroundColor: '#f8fafc',
                padding: '24px 20px',
                borderRadius: 12,
                border: '1px solid #e2e8f0',
                textAlign: 'center',
                marginBottom: 20
              }}
            >
              <div className="roadmap-gatekeeper-reading" style={{ fontSize: 13.5, color: '#64748b', fontWeight: 700, marginBottom: 4 }}>
                {activeQuizItems[quizIndex].reading}
              </div>
              <div className="roadmap-gatekeeper-word" style={{ fontSize: 30, fontWeight: 900, color: '#0f172a', marginBottom: 8 }}>
                {activeQuizItems[quizIndex].word}
              </div>
              <button
                onClick={() => onSpeakJapanese(activeQuizItems[quizIndex].word)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#3b82f6',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 13,
                  fontWeight: 700
                }}
              >
                <Volume2 size={16} /> Nghe phát âm
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12, marginBottom: 18 }}>
              {activeQuizItems[quizIndex].options.map((opt: string, i: number) => {
                const isCorrect = opt === activeQuizItems[quizIndex].correctAnswer;
                const isChosen = opt === selectedAnswer;

                let bg = '#ffffff';
                let border = '1.5px solid #cbd5e1';
                let color = '#1e293b';

                if (quizAnswered) {
                  if (isCorrect) {
                    bg = '#ecfdf5';
                    border = '2px solid #10b981';
                    color = '#065f46';
                  } else if (isChosen && !isCorrect) {
                    bg = '#fff1f2';
                    border = '2px solid #f43f5e';
                    color = '#9f1239';
                  }
                }

                return (
                  <div
                    key={i}
                    onClick={() => handleSelectQuizOption(opt)}
                    className={`roadmap-gatekeeper-option ${quizAnswered && isCorrect ? 'is-correct' : ''} ${quizAnswered && isChosen && !isCorrect ? 'is-wrong' : ''}`}
                    style={{
                      padding: '16px 20px',
                      borderRadius: 10,
                      backgroundColor: bg,
                      border,
                      color,
                      fontSize: 14.5,
                      fontWeight: 700,
                      cursor: quizAnswered ? 'default' : 'pointer',
                      transition: 'all 0.15s'
                    }}
                  >
                    <span style={{ marginRight: 8, color: '#64748b' }}>{String.fromCharCode(65 + i)}.</span>
                    {opt}
                  </div>
                );
              })}
            </div>

            {quizAnswered && (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <span
                  className="roadmap-runner-muted"
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    color: selectedAnswer === activeQuizItems[quizIndex].correctAnswer ? '#16a34a' : '#dc2626'
                  }}
                >
                  {selectedAnswer === activeQuizItems[quizIndex].correctAnswer
                    ? `✓ Chính xác (${quizCountdown ?? 0}s)`
                    : `✕ Đúng là: "${activeQuizItems[quizIndex].correctAnswer}" (${quizCountdown ?? 0}s)`}
                </span>
                <button
                  onClick={() => handleNextQuizQuestion()}
                  className="roadmap-btn-next"
                  style={{
                    padding: '9px 20px',
                    backgroundColor: '#0f172a',
                    color: '#ffffff',
                    borderRadius: 8,
                    fontWeight: 800,
                    fontSize: 13.5,
                    border: 'none',
                    cursor: 'pointer'
                  }}
                >
                  {quizIndex < activeQuizItems.length - 1 ? 'Chuyển ngay ➔' : 'Xem kết quả ➔'}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="roadmap-runner-muted" style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>
            Đang nạp câu hỏi...
          </div>
        )
      ) : (
        <QuestRoundSummary
          fullPass={fullPass}
          questSaved={questSaved}
          passTitle="Đạt 100% Quest 2!"
          reviewTitle="Tổng kết lượt trắc nghiệm"
          passSubtitle="Đã tự động lưu và mở khóa Quest 3."
          reviewSubtitle="Đạt 100% để mở khóa Quest 3."
          correctLabel="正解 · ĐÃ ĐÚNG"
          correctCount={masteredQuizIds.size}
          wrongLabel="復習 · CẦN ÔN"
          wrongCount={wrongCount}
          retryWrongLabel={`Ôn lại các câu sai (${wrongCount} câu)`}
          retryAllLabel={`Làm lại tất cả (${totalQ} câu)`}
          retryAllIcon="refresh"
          onRetryWrong={handleRetryQuizWrong}
          onRetryAll={handleRetryQuiz}
          onBack={onBack}
        />
      )}
    </div>
  );
};
