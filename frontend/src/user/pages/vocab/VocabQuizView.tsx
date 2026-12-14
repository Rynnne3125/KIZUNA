import React from 'react';
import { Volume2, RotateCcw, Check, X, ArrowRight } from 'lucide-react';
import { SakuraFallingBackground } from '../../components/SakuraFallingBackground';
import { VocabQuizQuestion } from './vocabTypes';
import { VocabShuffleToggle } from './VocabShuffleToggle';

interface VocabQuizViewProps {
  isShuffle: boolean;
  slideDirection: 'next' | 'prev';
  unitWordCount: number;
  quizQuestions: VocabQuizQuestion[];
  quizActiveIndex: number;
  currentQuizQuestion?: VocabQuizQuestion;
  quizSelectedOptionIndex: number | null;
  quizAnswerChecked: boolean;
  quizIsCorrect: boolean;
  quizIsSkipped: boolean;
  quizWrongCount: number;
  quizSkippedCount: number;
  quizCorrectCount: number;
  quizFinished: boolean;
  onSetShuffle: (shuffle: boolean) => void;
  onReshuffle: () => void;
  onSpeakJapanese: (text: string) => void;
  onSelectQuizOption: (optionIndex: number) => void;
  onSkipQuizQuestion: () => void;
  onNextQuizQuestion: () => void;
  onRestartWrongOrSkippedQuiz: () => void;
  onRestartAllQuiz: () => void;
}

export const VocabQuizView: React.FC<VocabQuizViewProps> = ({
  isShuffle,
  slideDirection,
  unitWordCount,
  quizQuestions,
  quizActiveIndex,
  currentQuizQuestion,
  quizSelectedOptionIndex,
  quizAnswerChecked,
  quizIsCorrect,
  quizIsSkipped,
  quizWrongCount,
  quizSkippedCount,
  quizCorrectCount,
  quizFinished,
  onSetShuffle,
  onReshuffle,
  onSpeakJapanese,
  onSelectQuizOption,
  onSkipQuizQuestion,
  onNextQuizQuestion,
  onRestartWrongOrSkippedQuiz,
  onRestartAllQuiz
}) => {
  const wrongOrSkippedTotal = quizWrongCount + quizSkippedCount;

  return (
    <div>
      {!quizFinished && currentQuizQuestion ? (
        <div style={{ maxWidth: 640, margin: '0 auto' }}>
          {/* Tiến trình và chế độ sắp xếp */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, fontSize: 13, color: '#78716c', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 600 }}>Câu {quizActiveIndex + 1} / {quizQuestions.length}</span>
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
              Đúng: <strong style={{ color: '#2d6d4b' }}>{quizCorrectCount}</strong> | Sai & Bỏ qua: <strong style={{ color: '#c53d32' }}>{wrongOrSkippedTotal}</strong>
            </div>
          </div>
          <div style={{ width: '100%', height: 4, background: '#e7e3da', borderRadius: 2, marginBottom: 16, overflow: 'hidden' }}>
            <div style={{
              width: `${((quizActiveIndex + 1) / Math.max(1, quizQuestions.length)) * 100}%`,
              height: '100%',
              background: '#2563eb',
              transition: 'width 0.2s ease'
            }} />
          </div>

          {/* Khung thẻ câu hỏi trắc nghiệm */}
          <div
            key={quizActiveIndex}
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

            {/* Hanko Seal chế độ */}
            <span style={{
              position: 'absolute',
              top: 16,
              left: 16,
              fontSize: 11,
              fontWeight: 900,
              color: '#2563eb',
              background: 'rgba(239, 246, 255, 0.9)',
              border: '1px solid #bfdbfe',
              padding: '2px 8px',
              borderRadius: 4,
              fontFamily: 'serif',
              zIndex: 2
            }}>
              2 · 記憶 (LUYỆN GHI NHỚ)
            </span>

            {/* Nút phát âm */}
            <button
              onClick={() => onSpeakJapanese(currentQuizQuestion.item.reading || currentQuizQuestion.item.term)}
              title="Phát âm từ"
              style={{
                position: 'absolute',
                top: 16,
                right: 16,
                background: '#faf8f5',
                border: '1px solid #d6d3d1',
                padding: '6px 12px',
                borderRadius: 20,
                cursor: 'pointer',
                fontSize: 12,
                fontWeight: 600,
                color: '#44403c',
                zIndex: 2,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5
              }}
            >
              <Volume2 size={14} />
              <span>Nghe từ</span>
            </button>

            {/* Nội dung câu hỏi từ vựng */}
            <div style={{ position: 'relative', zIndex: 2, width: '100%', maxWidth: 560 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#78716c', letterSpacing: '1px', textTransform: 'uppercase', marginBottom: 6 }}>
                単語 · TỪ VỰNG TIẾNG NHẬT
              </div>

              <div style={{
                fontSize: 34,
                fontWeight: 900,
                color: '#1c2536',
                lineHeight: 1.2,
                fontFamily: "'Hiragino Mincho ProN', 'Yu Mincho', serif",
                marginBottom: 4
              }}>
                {currentQuizQuestion.item.term}
              </div>

              <div style={{
                fontSize: 18,
                fontWeight: 700,
                color: '#2d6d4b',
                marginBottom: 6
              }}>
                {currentQuizQuestion.item.reading}
              </div>

              {currentQuizQuestion.item.sinoVietnamese && (
                <div style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: '#78716c',
                  marginBottom: 16
                }}>
                  〔 {currentQuizQuestion.item.sinoVietnamese} 〕
                </div>
              )}

              <div style={{
                fontSize: 12,
                fontWeight: 700,
                color: '#9c2a2a',
                background: '#fef2f2',
                padding: '4px 12px',
                borderRadius: 16,
                display: 'inline-block',
                marginBottom: 18,
                border: '1px solid #fee2e2'
              }}>
                Chọn nghĩa tiếng Việt chính xác:
              </div>

              {/* 4 Lựa chọn trắc nghiệm */}
              <div className="vocab-quiz-options-grid" style={{
                display: 'grid',
                gap: 10,
                width: '100%',
                marginBottom: 16
              }}>
                {currentQuizQuestion.options.map((opt, optIdx) => {
                  const optionLetter = String.fromCharCode(65 + optIdx);
                  const isSelected = quizSelectedOptionIndex === optIdx;

                  let optBg = '#ffffff';
                  let optBorder = '1.5px solid #e2e8f0';
                  let optTextColor = '#1c2536';
                  let badgeBg = '#f1f5f9';
                  let badgeColor = '#475569';

                  if (quizAnswerChecked) {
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
                      disabled={quizAnswerChecked}
                      onClick={() => onSelectQuizOption(optIdx)}
                      style={{
                        background: optBg,
                        border: optBorder,
                        borderRadius: 10,
                        padding: '12px 14px',
                        textAlign: 'left',
                        cursor: quizAnswerChecked ? 'default' : 'pointer',
                        transition: 'all 0.15s ease',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 10,
                        boxShadow: isSelected && !quizAnswerChecked ? '0 0 0 2px #2563eb' : '0 1px 3px rgba(0,0,0,0.02)'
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
                        fontSize: 14,
                        fontWeight: 700,
                        color: optTextColor,
                        flex: 1,
                        lineHeight: 1.3
                      }}>
                        {opt.text}
                      </span>
                      {quizAnswerChecked && opt.isCorrect && (
                        <Check size={16} color="#16a34a" strokeWidth={3} />
                      )}
                      {quizAnswerChecked && isSelected && !opt.isCorrect && (
                        <X size={16} color="#dc2626" strokeWidth={3} />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Hành động khi làm bài */}
              {!quizAnswerChecked ? (
                <div style={{ display: 'flex', justifyContent: 'center' }}>
                  <button
                    type="button"
                    onClick={onSkipQuizQuestion}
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
                  background: quizIsCorrect ? '#f0fdf4' : quizIsSkipped ? '#fffbeb' : '#fef2f2',
                  border: `1px solid ${quizIsCorrect ? '#bbf7d0' : quizIsSkipped ? '#fef08a' : '#fecaca'}`,
                  borderRadius: 10,
                  padding: '10px 16px',
                  marginTop: 10,
                  flexWrap: 'wrap',
                  gap: 10
                }}>
                  <div style={{
                    fontSize: 13,
                    fontWeight: 800,
                    color: quizIsCorrect ? '#15803d' : quizIsSkipped ? '#854d0e' : '#b91c1c'
                  }}>
                    {quizIsCorrect ? '✓ Chính xác!' : quizIsSkipped ? 'Đã bỏ qua câu này' : '✕ Chưa chính xác!'}
                  </div>

                  <button
                    type="button"
                    onClick={onNextQuizQuestion}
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
        /* Màn hình Tổng kết Dạng 2 */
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
            background: '#f1f8f3',
            color: '#2d6d4b',
            fontSize: 22,
            marginBottom: 10
          }}>
            完
          </div>
          <h3 style={{ fontSize: 20, fontWeight: 800, color: '#1c2536', marginBottom: 6 }}>
            Hoàn thành bài luyện ghi nhớ
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, margin: '20px 0' }}>
            <div style={{ background: '#f1f8f3', border: '1px solid #c6e2ce', borderRadius: 8, padding: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#2d6d4b' }}>正解 · ĐÚNG</div>
              <div style={{ fontSize: 26, fontWeight: 900, color: '#2d6d4b', marginTop: 4 }}>
                {quizCorrectCount}
              </div>
            </div>

            <div style={{ background: '#fdf2f0', border: '1px solid #f3d5d2', borderRadius: 8, padding: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#c53d32' }}>SAI & BỎ QUA</div>
              <div style={{ fontSize: 26, fontWeight: 900, color: '#c53d32', marginTop: 4 }}>
                {wrongOrSkippedTotal}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {wrongOrSkippedTotal > 0 && (
              <button
                onClick={onRestartWrongOrSkippedQuiz}
                style={{
                  padding: '11px 0',
                  background: '#c53d32',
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
                <RotateCcw size={16} /> Làm lại các câu sai & bỏ qua ({wrongOrSkippedTotal} câu)
              </button>
            )}

            <button
              onClick={onRestartAllQuiz}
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
              <RotateCcw size={16} /> Làm lại tất cả ({unitWordCount} câu)
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
