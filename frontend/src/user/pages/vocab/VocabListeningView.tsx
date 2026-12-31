import React, { useState, useEffect } from 'react';
import { ArrowRight, Check, Headphones, RotateCcw, Volume2, X } from 'lucide-react';
import { SakuraFallingBackground } from '../../components/SakuraFallingBackground';
import { SaveToSrsButton } from '../../components/SaveToSrsButton';
import { VocabularyItem } from '../../types/kizuna';
import { isCardFailed, type SavedSrsCard } from '../../services/savedCardsService';
import { VocabQuizQuestion } from './vocabTypes';
import { VocabShuffleToggle } from './VocabShuffleToggle';

interface VocabListeningViewProps {
  isShuffle: boolean;
  slideDirection: 'next' | 'prev';
  unitWordCount: number;
  questions: VocabQuizQuestion[];
  activeIndex: number;
  currentQuestion?: VocabQuizQuestion;
  selectedOptionIndex: number | null;
  answerChecked: boolean;
  isCorrect: boolean;
  isSkipped: boolean;
  wrongCount: number;
  skippedCount: number;
  correctCount: number;
  finished: boolean;
  speaker: 'female' | 'male';
  playbackRate: number;
  playing: boolean;
  savedMap: Map<string, SavedSrsCard>;
  busyIds: Set<string>;
  onToggleSave: (item: VocabularyItem) => void;
  onSetSpeaker: (s: 'female' | 'male') => void;
  onSetPlaybackRate: (r: number) => void;
  onReplay: (overrideSpeaker?: 'female' | 'male', overrideRate?: number) => void;
  onSetShuffle: (shuffle: boolean) => void;
  onReshuffle: () => void;
  onSelectOption: (optionIndex: number) => void;
  onSkipQuestion: () => void;
  onNextQuestion: () => void;
  onRestartWrongOrSkipped: () => void;
  onRestartAll: () => void;
}

export const VocabListeningView: React.FC<VocabListeningViewProps> = ({
  isShuffle,
  slideDirection,
  unitWordCount,
  questions,
  activeIndex,
  currentQuestion,
  selectedOptionIndex,
  answerChecked,
  isCorrect,
  isSkipped,
  wrongCount,
  skippedCount,
  correctCount,
  finished,
  speaker,
  playbackRate,
  playing,
  savedMap,
  busyIds,
  onToggleSave,
  onSetSpeaker,
  onSetPlaybackRate,
  onReplay,
  onSetShuffle,
  onReshuffle,
  onSelectOption,
  onSkipQuestion,
  onNextQuestion,
  onRestartWrongOrSkipped,
  onRestartAll
}) => {
  const [showMeaningHint, setShowMeaningHint] = useState(false);
  const wrongOrSkippedTotal = wrongCount + skippedCount;

  useEffect(() => {
    setShowMeaningHint(false);
  }, [activeIndex, questions]);

  return (
    <div>
      {!finished && currentQuestion ? (
        <div style={{ maxWidth: 640, margin: '0 auto' }}>
          {/* Tiến trình và chế độ sắp xếp */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, fontSize: 13, color: '#78716c', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 600 }}>Câu {activeIndex + 1} / {questions.length}</span>
              <VocabShuffleToggle
                isShuffle={isShuffle}
                onSetShuffle={onSetShuffle}
                onReshuffle={onReshuffle}
                orderedTitle="Câu hỏi theo thứ tự có sẵn"
                shuffleTitle="Câu hỏi ngẫu nhiên"
                reshuffleTitle="Bấm để xáo trộn lại câu hỏi"
                paddingX={9}
              />
            </div>
            <div>
              Đúng: <strong style={{ color: '#2d6d4b' }}>{correctCount}</strong> | Sai & Bỏ qua: <strong style={{ color: '#c53d32' }}>{wrongOrSkippedTotal}</strong>
            </div>
          </div>
          <div style={{ width: '100%', height: 4, background: '#e7e3da', borderRadius: 2, marginBottom: 16, overflow: 'hidden' }}>
            <div style={{
              width: `${((activeIndex + 1) / Math.max(1, questions.length)) * 100}%`,
              height: '100%',
              background: '#0f766e',
              transition: 'width 0.2s ease'
            }} />
          </div>

          <div
            key={activeIndex}
            style={{
              background: 'linear-gradient(150deg, #ffffff 0%, #fdfbf7 100%)',
              borderRadius: 20,
              border: '1.5px solid #e7dfd5',
              minHeight: 380,
              padding: '36px 28px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              textAlign: 'center',
              position: 'relative',
              boxShadow: '0 12px 30px -4px rgba(44, 30, 20, 0.06), 0 4px 10px -2px rgba(44, 30, 20, 0.03)',
              overflow: 'hidden',
              animation: `${slideDirection === 'next' ? 'cardSlideInNext' : 'cardSlideInPrev'} 0.32s cubic-bezier(0.22, 1, 0.36, 1) both`
            }}
          >
            <SakuraFallingBackground />

            <span style={{
              position: 'absolute',
              top: 16,
              left: 16,
              fontSize: 11,
              fontWeight: 900,
              color: '#0f766e',
              background: 'rgba(240, 253, 250, 0.95)',
              border: '1px solid #99f6e4',
              padding: '2px 8px',
              borderRadius: 4,
              fontFamily: 'serif',
              zIndex: 2
            }}>
              4 · 聴解 (LUYỆN NGHE)
            </span>

            <div style={{ position: 'absolute', top: 16, right: 16, zIndex: 2 }}>
              <SaveToSrsButton
                saved={savedMap.has(currentQuestion.item.id)}
                isUnlearned={savedMap.get(currentQuestion.item.id) ? isCardFailed(savedMap.get(currentQuestion.item.id)!) : false}
                busy={busyIds.has(currentQuestion.item.id)}
                onClick={() => onToggleSave(currentQuestion.item)}
              />
            </div>

            <div style={{ position: 'relative', zIndex: 2, width: '100%', maxWidth: 560, marginTop: 18 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#78716c', letterSpacing: '1px', textTransform: 'uppercase', marginBottom: 12 }}>
                NGHE GIỌNG ĐỌC & CHỌN TỪ VỰNG ĐÚNG
              </div>

              {/* Audio player block using saved VOICEVOX/cached voice */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, marginBottom: 16 }}>
                <button
                  type="button"
                  onClick={() => onReplay()}
                  aria-label="Phát lại giọng đọc từ vựng"
                  style={{
                    width: 82,
                    height: 82,
                    borderRadius: '50%',
                    border: '2px solid #0f766e',
                    background: playing ? '#0f766e' : '#f0fdfa',
                    color: playing ? '#ffffff' : '#0f766e',
                    display: 'inline-flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 3,
                    cursor: 'pointer',
                    boxShadow: '0 6px 18px rgba(15, 118, 110, 0.18)',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {playing ? <Headphones size={26} /> : <Volume2 size={26} />}
                  <span style={{ fontSize: 10, fontWeight: 800 }}>{playing ? 'Đang phát' : 'Nghe lại'}</span>
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
                  <div style={{ display: 'inline-flex', background: '#f1ede6', borderRadius: 16, padding: 2, border: '1px solid #e2ddd5' }}>
                    {(['female', 'male'] as const).map(s => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => {
                          onSetSpeaker(s);
                          onReplay(s);
                        }}
                        style={{
                          padding: '3px 10px',
                          borderRadius: 14,
                          border: 'none',
                          fontSize: 11,
                          fontWeight: 700,
                          cursor: 'pointer',
                          background: speaker === s ? '#0f766e' : 'transparent',
                          color: speaker === s ? '#ffffff' : '#78716c'
                        }}
                      >
                        {s === 'female' ? 'Giọng nữ' : 'Giọng nam'}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const nextRate = playbackRate === 0.9 ? 0.7 : 0.9;
                      onSetPlaybackRate(nextRate);
                      onReplay(undefined, nextRate);
                    }}
                    style={{
                      padding: '4px 10px',
                      borderRadius: 14,
                      border: '1px solid #d6d3d1',
                      background: playbackRate < 0.9 ? '#fef3c7' : '#ffffff',
                      color: playbackRate < 0.9 ? '#92400e' : '#57534e',
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    {playbackRate < 0.9 ? 'Tốc độ: Chậm (0.7×)' : 'Tốc độ: Chuẩn (0.9×)'}
                  </button>

                  {!answerChecked && (
                    <button
                      type="button"
                      onClick={() => setShowMeaningHint(prev => !prev)}
                      style={{
                        padding: '4px 10px',
                        borderRadius: 14,
                        border: '1px solid #d6d3d1',
                        background: '#ffffff',
                        color: '#57534e',
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      {showMeaningHint ? 'Ẩn gợi ý nghĩa' : 'Gợi ý nghĩa'}
                    </button>
                  )}
                </div>

                {(showMeaningHint || answerChecked) && (
                  <div style={{
                    fontSize: 13,
                    fontWeight: 700,
                    color: '#9c2a2a',
                    background: '#fef2f2',
                    border: '1px solid #fee2e2',
                    padding: '4px 12px',
                    borderRadius: 12
                  }}>
                    Nghĩa: {currentQuestion.item.vietnameseMeaning}
                    {answerChecked && currentQuestion.item.reading && (
                      <span style={{ color: '#0f766e', marginLeft: 8 }}>({currentQuestion.item.reading})</span>
                    )}
                  </div>
                )}
              </div>

              {/* 4 Lựa chọn từ vựng tiếng Nhật */}
              <div className="vocab-quiz-options-grid" style={{ display: 'grid', gap: 10, width: '100%', marginBottom: 16 }}>
                {currentQuestion.options.map((opt, optIdx) => {
                  const optionLetter = String.fromCharCode(65 + optIdx);
                  const isSelected = selectedOptionIndex === optIdx;

                  let optBg = '#ffffff';
                  let optBorder = '1.5px solid #e2e8f0';
                  let optTextColor = '#1c2536';
                  let badgeBg = '#f1f5f9';
                  let badgeColor = '#475569';

                  if (answerChecked) {
                    if (opt.isCorrect) {
                      optBg = '#f0fdf4';
                      optBorder = '1.5px solid #22c55e';
                      optTextColor = '#15803d';
                      badgeBg = '#22c55e';
                      badgeColor = '#ffffff';
                    } else if (isSelected && !opt.isCorrect) {
                      optBg = '#fef2f2';
                      optBorder = '1.5px solid #ef4444';
                      optTextColor = '#b91c1c';
                      badgeBg = '#ef4444';
                      badgeColor = '#ffffff';
                    } else {
                      optBg = '#fafafa';
                      optBorder = '1.5px solid #f1f5f9';
                      optTextColor = '#94a3b8';
                    }
                  }

                  return (
                    <button
                      key={optIdx}
                      type="button"
                      disabled={answerChecked}
                      onClick={() => onSelectOption(optIdx)}
                      style={{
                        background: optBg,
                        border: optBorder,
                        borderRadius: 10,
                        padding: '14px 14px',
                        textAlign: 'left',
                        cursor: answerChecked ? 'default' : 'pointer',
                        transition: 'all 0.15s ease',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10
                      }}
                    >
                      <span style={{
                        width: 24,
                        height: 24,
                        borderRadius: 6,
                        background: badgeBg,
                        color: badgeColor,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 12,
                        fontWeight: 800,
                        flexShrink: 0
                      }}>
                        {optionLetter}
                      </span>
                      <span style={{
                        fontSize: 19,
                        fontWeight: 900,
                        color: optTextColor,
                        flex: 1,
                        fontFamily: "'Hiragino Mincho ProN', 'Yu Mincho', serif"
                      }}>
                        {opt.text}
                      </span>
                      {answerChecked && opt.isCorrect && <Check size={16} color="#16a34a" strokeWidth={3} />}
                      {answerChecked && isSelected && !opt.isCorrect && <X size={16} color="#dc2626" strokeWidth={3} />}
                    </button>
                  );
                })}
              </div>

              {!answerChecked ? (
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  <button
                    type="button"
                    onClick={onSkipQuestion}
                    style={{
                      padding: '8px 20px',
                      background: '#faf8f5',
                      color: '#78716c',
                      border: '1px solid #d6d3d1',
                      borderRadius: 8,
                      fontWeight: 600,
                      fontSize: 13,
                      cursor: 'pointer'
                    }}
                  >
                    Bỏ qua câu này
                  </button>
                </div>
              ) : (
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  background: isCorrect ? '#f0fdf4' : isSkipped ? '#fffbeb' : '#fef2f2',
                  border: `1px solid ${isCorrect ? '#bbf7d0' : isSkipped ? '#fef08a' : '#fecaca'}`,
                  borderRadius: 10,
                  padding: '10px 16px',
                  marginTop: 10,
                  flexWrap: 'wrap',
                  gap: 10
                }}>
                  <div style={{
                    fontSize: 13,
                    fontWeight: 800,
                    color: isCorrect ? '#15803d' : isSkipped ? '#854d0e' : '#b91c1c'
                  }}>
                    {isCorrect ? '✓ Nghe chuẩn xác!' : isSkipped ? 'Đã bỏ qua câu này' : `✕ Đáp án đúng: ${currentQuestion.item.term}`}
                  </div>

                  <button
                    type="button"
                    onClick={onNextQuestion}
                    style={{
                      padding: '8px 18px',
                      background: '#1c2536',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: 8,
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6
                    }}
                  >
                    <span>Tiếp theo</span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div style={{
          maxWidth: 480,
          margin: '0 auto',
          background: '#ffffff',
          borderRadius: 14,
          border: '1px solid #ebe7df',
          padding: 32,
          textAlign: 'center',
          boxShadow: '0 4px 12px rgba(0,0,0,0.04)'
        }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 44,
            height: 44,
            borderRadius: 22,
            background: '#f0fdfa',
            color: '#0f766e',
            fontSize: 22,
            marginBottom: 10
          }}>
            聴
          </div>
          <h3 style={{ fontSize: 20, fontWeight: 800, color: '#1c2536', marginBottom: 6 }}>
            Hoàn thành bài luyện nghe
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, margin: '20px 0' }}>
            <div style={{ background: '#f1f8f3', border: '1px solid #c6e2ce', borderRadius: 8, padding: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#2d6d4b' }}>正解 · ĐÚNG</div>
              <div style={{ fontSize: 26, fontWeight: 900, color: '#2d6d4b', marginTop: 4 }}>{correctCount}</div>
            </div>
            <div style={{ background: '#fdf2f0', border: '1px solid #f3d5d2', borderRadius: 8, padding: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#c53d32' }}>SAI & BỎ QUA</div>
              <div style={{ fontSize: 26, fontWeight: 900, color: '#c53d32', marginTop: 4 }}>{wrongOrSkippedTotal}</div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {wrongOrSkippedTotal > 0 && (
              <button
                onClick={onRestartWrongOrSkipped}
                style={{
                  padding: '11px 0',
                  background: '#0f766e',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: 8,
                  fontWeight: 700,
                  fontSize: 14,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8
                }}
              >
                <RotateCcw size={16} /> Nghe lại câu sai & bỏ qua ({wrongOrSkippedTotal} câu)
              </button>
            )}
            <button
              onClick={onRestartAll}
              style={{
                padding: '11px 0',
                background: '#1c2536',
                color: '#ffffff',
                border: 'none',
                borderRadius: 8,
                fontWeight: 700,
                fontSize: 14,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8
              }}
            >
              <RotateCcw size={16} /> Nghe lại tất cả ({unitWordCount} câu)
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
