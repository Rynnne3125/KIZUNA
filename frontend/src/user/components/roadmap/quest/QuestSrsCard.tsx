import React from 'react';
import { Check, RotateCw, Volume2 } from 'lucide-react';
import { SrsCardItem } from './questTypes';

interface QuestSrsCardProps {
  currentVocab: SrsCardItem;
  cardIndex: number;
  totalCards: number;
  isFlipped: boolean;
  isDragging: boolean;
  dragX: number;
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerMove: (e: React.PointerEvent) => void;
  onPointerUp: (e: React.PointerEvent) => void;
  onPointerCancel: () => void;
  onSpeakJapanese: (text: string) => void;
}

export const QuestSrsCard: React.FC<QuestSrsCardProps> = ({
  currentVocab,
  cardIndex,
  totalCards,
  isFlipped,
  isDragging,
  dragX,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onSpeakJapanese
}) => (
  <div
    className={`roadmap-flashcard-box ${isFlipped ? 'is-flipped' : ''}`}
    onPointerDown={onPointerDown}
    onPointerMove={onPointerMove}
    onPointerUp={onPointerUp}
    onPointerCancel={onPointerCancel}
    style={{
      minHeight: 280,
      backgroundColor: isFlipped ? '#fcfbf9' : '#ffffff',
      border: isFlipped ? '2px solid #c53d32' : '2px solid #e2e8f0',
      borderRadius: 16,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '36px 24px',
      cursor: isDragging ? 'grabbing' : 'pointer',
      position: 'relative',
      boxShadow: 'var(--shadow-md)',
      textAlign: 'center',
      marginBottom: 16,
      userSelect: 'none',
      touchAction: 'pan-y',
      transform: `translateX(${dragX}px) rotate(${dragX * 0.04}deg)`,
      transition: isDragging ? 'none' : 'transform 0.25s ease-out'
    }}
  >
    {dragX > 20 && (
      <span
        style={{
          position: 'absolute',
          top: 16,
          left: 16,
          backgroundColor: '#16a34a',
          color: '#ffffff',
          padding: '4px 10px',
          borderRadius: 6,
          fontSize: 12,
          fontWeight: 800,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          zIndex: 10,
          pointerEvents: 'none'
        }}
      >
        <Check size={13} strokeWidth={3} /> ĐÃ THUỘC
      </span>
    )}
    {dragX < -20 && (
      <span
        style={{
          position: 'absolute',
          top: 16,
          right: 16,
          backgroundColor: '#dc2626',
          color: '#ffffff',
          padding: '4px 10px',
          borderRadius: 6,
          fontSize: 12,
          fontWeight: 800,
          display: 'inline-flex',
          alignItems: 'center',
          gap: 4,
          zIndex: 10,
          pointerEvents: 'none'
        }}
      >
        ✕ CẦN ÔN
      </span>
    )}

    <span
      className={isFlipped ? 'roadmap-flashcard-fuda-back' : 'roadmap-flashcard-fuda-front'}
      style={{
        position: 'absolute',
        top: 14,
        left: 16,
        fontSize: 11,
        fontWeight: 900,
        color: isFlipped ? '#2563eb' : '#c53d32',
        background: isFlipped ? 'rgba(248, 250, 255, 0.9)' : 'rgba(253, 242, 240, 0.9)',
        border: isFlipped ? '1px solid #bfdbfe' : '1px solid #f3d5d2',
        padding: '2px 8px',
        borderRadius: 4,
        fontFamily: 'serif'
      }}
    >
      {isFlipped
        ? '意味 · Ý NGHĨA'
        : `${
            currentVocab.itemType === 'KANJI'
              ? '漢 · CHỮ HÁN'
              : currentVocab.itemType === 'GRAMMAR'
                ? '文 · NGỮ PHÁP'
                : '語 · TỪ VỰNG'
          } (${cardIndex + 1}/${totalCards})`}
    </span>

    <button
      onClick={e => {
        e.stopPropagation();
        onSpeakJapanese(currentVocab.term || currentVocab.reading || '');
      }}
      title="Phát âm"
      className="roadmap-flashcard-sound-btn"
      style={{
        position: 'absolute',
        top: 12,
        right: 14,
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

    <span
      style={{
        position: 'absolute',
        bottom: 12,
        right: 16,
        fontSize: 11.5,
        color: '#94a3b8',
        fontWeight: 600
      }}
    >
      <RotateCw size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
      Chạm để lật (Phím Space)
    </span>

    {!isFlipped ? (
      <div style={{ width: '100%', maxWidth: 500, margin: 'auto' }}>
        <div
          className="roadmap-flashcard-reading"
          style={{
            fontSize: 16,
            color: '#78716c',
            marginBottom: 6,
            fontWeight: 700,
            letterSpacing: '0.5px'
          }}
        >
          {currentVocab.reading || currentVocab.hiragana}
        </div>
        <div
          className="roadmap-flashcard-term"
          style={{
            fontFamily: "'Hiragino Mincho ProN', 'Yu Mincho', 'Noto Serif JP', serif",
            fontSize: 38,
            fontWeight: 900,
            color: '#1c1917',
            marginBottom: 10,
            letterSpacing: '1px'
          }}
        >
          {currentVocab.term || currentVocab.kanji || currentVocab.reading}
        </div>
        {currentVocab.part_of_speech && (
          <span
            className="roadmap-flashcard-pos"
            style={{
              fontSize: 11,
              padding: '2px 10px',
              borderRadius: 4,
              backgroundColor: '#f5f5f4',
              color: '#57534e',
              fontWeight: 700,
              border: '1px solid #e7e5e4'
            }}
          >
            {currentVocab.part_of_speech}
          </span>
        )}
      </div>
    ) : (
      <div style={{ width: '100%', maxWidth: 500, margin: 'auto' }}>
        <div
          className="roadmap-flashcard-meaning"
          style={{ fontSize: 26, fontWeight: 900, color: '#9c2a2a', marginBottom: 6 }}
        >
          {currentVocab.meaning_vi || currentVocab.vietnameseMeaning}
        </div>
        {currentVocab.sinoVietnamese && (
          <div
            className="roadmap-flashcard-sino"
            style={{ fontSize: 13, color: '#78716c', marginBottom: 12, fontWeight: 700 }}
          >
            〔 {currentVocab.sinoVietnamese} 〕
          </div>
        )}
        {currentVocab.exampleSentenceJp && (
          <div
            className="roadmap-flashcard-example-box"
            style={{
              background: 'rgba(250, 248, 245, 0.95)',
              padding: '12px 16px',
              borderRadius: 10,
              border: '1px solid #ebe7df',
              borderLeft: '3px solid #c53d32',
              textAlign: 'left',
              marginTop: 10,
              width: '100%',
              boxSizing: 'border-box'
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: 6,
                marginBottom: 3
              }}
            >
              <div
                className="roadmap-flashcard-example-jp"
                style={{ fontSize: 13.5, color: '#1c2536', fontWeight: 700 }}
              >
                {currentVocab.exampleSentenceJp}
              </div>
              <button
                onClick={e => {
                  e.stopPropagation();
                  onSpeakJapanese(currentVocab.exampleSentenceJp || '');
                }}
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  color: '#78716c',
                  cursor: 'pointer'
                }}
              >
                <Volume2 size={13} />
              </button>
            </div>
            <div className="roadmap-flashcard-example-vi" style={{ fontSize: 12, color: '#57534e' }}>
              {currentVocab.exampleSentenceVi || 'Câu ví dụ tiếng Nhật chuẩn.'}
            </div>
          </div>
        )}
      </div>
    )}
  </div>
);
