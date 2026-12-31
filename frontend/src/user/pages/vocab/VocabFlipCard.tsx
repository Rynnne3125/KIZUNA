import React from 'react';
import { Volume2 } from 'lucide-react';
import { VocabularyItem } from '../../types/kizuna';
import { SakuraFallingBackground } from '../../components/SakuraFallingBackground';
import { SaveToSrsButton } from '../../components/SaveToSrsButton';
import { isCardFailed, type SavedSrsCard } from '../../services/savedCardsService';

interface VocabFlipCardProps {
  item: VocabularyItem;
  activeIndex: number;
  slideDirection: 'next' | 'prev';
  isFullscreen: boolean;
  isDragging: boolean;
  dragX: number;
  isFlipped: boolean;
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerMove: (e: React.PointerEvent) => void;
  onPointerUp: (e: React.PointerEvent) => void;
  onPointerCancel: () => void;
  onSpeakJapanese: (text: string) => void;
  savedCard?: SavedSrsCard;
  saveBusy?: boolean;
  onToggleSave: () => void;
}

export const VocabFlipCard: React.FC<VocabFlipCardProps> = ({
  item,
  activeIndex,
  slideDirection,
  isFullscreen,
  isDragging,
  dragX,
  isFlipped,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onSpeakJapanese,
  savedCard,
  saveBusy = false,
  onToggleSave
}) => {
  return (
    <div
      key={activeIndex}
      style={{
        perspective: 1000,
        width: '100%',
        minHeight: isFullscreen ? 410 : 380,
        position: 'relative',
        animation: `${slideDirection === 'next' ? 'cardSlideInNext' : 'cardSlideInPrev'} 0.32s cubic-bezier(0.22, 1, 0.36, 1) both`
      }}
    >
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        style={{
          position: 'relative',
          width: '100%',
          minHeight: isFullscreen ? 410 : 380,
          cursor: isDragging ? 'grabbing' : 'pointer',
          transformStyle: 'preserve-3d',
          transition: isDragging ? 'none' : 'transform 0.45s cubic-bezier(0.4, 0, 0.2, 1)',
          transform: `translateX(${dragX}px) rotate(${dragX * 0.04}deg) ${isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)'}`,
          touchAction: 'pan-y',
          userSelect: 'none'
        }}
      >
        {/* Visual Feedback Badge khi vuốt sang phải: ĐÃ HỌC */}
        {dragX > 20 && (
          <div style={{
            position: 'absolute',
            top: 20,
            left: 20,
            background: '#16a34a',
            color: '#ffffff',
            padding: '6px 14px',
            borderRadius: 8,
            fontWeight: 800,
            fontSize: 13,
            letterSpacing: '0.5px',
            boxShadow: '0 4px 12px rgba(22, 163, 74, 0.35)',
            opacity: Math.min(1, (dragX - 20) / 40),
            transform: 'rotate(-8deg)',
            zIndex: 30,
            pointerEvents: 'none'
          }}>
            ✓ ĐÃ HỌC
          </div>
        )}

        {/* Visual Feedback Badge khi vuốt sang trái: CHƯA HỌC */}
        {dragX < -20 && (
          <div style={{
            position: 'absolute',
            top: 20,
            right: 20,
            background: '#dc2626',
            color: '#ffffff',
            padding: '6px 14px',
            borderRadius: 8,
            fontWeight: 800,
            fontSize: 13,
            letterSpacing: '0.5px',
            boxShadow: '0 4px 12px rgba(220, 38, 38, 0.35)',
            opacity: Math.min(1, (-dragX - 20) / 40),
            transform: 'rotate(8deg)',
            zIndex: 30,
            pointerEvents: 'none'
          }}>
            ✕ CHƯA HỌC
          </div>
        )}

        {/* MẶT TRƯỚC: 単語 (Chữ Hán & Hiragana) */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(150deg, #ffffff 0%, #fdfbf7 100%)',
            borderRadius: 20,
            border: '1.5px solid #e7dfd5',
            padding: '40px 28px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            boxShadow: '0 12px 30px -4px rgba(44, 30, 20, 0.06), 0 4px 10px -2px rgba(44, 30, 20, 0.03)',
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            overflow: 'hidden'
          }}
        >
          <SakuraFallingBackground />

          {/* Hanko Seal Mặt trước */}
          <span style={{
            position: 'absolute',
            top: 16,
            left: 16,
            fontSize: 11,
            fontWeight: 900,
            color: '#c53d32',
            background: 'rgba(255, 252, 251, 0.85)',
            border: '1px solid #c53d32',
            padding: '2px 8px',
            borderRadius: 4,
            fontFamily: 'serif',
            zIndex: 2
          }}>
            1 · 単語 (TỪ VỰNG)
          </span>

          <div style={{ position: 'absolute', top: 16, right: 16, zIndex: 2, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <SaveToSrsButton
              saved={Boolean(savedCard)}
              isUnlearned={savedCard ? isCardFailed(savedCard) : false}
              busy={saveBusy}
              onClick={onToggleSave}
            />
            <button
              onClick={(e) => {
                e.stopPropagation();
                onSpeakJapanese(item.reading || item.term);
              }}
              title="Phát âm từ"
              style={{
                background: '#faf8f5',
                border: '1px solid #d6d3d1',
                padding: '5px 12px',
                borderRadius: 20,
                cursor: 'pointer',
                fontSize: 12,
                fontWeight: 600,
                color: '#44403c',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5
              }}
            >
              <Volume2 size={13} />
              <span>Phát âm</span>
            </button>
          </div>

          <div style={{ position: 'relative', zIndex: 2 }}>
            <div style={{ fontSize: isFullscreen ? 54 : 46, fontWeight: 900, color: '#1c2536', marginBottom: 8, letterSpacing: '1px', fontFamily: "'Hiragino Mincho ProN', 'Yu Mincho', serif" }}>
              {item.term}
            </div>
            <div style={{ fontSize: isFullscreen ? 24 : 20, fontWeight: 700, color: '#2d6d4b', marginBottom: 6 }}>
              {item.reading}
            </div>
            {item.sinoVietnamese && (
              <div style={{ fontSize: 13, fontWeight: 700, color: '#78716c', letterSpacing: '1px' }}>
                〔 {item.sinoVietnamese} 〕
              </div>
            )}
          </div>
        </div>

        {/* MẶT SAU: 意味 (Nghĩa tiếng Việt & Câu ví dụ) */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(150deg, #ffffff 0%, #fdfbf7 100%)',
            borderRadius: 20,
            border: '1.5px solid #e7dfd5',
            padding: '40px 28px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            boxShadow: '0 12px 30px -4px rgba(44, 30, 20, 0.06), 0 4px 10px -2px rgba(44, 30, 20, 0.03)',
            transform: 'rotateY(180deg)',
            backfaceVisibility: 'hidden',
            WebkitBackfaceVisibility: 'hidden',
            overflow: 'hidden'
          }}
        >
          <SakuraFallingBackground />

          {/* Hanko Seal Mặt sau */}
          <span style={{
            position: 'absolute',
            top: 16,
            left: 16,
            fontSize: 11,
            fontWeight: 900,
            color: '#2563eb',
            background: 'rgba(248, 250, 255, 0.85)',
            border: '1px solid #bfdbfe',
            padding: '2px 8px',
            borderRadius: 4,
            fontFamily: 'serif',
            zIndex: 2
          }}>
            1 · 意味 (Ý NGHĨA)
          </span>

          <div style={{ position: 'absolute', top: 16, right: 16, zIndex: 2, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <SaveToSrsButton
              saved={Boolean(savedCard)}
              isUnlearned={savedCard ? isCardFailed(savedCard) : false}
              busy={saveBusy}
              onClick={onToggleSave}
            />
            <button
              onClick={(e) => {
                e.stopPropagation();
                onSpeakJapanese(item.reading || item.term);
              }}
              title="Phát âm"
              style={{
                background: '#faf8f5',
                border: '1px solid #d6d3d1',
                padding: '5px 12px',
                borderRadius: 20,
                cursor: 'pointer',
                fontSize: 12,
                fontWeight: 600,
                color: '#44403c',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5
              }}
            >
              <Volume2 size={13} />
              <span>Phát âm</span>
            </button>
          </div>

          <div style={{ position: 'relative', zIndex: 2, width: '100%' }}>
            <div style={{ fontSize: isFullscreen ? 28 : 25, fontWeight: 800, color: '#9c2a2a', marginBottom: 16 }}>
              {item.vietnameseMeaning}
            </div>

            {item.exampleSentenceJp && (
              <div style={{
                background: 'rgba(250, 248, 245, 0.9)',
                padding: '12px 16px',
                borderRadius: 10,
                border: '1px solid #ebe7df',
                borderLeft: '3px solid #c53d32',
                textAlign: 'left',
                maxWidth: 500,
                margin: '0 auto',
                width: '100%'
              }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 6, marginBottom: 3 }}>
                  <div style={{ fontWeight: 700, color: '#1c2536', fontSize: 13 }}>
                    {item.exampleSentenceJp}
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onSpeakJapanese(item.exampleSentenceJp || '');
                    }}
                    style={{ background: 'transparent', border: 'none', padding: 0, color: '#78716c', cursor: 'pointer' }}
                  >
                    <Volume2 size={13} />
                  </button>
                </div>
                <div style={{ color: '#57534e', fontSize: 12 }}>
                  {item.exampleSentenceVi}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
