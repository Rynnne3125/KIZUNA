import React from 'react';
import { AlertTriangle, Volume2 } from 'lucide-react';
import { GrammarItem } from '../../types/kizuna';
import { SakuraFallingBackground } from '../../components/SakuraFallingBackground';
import { SaveToSrsButton } from '../../components/SaveToSrsButton';
import { isCardFailed, type SavedSrsCard } from '../../services/savedCardsService';

interface GrammarFlipCardProps {
  item: GrammarItem;
  cardKey: number;
  slideDirection: 'next' | 'prev';
  isFlipped: boolean;
  dragX: number;
  isDragging: boolean;
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerMove: (e: React.PointerEvent) => void;
  onPointerUp: (e: React.PointerEvent) => void;
  onPointerCancel: () => void;
  onSpeakJapanese: (text: string) => void;
  savedCard?: SavedSrsCard;
  saveBusy?: boolean;
  onToggleSave: () => void;
}

export const GrammarFlipCard: React.FC<GrammarFlipCardProps> = ({
  item,
  cardKey,
  slideDirection,
  isFlipped,
  dragX,
  isDragging,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onSpeakJapanese,
  savedCard,
  saveBusy = false,
  onToggleSave
}) => (
  <div
    key={cardKey}
    className="grammar-flashcard-container"
    style={{
      perspective: 1000,
      width: '100%',
      minHeight: 380,
      animation: `${slideDirection === 'next' ? 'cardSlideInNext' : 'cardSlideInPrev'} 0.32s cubic-bezier(0.22, 1, 0.36, 1) both`
    }}
  >
    <div
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      className="grammar-flashcard-container"
      style={{
        position: 'relative',
        width: '100%',
        minHeight: 380,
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

      {/* MẶT TRƯỚC: Mẫu ngữ pháp & Công thức */}
      <div
        className="grammar-flashcard-front"
        style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(150deg, #ffffff 0%, #fdfbf7 100%)',
          borderRadius: 20,
          border: '1.5px solid #e7dfd5',
          padding: '40px 32px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          backfaceVisibility: 'hidden',
          WebkitBackfaceVisibility: 'hidden',
          boxShadow: '0 12px 30px -4px rgba(44, 30, 20, 0.06), 0 4px 10px -2px rgba(44, 30, 20, 0.03)',
          overflow: 'hidden'
        }}
      >
        <SakuraFallingBackground />

        <span style={{
          position: 'absolute',
          top: 16,
          left: 16,
          fontSize: 11,
          fontWeight: 900,
          color: '#c53d32',
          background: 'rgba(253, 242, 240, 0.85)',
          border: '1px solid #f3d5d2',
          padding: '2px 8px',
          borderRadius: 4,
          fontFamily: 'serif',
          zIndex: 2
        }}>
          1 · 復習 (ÔN TẬP)
        </span>

        <div style={{ position: 'absolute', top: 16, right: 16, zIndex: 2, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <SaveToSrsButton
            saved={Boolean(savedCard)}
            isUnlearned={savedCard ? isCardFailed(savedCard) : false}
            busy={saveBusy}
            onClick={onToggleSave}
          />
          <button
            onClick={e => {
              e.stopPropagation();
              onSpeakJapanese(item.pattern || item.masterExampleJp);
            }}
            title="Phát âm cấu trúc ngữ pháp"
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
          <div className="pattern-big" style={{
            fontSize: 26,
            fontWeight: 900,
            color: '#1c2536',
            marginBottom: 14,
            letterSpacing: '0.5px',
            fontFamily: "'Hiragino Mincho ProN', 'Yu Mincho', serif"
          }}>
            {item.pattern}
          </div>

          {item.structure && (
            <div style={{
              fontSize: 14,
              fontWeight: 700,
              color: '#1e3a8a',
              background: '#eff6ff',
              padding: '6px 14px',
              borderRadius: 6,
              border: '1px solid #bfdbfe',
              display: 'inline-block',
              marginBottom: 16
            }}>
              {item.structure}
            </div>
          )}

          <div style={{ fontSize: 12, color: '#a8a29e', marginTop: 12 }}>
            Chạm vào thẻ hoặc bấm phím Space để lật mặt sau
          </div>
        </div>
      </div>

      {/* MẶT SAU: Ý nghĩa tiếng Việt, Giải thích & Ví dụ */}
      <div
        className="grammar-flashcard-back"
        style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(150deg, #fdfbf7 0%, #ffffff 100%)',
          borderRadius: 20,
          border: '1.5px solid #e7dfd5',
          padding: '32px 28px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          textAlign: 'left',
          backfaceVisibility: 'hidden',
          WebkitBackfaceVisibility: 'hidden',
          transform: 'rotateY(180deg)',
          boxShadow: '0 12px 30px -4px rgba(44, 30, 20, 0.06), 0 4px 10px -2px rgba(44, 30, 20, 0.03)',
          overflowY: 'auto'
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <span style={{
            fontSize: 11,
            fontWeight: 900,
            color: '#2d6d4b',
            background: 'rgba(241, 248, 243, 0.85)',
            border: '1px solid #c6e2ce',
            padding: '2px 8px',
            borderRadius: 4,
            fontFamily: 'serif'
          }}>
            意味 · Ý NGHĨA
          </span>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <SaveToSrsButton
              compact
              saved={Boolean(savedCard)}
              isUnlearned={savedCard ? isCardFailed(savedCard) : false}
              busy={saveBusy}
              onClick={onToggleSave}
            />
            <button
              onClick={e => {
                e.stopPropagation();
                onSpeakJapanese(item.masterExampleJp);
              }}
              title="Phát âm câu ví dụ"
              style={{
                background: '#faf8f5',
                border: '1px solid #d6d3d1',
                padding: '4px 10px',
                borderRadius: 16,
                cursor: 'pointer',
                fontSize: 11,
                fontWeight: 600,
                color: '#44403c',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5
              }}
            >
              <Volume2 size={12} />
              <span>Phát âm ví dụ</span>
            </button>
          </div>
        </div>

        <div style={{ fontSize: 18, fontWeight: 900, color: '#c53d32', marginBottom: 8 }}>
          {item.titleVi}
        </div>

        <div style={{ fontSize: 13, color: '#334155', lineHeight: 1.5, marginBottom: 12 }}>
          {item.explanation}
        </div>

        {item.commonMistake && (
          <div style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: 6,
            padding: '8px 10px',
            fontSize: 12,
            color: '#7f1d1d',
            marginBottom: 12,
            display: 'flex',
            alignItems: 'flex-start',
            gap: 6
          }}>
            <AlertTriangle size={14} color="#ef4444" style={{ flexShrink: 0, marginTop: 1 }} />
            <span>{item.commonMistake}</span>
          </div>
        )}

        {item.masterExampleJp && (
          <div style={{
            background: '#faf8f5',
            border: '1px solid #ebe7df',
            borderLeft: '3px solid #2d6d4b',
            borderRadius: 6,
            padding: '8px 12px'
          }}>
            <div style={{ fontWeight: 700, color: '#1c2536', fontSize: 13, marginBottom: 2 }}>
              {item.masterExampleJp}
            </div>
            <div style={{ color: '#57534e', fontSize: 12 }}>
              {item.masterExampleVi}
            </div>
          </div>
        )}
      </div>
    </div>
  </div>
);
