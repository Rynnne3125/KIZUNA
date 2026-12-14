import React from 'react';
import { ArrowRight, ArrowUpDown, Check, FastForward, Lightbulb, Shuffle, Volume2, X } from 'lucide-react';
import { SakuraFallingBackground } from '../../components/SakuraFallingBackground';
import { JlptLevelKey, KanjiQuizQuestion } from './kanjiConstants';
import { KanjiQuizSummary } from './KanjiQuizSummary';

interface KanjiQuizViewProps {
  studyScope: 'page' | 'all';
  selectedLevel: JlptLevelKey;
  currentPageCount: number;
  filteredCount: number;
  quizQuestions: KanjiQuizQuestion[];
  quizActiveIndex: number;
  quizSelectedOptionIndex: number | null;
  quizAnswerChecked: boolean;
  quizIsCorrect: boolean;
  quizIsSkipped: boolean;
  quizCorrectCount: number;
  wrongOrSkippedCount: number;
  quizFinished: boolean;
  isShuffle: boolean;
  slideDirection: 'next' | 'prev';
  onChangeScope: (scope: 'page' | 'all') => void;
  onSetShuffle: (shuffle: boolean) => void;
  onReshuffleCurrent: () => void;
  onSelectOption: (optionIndex: number) => void;
  onSkipCard: () => void;
  onNextQuestion: () => void;
  onRestartWrongOrSkipped: () => void;
  onRestartAll: () => void;
  onSpeak: (text: string) => void;
}

export const KanjiQuizView: React.FC<KanjiQuizViewProps> = ({
  studyScope,
  selectedLevel,
  currentPageCount,
  filteredCount,
  quizQuestions,
  quizActiveIndex,
  quizSelectedOptionIndex,
  quizAnswerChecked,
  quizIsCorrect,
  quizIsSkipped,
  quizCorrectCount,
  wrongOrSkippedCount,
  quizFinished,
  isShuffle,
  slideDirection,
  onChangeScope,
  onSetShuffle,
  onReshuffleCurrent,
  onSelectOption,
  onSkipCard,
  onNextQuestion,
  onRestartWrongOrSkipped,
  onRestartAll,
  onSpeak
}) => {
  const currentQuizQuestion = quizQuestions[quizActiveIndex];

  return (
    <div>
      {/* Lựa chọn phạm vi bài tập trắc nghiệm */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 14 }}>
        <button
          onClick={() => onChangeScope('page')}
          style={{
            padding: '4px 12px',
            borderRadius: 6,
            fontSize: 12,
            fontWeight: 700,
            border: '1px solid #d6d3d1',
            background: studyScope === 'page' ? '#2563eb' : '#ffffff',
            color: studyScope === 'page' ? '#ffffff' : '#57534e',
            cursor: 'pointer'
          }}
        >
          Trang hiện tại ({currentPageCount} câu)
        </button>
        <button
          onClick={() => onChangeScope('all')}
          style={{
            padding: '4px 12px',
            borderRadius: 6,
            fontSize: 12,
            fontWeight: 700,
            border: '1px solid #d6d3d1',
            background: studyScope === 'all' ? '#2563eb' : '#ffffff',
            color: studyScope === 'all' ? '#ffffff' : '#57534e',
            cursor: 'pointer'
          }}
        >
          Toàn bộ {selectedLevel} ({filteredCount} câu)
        </button>
      </div>

      {!quizFinished && currentQuizQuestion ? (
        <div style={{ maxWidth: 640, margin: '0 auto' }}>
          {/* Tiến trình và chế độ sắp xếp */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, fontSize: 13, color: '#78716c', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 700, color: '#1c2536' }}>Câu {quizActiveIndex + 1} / {quizQuestions.length}</span>

              {/* BỘ CHỌN SẮP XẾP CÂU HỎI */}
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                background: '#f1ede6',
                borderRadius: 16,
                padding: '2px',
                border: '1px solid #e2ddd5'
              }}>
                <button
                  onClick={() => onSetShuffle(false)}
                  style={{
                    padding: '3px 10px',
                    fontSize: 11,
                    fontWeight: 700,
                    borderRadius: 14,
                    border: 'none',
                    background: !isShuffle ? '#ffffff' : 'transparent',
                    color: !isShuffle ? '#1c2536' : '#78716c',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    boxShadow: !isShuffle ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
                    transition: 'all 0.15s ease'
                  }}
                  title="Sắp xếp câu hỏi theo thứ tự bài học có sẵn"
                >
                  <ArrowUpDown size={11} />
                  <span>Thứ tự có sẵn</span>
                </button>

                <button
                  onClick={() => {
                    if (isShuffle) {
                      onReshuffleCurrent();
                    } else {
                      onSetShuffle(true);
                    }
                  }}
                  style={{
                    padding: '3px 10px',
                    fontSize: 11,
                    fontWeight: 700,
                    borderRadius: 14,
                    border: 'none',
                    background: isShuffle ? '#2563eb' : 'transparent',
                    color: isShuffle ? '#ffffff' : '#78716c',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    boxShadow: isShuffle ? '0 1px 2px rgba(37,99,235,0.25)' : 'none',
                    transition: 'all 0.15s ease'
                  }}
                  title={isShuffle ? 'Nhấn để xáo trộn lại câu hỏi' : 'Sắp xếp câu hỏi ngẫu nhiên'}
                >
                  <Shuffle size={11} />
                  <span>Ngẫu nhiên</span>
                </button>
              </div>
            </div>
            <div>
              Đúng: <strong style={{ color: '#2d6d4b' }}>{quizCorrectCount}</strong> | Sai & Bỏ qua: <strong style={{ color: '#c53d32' }}>{wrongOrSkippedCount}</strong>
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

          {/* Thẻ câu hỏi trắc nghiệm */}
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

            <div style={{ position: 'relative', zIndex: 2, width: '100%', maxWidth: 520 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#78716c', letterSpacing: '1px', textTransform: 'uppercase', marginBottom: 6 }}>
                ÂM HÁN VIỆT & Ý NGHĨA
              </div>

              <div style={{
                fontSize: 26,
                fontWeight: 900,
                color: '#c53d32',
                marginBottom: 6,
                letterSpacing: '1px'
              }}>
                {currentQuizQuestion.promptSino}
              </div>

              <div style={{
                fontSize: 18,
                fontWeight: 700,
                color: '#2d6d4b',
                marginBottom: 14
              }}>
                {currentQuizQuestion.promptMeaning}
              </div>

              {currentQuizQuestion.hintCompound && (
                <div style={{
                  fontSize: 13,
                  color: '#57534e',
                  background: '#faf8f5',
                  padding: '6px 12px',
                  borderRadius: 6,
                  display: 'inline-block',
                  marginBottom: 20,
                  border: '1px solid #ebe7df'
                }}>
                  Gợi ý từ ghép: <strong>{currentQuizQuestion.hintCompound.reading}</strong> ({currentQuizQuestion.hintCompound.meaning})
                </div>
              )}

              <div style={{
                fontSize: 12,
                fontWeight: 700,
                color: '#78716c',
                marginBottom: 16
              }}>
                Chọn chữ Hán tương ứng:
              </div>

              {/* 4 Lựa chọn chữ Hán thuần túy (Không hiển thị tiếng Việt ở các lựa chọn) */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: currentQuizQuestion.options.length <= 2 ? '1fr 1fr' : 'repeat(auto-fit, minmax(110px, 1fr))',
                gap: 12,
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
                      onClick={() => onSelectOption(optIdx)}
                      style={{
                        background: optBg,
                        border: optBorder,
                        borderRadius: 10,
                        padding: '14px 10px',
                        textAlign: 'center',
                        cursor: quizAnswerChecked ? 'default' : 'pointer',
                        transition: 'all 0.15s ease',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 6
                      }}
                    >
                      <span style={{
                        width: 22,
                        height: 22,
                        borderRadius: 11,
                        background: badgeBg,
                        color: badgeColor,
                        fontSize: 11,
                        fontWeight: 800,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}>
                        {optionLetter}
                      </span>

                      <span style={{
                        fontSize: 26,
                        fontWeight: 600,
                        color: optTextColor,
                        fontFamily: "'Hiragino Mincho ProN', 'Yu Mincho', serif"
                      }}>
                        {opt.kanji}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Giải thích sau khi trả lời kèm Mẹo nhớ chiết tự */}
              {quizAnswerChecked && (
                <div style={{
                  background: quizIsCorrect ? '#f0fdf4' : '#fef2f2',
                  border: `1px solid ${quizIsCorrect ? '#bbf7d0' : '#fecaca'}`,
                  borderRadius: 10,
                  padding: '14px 16px',
                  textAlign: 'left',
                  marginTop: 8
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <span style={{
                      fontWeight: 800,
                      fontSize: 14,
                      color: quizIsCorrect ? '#15803d' : (quizIsSkipped ? '#d97706' : '#b91c1c'),
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6
                    }}>
                      {quizIsCorrect ? (
                        <>
                          <Check style={{ width: 16, height: 16 }} />
                          <span>Chính xác!</span>
                        </>
                      ) : quizIsSkipped ? (
                        <>
                          <FastForward style={{ width: 16, height: 16 }} />
                          <span>Đã bỏ qua</span>
                        </>
                      ) : (
                        <>
                          <X style={{ width: 16, height: 16 }} />
                          <span>Chưa chính xác</span>
                        </>
                      )}
                    </span>
                    <button
                      onClick={() => onSpeak(currentQuizQuestion.item.kanji)}
                      style={{
                        background: '#ffffff',
                        border: '1px solid #d6d3d1',
                        borderRadius: 12,
                        padding: '3px 10px',
                        fontSize: 11,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        color: '#44403c',
                        fontWeight: 600
                      }}
                    >
                      <Volume2 style={{ width: 13, height: 13 }} />
                      <span>Nghe chữ Hán</span>
                    </button>
                  </div>

                  {currentQuizQuestion.item.mnemonicStory && (
                    <div style={{ fontSize: 13, color: '#334155', lineHeight: 1.5, marginTop: 4 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#ea580c', fontWeight: 800 }}>
                        <Lightbulb style={{ width: 14, height: 14 }} />
                        <span>Mẹo nhớ: </span>
                      </span>
                      {' '}{currentQuizQuestion.item.mnemonicStory}
                    </div>
                  )}

                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
                    <button
                      onClick={onNextQuestion}
                      style={{
                        padding: '7px 16px',
                        background: '#1c2536',
                        color: '#ffffff',
                        border: 'none',
                        borderRadius: 6,
                        fontWeight: 700,
                        fontSize: 13,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6
                      }}
                    >
                      <span>Tiếp theo</span>
                      <ArrowRight style={{ width: 14, height: 14 }} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Thanh điều khiển phụ & Phím tắt */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }}>
            <button
              onClick={onSkipCard}
              disabled={quizAnswerChecked}
              style={{
                padding: '8px 16px',
                background: '#ffffff',
                border: '1px solid #d6d3d1',
                borderRadius: 8,
                fontSize: 13,
                color: '#78716c',
                cursor: quizAnswerChecked ? 'default' : 'pointer'
              }}
            >
              Bỏ qua thẻ này (Phím Tab)
            </button>

            <div style={{ fontSize: 12, color: '#a8a29e' }}>
              Nhấn phím 1, 2, 3, 4 hoặc A, B, C, D để chọn đáp án
            </div>
          </div>
        </div>
      ) : (
        /* Tổng kết hoàn thành Dạng 2 */
        <KanjiQuizSummary
          correctCount={quizCorrectCount}
          totalQuestions={quizQuestions.length}
          wrongOrSkippedCount={wrongOrSkippedCount}
          onRestartWrongOrSkipped={onRestartWrongOrSkipped}
          onRestartAll={onRestartAll}
        />
      )}
    </div>
  );
};
