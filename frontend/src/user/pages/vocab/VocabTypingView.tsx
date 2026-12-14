import React from 'react';
import { Volume2, RotateCcw, ArrowRight } from 'lucide-react';
import { VocabularyItem } from '../../types/kizuna';
import { SakuraFallingBackground } from '../../components/SakuraFallingBackground';
import { VocabShuffleToggle } from './VocabShuffleToggle';

interface VocabTypingViewProps {
  isShuffle: boolean;
  slideDirection: 'next' | 'prev';
  unitWordCount: number;
  typingStudyList: VocabularyItem[];
  typingActiveIndex: number;
  typingInput: string;
  typingAnswerChecked: boolean;
  typingIsCorrect: boolean;
  typingIsSkipped: boolean;
  typingWrongCount: number;
  typingSkippedCount: number;
  typingCorrectCount: number;
  typingFinished: boolean;
  onTypingInputChange: (value: string) => void;
  onSetShuffle: (shuffle: boolean) => void;
  onReshuffle: () => void;
  onSpeakJapanese: (text: string) => void;
  onCheckTypingAnswer: (e?: React.FormEvent) => void;
  onSkipTypingCard: () => void;
  onNextTypingQuestion: () => void;
  onRestartWrongOrSkippedTyping: () => void;
  onRestartAllTyping: () => void;
}

export const VocabTypingView: React.FC<VocabTypingViewProps> = ({
  isShuffle,
  slideDirection,
  unitWordCount,
  typingStudyList,
  typingActiveIndex,
  typingInput,
  typingAnswerChecked,
  typingIsCorrect,
  typingIsSkipped,
  typingWrongCount,
  typingSkippedCount,
  typingCorrectCount,
  typingFinished,
  onTypingInputChange,
  onSetShuffle,
  onReshuffle,
  onSpeakJapanese,
  onCheckTypingAnswer,
  onSkipTypingCard,
  onNextTypingQuestion,
  onRestartWrongOrSkippedTyping,
  onRestartAllTyping
}) => {
  const activeItem = typingStudyList[typingActiveIndex];
  const wrongOrSkippedTotal = typingWrongCount + typingSkippedCount;

  return (
    <div>
      {!typingFinished && activeItem ? (
        <div style={{ maxWidth: 640, margin: '0 auto' }}>
          {/* Tiến trình và chế độ sắp xếp */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, fontSize: 13, color: '#78716c', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 600 }}>Thẻ {typingActiveIndex + 1} / {typingStudyList.length}</span>
              <VocabShuffleToggle
                isShuffle={isShuffle}
                onSetShuffle={onSetShuffle}
                onReshuffle={onReshuffle}
                orderedTitle="Thẻ theo thứ tự có sẵn"
                shuffleTitle="Thẻ ngẫu nhiên"
                reshuffleTitle="Bấm để xáo trộn lại thẻ"
                paddingX={9}
              />
            </div>
            <div>
              Đúng: <strong style={{ color: '#2d6d4b' }}>{typingCorrectCount}</strong> | Sai & Bỏ qua: <strong style={{ color: '#c53d32' }}>{wrongOrSkippedTotal}</strong>
            </div>
          </div>
          <div style={{ width: '100%', height: 4, background: '#e7e3da', borderRadius: 2, marginBottom: 16, overflow: 'hidden' }}>
            <div style={{
              width: `${((typingActiveIndex + 1) / Math.max(1, typingStudyList.length)) * 100}%`,
              height: '100%',
              background: '#2d6d4b',
              transition: 'width 0.2s ease'
            }} />
          </div>

          {/* Khung thẻ câu hỏi gõ Hiragana */}
          <div
            key={typingActiveIndex}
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
              color: '#2d6d4b',
              background: 'rgba(241, 248, 243, 0.9)',
              border: '1px solid #c6e2ce',
              padding: '2px 8px',
              borderRadius: 4,
              fontFamily: 'serif',
              zIndex: 2
            }}>
              3 · 仮名 (GÕ GHI NHỚ)
            </span>

            {/* Nút phát âm */}
            <button
              onClick={() => onSpeakJapanese(activeItem.reading || activeItem.term)}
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

            {/* Từ vựng câu hỏi */}
            <div style={{ position: 'relative', zIndex: 2, width: '100%', maxWidth: 500 }}>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#78716c', letterSpacing: '1px', textTransform: 'uppercase', marginBottom: 6 }}>
                単語 · TỪ VỰNG TIẾNG NHẬT
              </div>

              <div style={{
                fontSize: 36,
                fontWeight: 900,
                color: '#1c2536',
                lineHeight: 1.2,
                fontFamily: "'Hiragino Mincho ProN', 'Yu Mincho', serif",
                marginBottom: 6
              }}>
                {activeItem.term}
              </div>

              {activeItem.sinoVietnamese && (
                <div style={{ fontSize: 13, fontWeight: 700, color: '#78716c', marginBottom: 8 }}>
                  〔 {activeItem.sinoVietnamese} 〕
                </div>
              )}

              <div style={{ fontSize: 15, fontWeight: 700, color: '#9c2a2a', marginBottom: 20 }}>
                {activeItem.vietnameseMeaning}
              </div>

              {/* Khi CHƯA kiểm tra: Form nhập Hiragana */}
              {!typingAnswerChecked ? (
                <form onSubmit={onCheckTypingAnswer} style={{ width: '100%', maxWidth: 420, margin: '0 auto' }}>
                  <div style={{ marginBottom: 14 }}>
                    <input
                      key={typingActiveIndex}
                      type="text"
                      autoFocus
                      placeholder="Nhập Hiragana cách đọc..."
                      value={typingInput}
                      onChange={e => onTypingInputChange(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '12px 16px',
                        fontSize: 17,
                        fontWeight: 700,
                        borderRadius: 10,
                        border: '2px solid #d6d3d1',
                        outline: 'none',
                        textAlign: 'center',
                        background: '#faf8f5',
                        color: '#1c2536',
                        transition: 'border 0.2s ease'
                      }}
                      onFocus={e => e.target.style.borderColor = '#2d6d4b'}
                      onBlur={e => e.target.style.borderColor = '#d6d3d1'}
                    />
                  </div>

                  <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
                    <button
                      type="button"
                      onClick={onSkipTypingCard}
                      style={{
                        padding: '9px 20px',
                        background: '#faf8f5',
                        color: '#78716c',
                        border: '1px solid #d6d3d1',
                        borderRadius: 8,
                        fontWeight: 700,
                        fontSize: 13,
                        cursor: 'pointer'
                      }}
                    >
                      Bỏ qua (Tab)
                    </button>

                    <button
                      type="submit"
                      disabled={!typingInput.trim()}
                      style={{
                        padding: '9px 26px',
                        background: '#2d6d4b',
                        color: '#ffffff',
                        fontWeight: 700,
                        fontSize: 13,
                        borderRadius: 8,
                        border: 'none',
                        cursor: typingInput.trim() ? 'pointer' : 'not-allowed',
                        opacity: typingInput.trim() ? 1 : 0.6
                      }}
                    >
                      Kiểm tra (Enter)
                    </button>
                  </div>
                </form>
              ) : (
                /* Khi ĐÃ kiểm tra: Hiển thị kết quả chi tiết */
                <div style={{
                  width: '100%',
                  padding: '16px 20px',
                  borderRadius: 12,
                  background: typingIsCorrect ? '#f1f8f3' : typingIsSkipped ? '#fffbeb' : '#fdf2f0',
                  border: `1.5px solid ${typingIsCorrect ? '#c6e2ce' : typingIsSkipped ? '#fde68a' : '#f3d5d2'}`,
                  textAlign: 'center',
                  position: 'relative',
                  zIndex: 2,
                  boxShadow: '0 4px 14px rgba(0,0,0,0.03)',
                  animation: 'resultSlideUp 0.28s cubic-bezier(0.16, 1, 0.3, 1) both'
                }}>
                  <div style={{
                    display: 'inline-block',
                    padding: '3px 12px',
                    borderRadius: 12,
                    fontWeight: 800,
                    fontSize: 12,
                    background: typingIsCorrect ? 'rgba(45, 109, 75, 0.12)' : typingIsSkipped ? 'rgba(217, 119, 6, 0.12)' : 'rgba(197, 61, 50, 0.12)',
                    color: typingIsCorrect ? '#2d6d4b' : typingIsSkipped ? '#b45309' : '#c53d32',
                    marginBottom: 8
                  }}>
                    {typingIsCorrect ? '✓ Chính xác!' : typingIsSkipped ? 'Đã bỏ qua' : '✕ Chưa chính xác!'}
                  </div>

                  {!typingIsCorrect && !typingIsSkipped && typingInput.trim() && (
                    <div style={{ fontSize: 13, color: '#78716c', marginBottom: 6 }}>
                      Bạn đã nhập: <span style={{ textDecoration: 'line-through', color: '#c53d32', fontWeight: 600 }}>{typingInput}</span>
                    </div>
                  )}

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                    <span style={{ fontSize: 24, fontWeight: 900, color: '#1c2536' }}>
                      {activeItem.term}
                    </span>
                    <span style={{ fontSize: 20, color: '#2d6d4b', fontWeight: 800 }}>
                      = {activeItem.reading}
                    </span>
                  </div>

                  {activeItem.exampleSentenceJp && (
                    <div style={{
                      marginTop: 10,
                      paddingTop: 10,
                      borderTop: '1px dashed #d6d3d1',
                      fontSize: 13,
                      textAlign: 'left'
                    }}>
                      <div style={{ fontWeight: 600, color: '#1c2536', marginBottom: 2 }}>
                        {activeItem.exampleSentenceJp}
                      </div>
                      <div style={{ color: '#78716c', fontSize: 12 }}>
                        {activeItem.exampleSentenceVi}
                      </div>
                    </div>
                  )}

                  <div style={{ marginTop: 14 }}>
                    <button
                      type="button"
                      onClick={onNextTypingQuestion}
                      style={{
                        padding: '9px 28px',
                        background: '#1c2536',
                        color: '#ffffff',
                        fontWeight: 700,
                        fontSize: 14,
                        borderRadius: 8,
                        border: 'none',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6
                      }}
                    >
                      <span>Tiếp theo</span>
                      <ArrowRight size={14} />
                    </button>

                    <div style={{
                      width: 140,
                      height: 3,
                      background: 'rgba(0,0,0,0.08)',
                      borderRadius: 2,
                      overflow: 'hidden',
                      margin: '8px auto 0 auto'
                    }}>
                      <div style={{
                        height: '100%',
                        background: typingIsCorrect ? '#2d6d4b' : typingIsSkipped ? '#d97706' : '#c53d32',
                        animation: 'autoCountdown3s 3.2s linear forwards'
                      }} />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Màn hình Tổng kết Dạng 3 */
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
            Hoàn thành bài gõ ghi nhớ Hiragana
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, margin: '20px 0' }}>
            <div style={{ background: '#f1f8f3', border: '1px solid #c6e2ce', borderRadius: 8, padding: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#2d6d4b' }}>正解 · ĐÚNG</div>
              <div style={{ fontSize: 26, fontWeight: 900, color: '#2d6d4b', marginTop: 4 }}>
                {typingCorrectCount}
              </div>
            </div>

            <div style={{ background: '#fdf2f0', border: '1px solid #f3d5d2', borderRadius: 8, padding: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#c53d32' }}>SAI & BỎ QUA</div>
              <div style={{ fontSize: 26, fontWeight: 900, color: '#c53d32', marginTop: 4 }}>
                {wrongOrSkippedTotal}
              </div>
              {wrongOrSkippedTotal > 0 && (
                <div style={{ fontSize: 11, color: '#78716c', marginTop: 2 }}>
                  Sai: {typingWrongCount} · Bỏ qua: {typingSkippedCount}
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {wrongOrSkippedTotal > 0 && (
              <button
                onClick={onRestartWrongOrSkippedTyping}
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
                <RotateCcw size={16} /> Làm lại các thẻ sai & bỏ qua ({wrongOrSkippedTotal} câu)
              </button>
            )}

            <button
              onClick={onRestartAllTyping}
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
