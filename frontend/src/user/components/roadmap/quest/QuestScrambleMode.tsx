import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Puzzle } from 'lucide-react';
import { buildScrambleSentences } from './questHelpers';
import { ActiveScrambleSentence, SrsCardItem } from './questTypes';
import { QuestRoundSummary } from './QuestRoundSummary';

interface QuestScrambleModeProps {
  questData?: any;
  grammarList: any[];
  displayVocabList: SrsCardItem[];
  questSaved: boolean;
  onAutoSaveQuest: () => Promise<void>;
  onBack: () => void;
}

export const QuestScrambleMode: React.FC<QuestScrambleModeProps> = ({
  questData,
  grammarList,
  displayVocabList,
  questSaved,
  onAutoSaveQuest,
  onBack
}) => {
  const [scrambleAttemptSeed, setScrambleAttemptSeed] = useState(0);
  const [scrambleStudyIndices, setScrambleStudyIndices] = useState<number[] | null>(null);
  const [masteredScrambleIds, setMasteredScrambleIds] = useState<Set<number>>(new Set());

  const allScrambleSentences = useMemo(
    () =>
      buildScrambleSentences(
        questData?.scrambleSentences,
        grammarList,
        displayVocabList,
        scrambleAttemptSeed
      ),
    [questData?.scrambleSentences, grammarList, displayVocabList, scrambleAttemptSeed]
  );

  const scrambleSentences = useMemo(() => {
    const idxs =
      scrambleStudyIndices && scrambleStudyIndices.length > 0
        ? scrambleStudyIndices
        : allScrambleSentences.map((_, i) => i);
    return idxs
      .map(origIdx => {
        const s = allScrambleSentences[origIdx];
        if (!s) return null;
        return { ...s, origIdx };
      })
      .filter((x): x is ActiveScrambleSentence => Boolean(x));
  }, [allScrambleSentences, scrambleStudyIndices]);

  const [scrambleIndex, setScrambleIndex] = useState(0);
  const [userTokens, setUserTokens] = useState<string[]>([]);
  const [scrambleChecked, setScrambleChecked] = useState(false);
  const [scramblePassed, setScramblePassed] = useState(false);
  const [scrambleFinished, setScrambleFinished] = useState(false);
  const [scrambleCountdown, setScrambleCountdown] = useState<number | null>(null);
  const [draggedTokenIndex, setDraggedTokenIndex] = useState<number | null>(null);

  const currentScramble = scrambleSentences[scrambleIndex];
  const scrambleCompletedCount = masteredScrambleIds.size;

  const handleDragStartToken = (e: React.DragEvent, index: number) => {
    setDraggedTokenIndex(index);
    e.dataTransfer.setData('text/plain', String(index));
  };

  const handleDropToTray = (e: React.DragEvent) => {
    e.preventDefault();
    if (draggedTokenIndex === null || scrambleChecked || !currentScramble) return;
    const token = currentScramble.tokens[draggedTokenIndex];
    setUserTokens(prev => [...prev, token]);
    setDraggedTokenIndex(null);
  };

  const handlePickToken = (tok: string) => {
    if (scrambleChecked) return;
    setUserTokens(prev => [...prev, tok]);
  };

  const handleRemoveToken = (idx: number) => {
    if (scrambleChecked) return;
    setUserTokens(prev => prev.filter((_, i) => i !== idx));
  };

  const handleFinishScrambleRound = useCallback(
    (overrideMastered?: Set<number>) => {
      setScrambleCountdown(null);
      setUserTokens([]);
      setScrambleChecked(false);
      setScramblePassed(false);
      setScrambleFinished(true);
      const masteredSet = overrideMastered || masteredScrambleIds;
      if (allScrambleSentences.length > 0 && masteredSet.size >= allScrambleSentences.length) {
        void onAutoSaveQuest();
      }
    },
    [masteredScrambleIds, allScrambleSentences.length, onAutoSaveQuest]
  );

  const handleNextScramble = useCallback(
    (overrideMastered?: Set<number>) => {
      setScrambleCountdown(null);
      setUserTokens([]);
      setScrambleChecked(false);
      setScramblePassed(false);
      if (scrambleIndex < scrambleSentences.length - 1) {
        setScrambleIndex(prev => prev + 1);
      } else {
        handleFinishScrambleRound(overrideMastered);
      }
    },
    [scrambleIndex, scrambleSentences.length, handleFinishScrambleRound]
  );

  const handleCheckScramble = () => {
    if (!currentScramble) return;
    const constructed = userTokens.join('');
    const targetClean = currentScramble.original.replace(/[。？！?!]+$/g, '').replace(/[\s\u3000]+/g, '');
    const userClean = constructed.replace(/[。？！?!]+$/g, '').replace(/[\s\u3000]+/g, '');

    const correct = userClean === targetClean;
    setScramblePassed(correct);
    setScrambleChecked(true);
    const nextMastered = new Set(masteredScrambleIds);
    if (correct) {
      nextMastered.add(currentScramble.origIdx);
    } else {
      nextMastered.delete(currentScramble.origIdx);
    }
    setMasteredScrambleIds(nextMastered);
    setScrambleCountdown(3);
  };

  useEffect(() => {
    if (!scrambleChecked || scrambleFinished || scrambleCountdown === null) return;
    if (scrambleCountdown <= 0) {
      handleNextScramble();
      return;
    }
    const timer = setTimeout(() => {
      setScrambleCountdown(prev => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => clearTimeout(timer);
  }, [scrambleChecked, scrambleFinished, scrambleCountdown, handleNextScramble]);

  const handleRetryScrambleAll = () => {
    setScrambleStudyIndices(null);
    setMasteredScrambleIds(new Set());
    setScrambleAttemptSeed(s => s + 1);
    setScrambleIndex(0);
    setUserTokens([]);
    setScrambleChecked(false);
    setScramblePassed(false);
    setScrambleFinished(false);
    setScrambleCountdown(null);
  };

  const handleRetryScrambleWrong = () => {
    const failedIdx = allScrambleSentences.map((_, i) => i).filter(i => !masteredScrambleIds.has(i));
    if (failedIdx.length === 0) {
      handleRetryScrambleAll();
      return;
    }
    setScrambleStudyIndices(failedIdx);
    setScrambleIndex(0);
    setUserTokens([]);
    setScrambleChecked(false);
    setScramblePassed(false);
    setScrambleFinished(false);
    setScrambleCountdown(null);
  };

  const totalS = allScrambleSentences.length;
  const wrongS = Math.max(0, totalS - scrambleCompletedCount);
  const fullPass = totalS > 0 && scrambleCompletedCount >= totalS;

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
          <Puzzle size={18} style={{ color: '#8b5cf6' }} />
          <span>Ghép Câu Ngữ Pháp</span>
        </h3>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span className="roadmap-runner-title" style={{ fontSize: 13.5, fontWeight: 800, color: '#0f172a' }}>
            Câu {scrambleIndex + 1}/{scrambleSentences.length || 1} • Đạt:{' '}
            <b style={{ color: '#16a34a' }}>
              {scrambleCompletedCount}/{allScrambleSentences.length}
            </b>
          </span>
          {!scrambleFinished && scrambleSentences.length > 0 && (
            <button
              type="button"
              onClick={() => handleFinishScrambleRound()}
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

      {!scrambleFinished ? (
        currentScramble ? (
          <div>
            <div
              className="roadmap-scramble-target"
              style={{ backgroundColor: '#f0fdf4', padding: '14px 18px', borderRadius: 12, border: '1px solid #bbf7d0', marginBottom: 18 }}
            >
              <div className="roadmap-scramble-target-text" style={{ fontSize: 16, fontWeight: 800, color: '#0f172a' }}>
                {currentScramble.translation}
              </div>
            </div>

            <div
              onDragOver={e => e.preventDefault()}
              onDrop={handleDropToTray}
              className="roadmap-scramble-tray"
              style={{
                minHeight: 70,
                backgroundColor: '#f8fafc',
                border: scrambleChecked
                  ? scramblePassed
                    ? '2px solid #16a34a'
                    : '2px solid #ef4444'
                  : '2px dashed #94a3b8',
                borderRadius: 14,
                padding: 16,
                display: 'flex',
                flexWrap: 'wrap',
                gap: 10,
                alignItems: 'center',
                marginBottom: 18
              }}
            >
              {userTokens.length === 0 ? (
                <span className="roadmap-runner-muted" style={{ color: '#94a3b8', fontSize: 13 }}>
                  Kéo hoặc bấm thẻ từ bên dưới để ghép câu
                </span>
              ) : (
                userTokens.map((tok, idx) => (
                  <span
                    key={idx}
                    onClick={() => handleRemoveToken(idx)}
                    className="roadmap-scramble-tray-token"
                    style={{
                      padding: '8px 16px',
                      backgroundColor: '#ffffff',
                      border: '1.5px solid #0f172a',
                      borderRadius: 8,
                      fontSize: 15,
                      fontWeight: 800,
                      color: '#0f172a',
                      cursor: 'pointer',
                      boxShadow: 'var(--shadow-sm)'
                    }}
                  >
                    {tok} ✕
                  </span>
                ))
              )}
            </div>

            {scrambleChecked && (
              <div
                className={scramblePassed ? 'roadmap-scramble-feedback-pass' : 'roadmap-scramble-feedback-fail'}
                style={{
                  marginBottom: 16,
                  padding: '10px 14px',
                  borderRadius: 8,
                  backgroundColor: scramblePassed ? '#dcfce7' : '#fee2e2',
                  color: scramblePassed ? '#166534' : '#991b1b',
                  fontSize: 13.5,
                  fontWeight: 700
                }}
              >
                {scramblePassed ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Check size={16} strokeWidth={3} style={{ color: '#16a34a' }} />
                    <span>
                      Chính xác: <b>{currentScramble.original}</b> ({scrambleCountdown ?? 0}s)
                    </span>
                  </div>
                ) : (
                  <div>
                    ✕ Đáp án đúng: <b>{currentScramble.original}</b> ({scrambleCountdown ?? 0}s)
                  </div>
                )}
              </div>
            )}

            <div
              className="roadmap-scramble-pool"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 10,
                marginBottom: 20,
                padding: 12,
                backgroundColor: '#f1f5f9',
                borderRadius: 12
              }}
            >
              {currentScramble.tokens.map((tok, idx) => (
                <div
                  key={idx}
                  draggable={!scrambleChecked}
                  onDragStart={e => handleDragStartToken(e, idx)}
                  onClick={() => handlePickToken(tok)}
                  className="roadmap-scramble-pool-token"
                  style={{
                    padding: '10px 18px',
                    borderRadius: 8,
                    backgroundColor: '#ffffff',
                    border: '1.5px solid #cbd5e1',
                    color: '#1e293b',
                    fontSize: 15,
                    fontWeight: 800,
                    cursor: 'grab',
                    boxShadow: 'var(--shadow-sm)',
                    userSelect: 'none'
                  }}
                >
                  {tok}
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
              {!scrambleChecked ? (
                <button
                  onClick={handleCheckScramble}
                  disabled={userTokens.length === 0}
                  className="roadmap-btn-next"
                  style={{
                    padding: '10px 22px',
                    backgroundColor: userTokens.length > 0 ? '#0f172a' : '#94a3b8',
                    color: '#ffffff',
                    borderRadius: 8,
                    fontWeight: 800,
                    fontSize: 14,
                    border: 'none',
                    cursor: userTokens.length > 0 ? 'pointer' : 'not-allowed'
                  }}
                >
                  Kiểm tra
                </button>
              ) : (
                <button
                  onClick={() => handleNextScramble()}
                  className="roadmap-btn-next"
                  style={{
                    padding: '10px 22px',
                    backgroundColor: '#10b981',
                    color: '#ffffff',
                    borderRadius: 8,
                    fontWeight: 800,
                    fontSize: 14,
                    border: 'none',
                    cursor: 'pointer'
                  }}
                >
                  {scrambleIndex < scrambleSentences.length - 1 ? 'Chuyển ngay ➔' : 'Xem kết quả ➔'}
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="roadmap-runner-muted" style={{ textAlign: 'center', padding: 24, color: '#64748b' }}>
            Đang tải câu mẫu...
          </div>
        )
      ) : (
        <QuestRoundSummary
          fullPass={fullPass}
          questSaved={questSaved}
          passTitle="Đạt 100% Quest 3!"
          reviewTitle="Tổng kết lượt ghép câu"
          passSubtitle="Đã tự động lưu và mở khóa Quest 4."
          reviewSubtitle="Đạt 100% câu ghép để mở khóa Quest 4."
          correctLabel="正解 · ĐÃ ĐÚNG"
          correctCount={scrambleCompletedCount}
          wrongLabel="復習 · CẦN ÔN"
          wrongCount={wrongS}
          retryWrongLabel={`Ôn lại các câu sai (${wrongS} câu)`}
          retryAllLabel={`Làm lại tất cả (${totalS} câu)`}
          retryAllIcon="rotate"
          onRetryWrong={handleRetryScrambleWrong}
          onRetryAll={handleRetryScrambleAll}
          onBack={onBack}
        />
      )}
    </div>
  );
};
