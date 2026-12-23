import React from 'react';
import { ArrowUpDown, ChevronLeft, ChevronRight, Shuffle } from 'lucide-react';
import { SrsCardItem } from './questTypes';
import { QuestRoundSummary } from './QuestRoundSummary';
import { QuestSrsCard } from './QuestSrsCard';
import { useQuestSrs } from './useQuestSrs';

interface QuestSrsModeProps {
  displayVocabList: SrsCardItem[];
  questSaved: boolean;
  onAutoSaveQuest: () => Promise<void>;
  onRoundFinished: (masteredIds: ReadonlySet<string>) => void;
  reviewOnly?: boolean;
  onToggleFullscreen: () => void;
  onSpeakJapanese: (text: string) => void;
  onBack: () => void;
}

export const QuestSrsMode: React.FC<QuestSrsModeProps> = ({
  displayVocabList,
  questSaved,
  onAutoSaveQuest,
  onRoundFinished,
  reviewOnly,
  onToggleFullscreen,
  onSpeakJapanese,
  onBack
}) => {
  const {
    isShuffle,
    setIsShuffle,
    cardIndex,
    isFlipped,
    masteredIds,
    srsStudyList,
    srsFinished,
    dragX,
    isDragging,
    currentVocab,
    handleNextCard,
    handleFinishSrsRound,
    handleRestartSrsAll,
    handleRestartSrsUnlearned,
    handlePointerDown,
    handlePointerMove,
    handlePointerUp,
    handlePointerCancel
  } = useQuestSrs({ displayVocabList, onAutoSaveQuest, onRoundFinished, onToggleFullscreen });

  const srsTotal = displayVocabList.length;
  const srsRemaining = Math.max(0, srsTotal - masteredIds.size);
  const srsFullPass = srsTotal > 0 && masteredIds.size >= srsTotal;

  if (!srsTotal) {
    return (
      <p className="roadmap-runner-card roadmap-runner-muted p-8 text-center" role="status">
        Bài này hiện chưa có thẻ SRS khả dụng.
      </p>
    );
  }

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
      {!srsFinished ? (
        <>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              marginBottom: 18,
              flexWrap: 'wrap',
              gap: 10
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span className="roadmap-runner-title" style={{ fontSize: 14, fontWeight: 800, color: '#0f172a' }}>
                Thẻ {cardIndex + 1} / {srsStudyList.length || 1}
              </span>

              <button
                onClick={() => setIsShuffle(!isShuffle)}
                className={isShuffle ? '' : 'roadmap-shuffle-btn-inactive'}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '4px 12px',
                  borderRadius: 14,
                  border: '1px solid #cbd5e1',
                  backgroundColor: isShuffle ? '#c53d32' : '#f8fafc',
                  color: isShuffle ? '#ffffff' : '#334155',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                {isShuffle ? <Shuffle size={12} /> : <ArrowUpDown size={12} />}
                <span>{isShuffle ? 'Ngẫu nhiên' : 'Thứ tự bài'}</span>
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13, color: '#16a34a', fontWeight: 800 }}>
                Đã thuộc: {masteredIds.size}/{displayVocabList.length}
              </span>
              <span style={{ fontSize: 13, color: '#b45309', fontWeight: 800 }}>
                Cần ôn: {Math.max(0, displayVocabList.length - masteredIds.size)}
              </span>
              {srsStudyList.length > 0 && (
                <button
                  type="button"
                  onClick={handleFinishSrsRound}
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

          <div
            style={{
              width: '100%',
              height: 5,
              backgroundColor: '#e2e8f0',
              borderRadius: 999,
              marginBottom: 16,
              overflow: 'hidden'
            }}
          >
            <div
              style={{
                width: `${((cardIndex + 1) / Math.max(1, srsStudyList.length)) * 100}%`,
                height: '100%',
                backgroundColor: '#10b981',
                transition: 'width 0.25s ease'
              }}
            />
          </div>

          {currentVocab ? (
            <div>
              <QuestSrsCard
                currentVocab={currentVocab}
                cardIndex={cardIndex}
                totalCards={srsStudyList.length}
                isFlipped={isFlipped}
                isDragging={isDragging}
                dragX={dragX}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerCancel}
                onSpeakJapanese={onSpeakJapanese}
              />

              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 20,
                    marginTop: 20
                  }}
                >
                  <button
                    onClick={() => handleNextCard(false)}
                    title="Mũi tên trái: Cần ôn lại (←)"
                    aria-label="Cần ôn lại"
                    className="transition-all hover:scale-105 active:scale-95"
                    style={{
                      padding: '10px 20px',
                      borderRadius: 999,
                      background: 'rgba(239, 68, 68, 0.08)',
                      color: '#ef4444',
                      border: '1.5px solid rgba(239, 68, 68, 0.25)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      fontWeight: 800,
                      fontSize: 13.5,
                      cursor: 'pointer'
                    }}
                  >
                    <ChevronLeft size={18} strokeWidth={2.5} />
                    <span>Cần ôn lại</span>
                  </button>

                  <button
                    onClick={() => handleNextCard(true)}
                    title="Mũi tên phải: Đã thuộc (→)"
                    aria-label="Đã thuộc"
                    className="transition-all hover:scale-105 active:scale-95"
                    style={{
                      padding: '10px 20px',
                      borderRadius: 999,
                      background: 'rgba(34, 197, 94, 0.1)',
                      color: '#16a34a',
                      border: '1.5px solid rgba(34, 197, 94, 0.3)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                      fontWeight: 800,
                      fontSize: 13.5,
                      cursor: 'pointer'
                    }}
                  >
                    <span>Đã thuộc</span>
                    <ChevronRight size={18} strokeWidth={2.5} />
                  </button>
                </div>

                <div
                  className="roadmap-runner-muted"
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    marginTop: 12,
                    fontSize: 12,
                    color: '#64748b',
                    textAlign: 'center',
                    flexWrap: 'wrap'
                  }}
                >
                  <span>Chạm lật (Space)</span>
                  <span style={{ color: '#94a3b8' }}>·</span>
                  <span>Vuốt / ← Cần ôn</span>
                  <span style={{ color: '#94a3b8' }}>·</span>
                  <span>Vuốt / → Đã thuộc</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="roadmap-runner-muted" style={{ textAlign: 'center', padding: 32, color: '#64748b' }}>
              Không còn thẻ trong lượt ôn này.
            </div>
          )}
        </>
      ) : (
        <QuestRoundSummary
          fullPass={srsFullPass}
          questSaved={questSaved}
          passTitle={reviewOnly ? 'Đã ôn hết thẻ cần ôn' : 'Đạt 100% Quest 1!'}
          reviewTitle="Tổng kết lượt học SRS"
          passSubtitle={reviewOnly ? 'Đã cập nhật danh sách ôn tập trên thiết bị.' : 'Đã tự động lưu và mở khóa Quest 2.'}
          reviewSubtitle={reviewOnly ? 'Bạn có thể ôn lại các thẻ chưa thuộc.' : 'Đạt 100% thẻ để mở khóa Quest 2.'}
          correctLabel="覚えた · ĐÃ THUỘC"
          correctCount={masteredIds.size}
          wrongLabel="まだ · CẦN ÔN"
          wrongCount={srsRemaining}
          retryWrongLabel={`Ôn lại thẻ chưa thuộc (${srsRemaining} thẻ)`}
          retryAllLabel={`Làm lại tất cả (${srsTotal} thẻ)`}
          retryAllIcon="rotate"
          onRetryWrong={handleRestartSrsUnlearned}
          onRetryAll={handleRestartSrsAll}
          onBack={onBack}
        />
      )}
    </div>
  );
};
