import React from 'react';
import { Check, Volume2, X } from 'lucide-react';
import { SakuraFallingBackground } from '../../components/SakuraFallingBackground';
import { GrammarQuizQuestion } from './grammarTypes';
import { GrammarShuffleToggle } from './GrammarUnitHeader';
import { GrammarQuizFeedback, GrammarQuizSummary } from './GrammarQuizResult';

interface GrammarQuizViewProps {
  quizFinished: boolean;
  currentQuestion?: GrammarQuizQuestion;
  quizActiveIndex: number;
  quizQuestionsCount: number;
  unitGrammarCount: number;
  isShuffle: boolean;
  quizCorrectCount: number;
  wrongOrSkippedCount: number;
  slideDirection: 'next' | 'prev';
  quizSelectedOptionIndex: number | null;
  quizAnswerChecked: boolean;
  quizIsCorrect: boolean;
  quizIsSkipped: boolean;
  onSetShuffle: (shuffle: boolean) => void;
  onReshuffle: () => void;
  onSpeakJapanese: (text: string) => void;
  onSelectOption: (optionIndex: number) => void;
  onSkipCard: () => void;
  onNextQuestion: () => void;
  onRestartWrongOrSkipped: () => void;
  onRestartAll: () => void;
}

export const GrammarQuizView: React.FC<GrammarQuizViewProps> = ({
  quizFinished,
  currentQuestion,
  quizActiveIndex,
  quizQuestionsCount,
  unitGrammarCount,
  isShuffle,
  quizCorrectCount,
  wrongOrSkippedCount,
  slideDirection,
  quizSelectedOptionIndex,
  quizAnswerChecked,
  quizIsCorrect,
  quizIsSkipped,
  onSetShuffle,
  onReshuffle,
  onSpeakJapanese,
  onSelectOption,
  onSkipCard,
  onNextQuestion,
  onRestartWrongOrSkipped,
  onRestartAll
}) => (
  <div>
    {!quizFinished && currentQuestion ? (
      <div style={{ maxWidth: 640, margin: '0 auto' }}>
        {/* Tiến trình và chế độ sắp xếp */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, fontSize: 13, color: '#78716c', flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontWeight: 600 }}>Câu {quizActiveIndex + 1} / {quizQuestionsCount}</span>
            <GrammarShuffleToggle
              isShuffle={isShuffle}
              onSetShuffle={onSetShuffle}
              onReshuffle={onReshuffle}
              orderedTitle="Câu hỏi theo thứ tự có sẵn"
              shuffleActiveTitle="Bấm để xáo trộn lại câu hỏi"
              shuffleInactiveTitle="Câu hỏi ngẫu nhiên"
              horizontalPadding={9}
            />
          </div>
          <div>
            Đúng: <strong style={{ color: '#2d6d4b' }}>{quizCorrectCount}</strong> | Sai & Bỏ qua: <strong style={{ color: '#c53d32' }}>{wrongOrSkippedCount}</strong>
          </div>
        </div>
        <div style={{ width: '100%', height: 4, background: '#e7e3da', borderRadius: 2, marginBottom: 16, overflow: 'hidden' }}>
          <div style={{
            width: `${((quizActiveIndex + 1) / quizQuestionsCount) * 100}%`,
            height: '100%',
            background: '#2563eb',
            transition: 'width 0.2s ease'
          }} />
        </div>

        {/* Khung thẻ câu hỏi trắc nghiệm nhìn ví dụ */}
        <div
          key={quizActiveIndex}
          className="grammar-quiz-card"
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

          {/* Nút phát âm câu ví dụ */}
          <button
            onClick={() => onSpeakJapanese(currentQuestion.exampleJp)}
            title="Phát âm câu ví dụ"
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
              gap: 6
            }}
          >
            <Volume2 size={14} /> Nghe câu
          </button>

          {/* Nội dung câu ví dụ điển hình */}
          <div style={{ position: 'relative', zIndex: 2, width: '100%', maxWidth: 560 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#78716c', letterSpacing: '1px', textTransform: 'uppercase', marginBottom: 6 }}>
              例文 · CÂU VÍ DỤ ĐIỂN HÌNH
            </div>

            <div className="grammar-quiz-example" style={{
              fontSize: 23,
              fontWeight: 900,
              color: '#1c2536',
              lineHeight: 1.5,
              fontFamily: "'Hiragino Mincho ProN', 'Yu Mincho', serif",
              marginBottom: 8
            }}>
              {currentQuestion.exampleJp}
            </div>

            <div style={{
              fontSize: 14,
              color: '#57534e',
              marginBottom: 16,
              lineHeight: 1.4
            }}>
              {currentQuestion.exampleVi}
            </div>

            <div style={{
              fontSize: 12,
              fontWeight: 700,
              color: '#9c2a2a',
              background: '#fef2f2',
              padding: '4px 12px',
              borderRadius: 16,
              display: 'inline-block',
              marginBottom: 20,
              border: '1px solid #fee2e2'
            }}>
              Chọn mẫu ngữ pháp được sử dụng trong câu trên:
            </div>

            {/* 4 Lựa chọn (hoặc ít hơn tùy bài) */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: currentQuestion.options.length <= 2 ? '1fr' : 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: 10,
              width: '100%',
              marginBottom: 16
            }}>
              {currentQuestion.options.map((opt, optIdx) => {
                const optionLetter = String.fromCharCode(65 + optIdx); // 'A', 'B', 'C', 'D'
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
                    className="grammar-quiz-option"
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
                      boxShadow: '0 1px 3px rgba(0,0,0,0.02)'
                    }}
                    onMouseEnter={e => {
                      if (!quizAnswerChecked) {
                        e.currentTarget.style.borderColor = '#2563eb';
                        e.currentTarget.style.transform = 'translateY(-1px)';
                      }
                    }}
                    onMouseLeave={e => {
                      if (!quizAnswerChecked) {
                        e.currentTarget.style.borderColor = '#e2e8f0';
                        e.currentTarget.style.transform = 'translateY(0)';
                      }
                    }}
                  >
                    <span style={{
                      width: 26,
                      height: 26,
                      borderRadius: 6,
                      background: badgeBg,
                      color: badgeColor,
                      fontSize: 12,
                      fontWeight: 900,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0
                    }}>
                      {optionLetter}
                    </span>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{
                        fontSize: 16,
                        fontWeight: 800,
                        color: optTextColor,
                        fontFamily: "'Hiragino Mincho ProN', 'Yu Mincho', serif",
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}>
                        {opt.pattern}
                      </div>
                    </div>

                    {quizAnswerChecked && opt.isCorrect && (
                      <Check size={18} color="#16a34a" strokeWidth={3} />
                    )}
                    {quizAnswerChecked && isSelected && !opt.isCorrect && (
                      <X size={18} color="#dc2626" strokeWidth={3} />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Khi CHƯA kiểm tra: Nút Bỏ qua */}
            {!quizAnswerChecked && (
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
                <button
                  type="button"
                  onClick={onSkipCard}
                  style={{
                    padding: '8px 20px',
                    background: '#faf8f5',
                    color: '#78716c',
                    border: '1px solid #d6d3d1',
                    borderRadius: 8,
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: 'pointer'
                  }}
                >
                  Bỏ qua (Tab)
                </button>
              </div>
            )}

            {/* Khi ĐÃ kiểm tra: Khung kết quả chi tiết & Thanh đếm ngược 5s */}
            {quizAnswerChecked && (
              <GrammarQuizFeedback
                currentQuestion={currentQuestion}
                quizIsCorrect={quizIsCorrect}
                quizIsSkipped={quizIsSkipped}
                onNextQuestion={onNextQuestion}
              />
            )}
          </div>
        </div>

        {/* Hướng dẫn phím bấm */}
        <div style={{ textAlign: 'center', marginTop: 10, fontSize: 12, color: '#a8a29e' }}>
          Bấm phím 1, 2, 3, 4 hoặc A, B, C, D để chọn đáp án · Phím Tab để bỏ qua · Phím Enter để chuyển tiếp
        </div>
      </div>
    ) : (
      /* Tổng kết Dạng 2 */
      <GrammarQuizSummary
        quizCorrectCount={quizCorrectCount}
        wrongOrSkippedCount={wrongOrSkippedCount}
        unitGrammarCount={unitGrammarCount}
        onRestartWrongOrSkipped={onRestartWrongOrSkipped}
        onRestartAll={onRestartAll}
      />
    )}
  </div>
);
