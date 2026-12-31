import React from 'react';
import { Lightbulb, Volume2 } from 'lucide-react';
import { KanjiItem } from '../../types/kizuna';
import { SakuraFallingBackground } from '../../components/SakuraFallingBackground';
import { SaveToSrsButton } from '../../components/SaveToSrsButton';
import { isCardFailed, type SavedSrsCard } from '../../services/savedCardsService';
import { JlptLevelKey } from './kanjiConstants';

interface KanjiFlipCardProps {
  item: KanjiItem;
  flipActiveIndex: number;
  selectedLevel: JlptLevelKey;
  slideDirection: 'next' | 'prev';
  isDragging: boolean;
  dragX: number;
  isFlipped: boolean;
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerMove: (e: React.PointerEvent) => void;
  onPointerUp: (e: React.PointerEvent) => void;
  onPointerCancel: () => void;
  onSpeak: (text: string) => void;
  savedCard?: SavedSrsCard;
  saveBusy?: boolean;
  onToggleSave: () => void;
}

export const KanjiFlipCard: React.FC<KanjiFlipCardProps> = ({
  item,
  flipActiveIndex,
  selectedLevel,
  slideDirection,
  isDragging,
  dragX,
  isFlipped,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onSpeak,
  savedCard,
  saveBusy = false,
  onToggleSave
}) => {
  return (
    <div
      key={flipActiveIndex}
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

        {/* MẶT TRƯỚC: Chữ Hán to, số nét, âm đọc */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backfaceVisibility: 'hidden',
            background: 'linear-gradient(150deg, #ffffff 0%, #fdfbf7 100%)',
            borderRadius: 20,
            border: '1.5px solid #e7dfd5',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 32,
            textAlign: 'center',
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
            background: 'rgba(253, 242, 240, 0.9)',
            border: '1px solid #f3d5d2',
            padding: '2px 8px',
            borderRadius: 4,
            fontFamily: 'serif',
            zIndex: 2
          }}>
            1 · 復習 (ÔN TẬP CHỮ HÁN)
          </span>

          <div style={{ position: 'absolute', top: 16, right: 16, zIndex: 2, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <SaveToSrsButton
              saved={Boolean(savedCard)}
              isUnlearned={savedCard ? isCardFailed(savedCard) : false}
              busy={saveBusy}
              onClick={onToggleSave}
            />
            <span style={{
              fontSize: 12,
              color: '#78716c',
              background: 'rgba(244, 242, 238, 0.9)',
              padding: '2px 8px',
              borderRadius: 12
            }}>
              {item.strokeCount} nét
            </span>
          </div>

          <div style={{ position: 'relative', zIndex: 2, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div style={{
              fontSize: 104,
              fontWeight: 600,
              color: '#1c2536',
              fontFamily: "'Hiragino Mincho ProN', 'Yu Mincho', serif",
              lineHeight: 1.1,
              marginBottom: 10
            }}>
              {item.kanji}
            </div>

            <button
              onClick={(e) => {
                e.stopPropagation();
                onSpeak(item.kanji);
              }}
              style={{
                background: 'rgba(255, 255, 255, 0.9)',
                border: '1px solid #d6d3d1',
                borderRadius: 20,
                padding: '5px 14px',
                fontSize: 13,
                color: '#1c2536',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                marginBottom: 16,
                fontWeight: 600
              }}
            >
              <Volume2 style={{ width: 14, height: 14 }} />
              <span>Nghe phát âm</span>
            </button>

            <div style={{ fontSize: 12, color: '#a8a29e', marginTop: 12 }}>
              Nhấp chuột hoặc nhấn phím Space để lật xem nghĩa & mẹo nhớ
            </div>
          </div>
        </div>

        {/* MẶT SAU: Âm Hán Việt, Nghĩa, Mẹo nhớ chiết tự bộ thủ, On/Kun & Từ ghép */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backfaceVisibility: 'hidden',
            transform: 'rotateY(180deg)',
            background: '#ffffff',
            borderRadius: 20,
            border: '1.5px solid #fed7aa',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: 24,
            boxShadow: '0 12px 30px -4px rgba(44, 30, 20, 0.06)',
            overflowY: 'auto'
          }}
        >
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: '#c53d32' }}>
                Cấp độ: {selectedLevel}
              </span>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                <SaveToSrsButton
                  compact
                  saved={Boolean(savedCard)}
                  isUnlearned={savedCard ? isCardFailed(savedCard) : false}
                  busy={saveBusy}
                  onClick={onToggleSave}
                />
                <span style={{ fontSize: 12, color: '#78716c' }}>
                  Bộ: <strong>{item.radicals || '—'}</strong>
                </span>
              </div>
            </div>

            <div style={{ textAlign: 'center', marginBottom: 12 }}>
              <div style={{ fontSize: 26, fontWeight: 900, color: '#c53d32' }}>
                {item.sinoVietnamese}
              </div>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#2d6d4b', marginTop: 2 }}>
                {item.vietnameseMeaning || item.meaning_vi}
              </div>
            </div>

            {/* Mẹo nhớ chiết tự bộ thủ */}
            {item.mnemonicStory && (
              <div style={{
                background: '#faf8f5',
                border: '1px solid #fed7aa',
                borderLeft: '3px solid #ea580c',
                borderRadius: 8,
                padding: '10px 12px',
                fontSize: 13,
                color: '#1e293b',
                lineHeight: 1.5,
                marginBottom: 12,
                textAlign: 'left'
              }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#ea580c', fontWeight: 800 }}>
                  <Lightbulb style={{ width: 14, height: 14 }} />
                  <span>Mẹo nhớ: </span>
                </span>
                {' '}{item.mnemonicStory}
              </div>
            )}

            {/* On/Kun */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
              <div style={{ background: '#f8fafc', padding: '8px 10px', borderRadius: 6, fontSize: 12 }}>
                <span style={{ color: '#64748b', fontWeight: 700 }}>On: </span>
                <strong style={{ color: '#1e40af' }}>{item.onyomi || '—'}</strong>
              </div>
              <div style={{ background: '#f0fdf4', padding: '8px 10px', borderRadius: 6, fontSize: 12 }}>
                <span style={{ color: '#166534', fontWeight: 700 }}>Kun: </span>
                <strong style={{ color: '#15803d' }}>{item.kunyomi || '—'}</strong>
              </div>
            </div>

            {/* Từ ghép */}
            {item.exampleCompounds && item.exampleCompounds.length > 0 && (
              <div style={{ background: '#faf8f5', padding: '8px 10px', borderRadius: 6, fontSize: 12, textAlign: 'left' }}>
                <div style={{ fontWeight: 700, color: '#78716c', marginBottom: 4 }}>Từ ghép tiêu biểu:</div>
                <div style={{ color: '#1c2536' }}>
                  <strong>{item.exampleCompounds[0].word}</strong> 【{item.exampleCompounds[0].reading}】: {item.exampleCompounds[0].meaning}
                </div>
              </div>
            )}
          </div>

          <div style={{ textAlign: 'center', fontSize: 11, color: '#a8a29e', marginTop: 10 }}>
            Nhấn chuột hoặc phím Space để lật lại mặt trước
          </div>
        </div>
      </div>
    </div>
  );
};
