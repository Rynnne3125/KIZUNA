import React from 'react';
import { ArrowUpDown, ChevronLeft, Shuffle, Sparkles } from 'lucide-react';
import { GrammarBook, GrammarUnit } from '../../types/kizuna';
import { StudyMode } from './grammarTypes';

interface GrammarUnitHeaderProps {
  book: GrammarBook;
  unit: GrammarUnit;
  itemCount: number;
  currentMode: StudyMode;
  onBackToUnits: () => void;
  onSelectListMode: () => void;
  onSelectFlipMode: () => void;
  onSelectQuizMode: () => void;
  onOpenAiChallenge: () => void;
}

export const GrammarUnitHeader: React.FC<GrammarUnitHeaderProps> = ({
  book,
  unit,
  itemCount,
  currentMode,
  onBackToUnits,
  onSelectListMode,
  onSelectFlipMode,
  onSelectQuizMode,
  onOpenAiChallenge
}) => (
  <div className="grammar-unit-header-card" style={{
    background: '#ffffff',
    borderRadius: 12,
    border: '1px solid #ebe7df',
    padding: '18px 22px',
    marginBottom: 20,
    boxShadow: '0 2px 6px rgba(0,0,0,0.03)'
  }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
      <div>
        <h2 style={{ fontSize: 18, fontWeight: 800, color: '#1c2536', margin: '0 0 3px 0' }}>
          {unit.unitTitle}
        </h2>
        <div style={{ fontSize: 13, color: '#78716c' }}>
          {book.bookName} · {itemCount} mẫu câu ngữ pháp
        </div>
      </div>

      <button
        onClick={onBackToUnits}
        style={{
          background: '#faf8f5',
          border: '1px solid #d6d3d1',
          padding: '6px 14px',
          borderRadius: 8,
          fontSize: 13,
          fontWeight: 600,
          color: '#44403c',
          cursor: 'pointer',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5,
          transition: 'all 0.15s ease'
        }}
      >
        <ChevronLeft size={15} />
        <span>Danh sách bài</span>
      </button>
    </div>

    {/* Tabs chuyển chế độ: Danh sách + 2 bài tập (1: Ôn tập, 2: Luyện ghi nhớ) */}
    <div className="grammar-mode-tabs" style={{
      display: 'flex',
      gap: 6,
      borderTop: '1px solid #f2eee8',
      paddingTop: 12,
      flexWrap: 'wrap'
    }}>
      <button
        onClick={onSelectListMode}
        style={{
          padding: '6px 14px',
          borderRadius: 8,
          fontSize: 13,
          fontWeight: 700,
          border: 'none',
          cursor: 'pointer',
          background: currentMode === 'list' ? '#1c2536' : '#faf8f5',
          color: currentMode === 'list' ? '#ffffff' : '#78716c',
          borderBottom: currentMode === 'list' ? '2px solid #1c2536' : '1px solid #e7e3da',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'all 0.15s ease'
        }}
      >
        Danh sách
      </button>

      {/* DẠNG 1: ÔN TẬP (Thẻ lật) */}
      <button
        onClick={onSelectFlipMode}
        style={{
          padding: '6px 14px',
          borderRadius: 8,
          fontSize: 13,
          fontWeight: 700,
          border: 'none',
          cursor: 'pointer',
          background: currentMode === 'flip' ? '#c53d32' : '#faf8f5',
          color: currentMode === 'flip' ? '#ffffff' : '#78716c',
          borderBottom: currentMode === 'flip' ? '2px solid #c53d32' : '1px solid #e7e3da',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          transition: 'all 0.15s ease'
        }}
      >
        <span style={{
          background: currentMode === 'flip' ? 'rgba(255,255,255,0.25)' : '#ede7de',
          padding: '1px 6px',
          borderRadius: 4,
          fontSize: 11,
          fontWeight: 900
        }}>1</span>
        <span>Ôn tập</span>
      </button>

      {/* DẠNG 2: LUYỆN GHI NHỚ (Nhìn ví dụ chọn mẫu ngữ pháp) */}
      <button
        onClick={onSelectQuizMode}
        style={{
          padding: '6px 14px',
          borderRadius: 8,
          fontSize: 13,
          fontWeight: 700,
          border: 'none',
          cursor: 'pointer',
          background: currentMode === 'quiz' ? '#2563eb' : '#faf8f5',
          color: currentMode === 'quiz' ? '#ffffff' : '#78716c',
          borderBottom: currentMode === 'quiz' ? '2px solid #2563eb' : '1px solid #e7e3da',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          transition: 'all 0.15s ease'
        }}
      >
        <span style={{
          background: currentMode === 'quiz' ? 'rgba(255,255,255,0.25)' : '#ede7de',
          padding: '1px 6px',
          borderRadius: 4,
          fontSize: 11,
          fontWeight: 900
        }}>2</span>
        <span>Luyện ghi nhớ</span>
      </button>

      {/* TAB CUỐI: A.I. CHALLENGE (Gemini sinh trắc nghiệm ngữ pháp theo độ khó & số câu) */}
      <button
        type="button"
        onClick={onOpenAiChallenge}
        disabled={itemCount === 0}
        style={{
          padding: '6px 14px',
          borderRadius: 8,
          fontSize: 13,
          fontWeight: 800,
          border: 'none',
          cursor: itemCount === 0 ? 'not-allowed' : 'pointer',
          opacity: itemCount === 0 ? 0.5 : 1,
          background: 'linear-gradient(135deg, #4f46e5, #7c3aed)',
          color: '#ffffff',
          borderBottom: '2px solid #4338ca',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 6,
          boxShadow: '0 2px 8px rgba(79, 70, 229, 0.25)',
          transition: 'all 0.15s ease'
        }}
      >
        <Sparkles size={14} />
        <span>A.I. Challenge</span>
      </button>
    </div>
  </div>
);

interface GrammarShuffleToggleProps {
  isShuffle: boolean;
  onSetShuffle: (shuffle: boolean) => void;
  onReshuffle: () => void;
  orderedTitle: string;
  shuffleActiveTitle: string;
  shuffleInactiveTitle: string;
  horizontalPadding?: number;
}

export const GrammarShuffleToggle: React.FC<GrammarShuffleToggleProps> = ({
  isShuffle,
  onSetShuffle,
  onReshuffle,
  orderedTitle,
  shuffleActiveTitle,
  shuffleInactiveTitle,
  horizontalPadding = 10
}) => (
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
        padding: `3px ${horizontalPadding}px`,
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
      title={orderedTitle}
    >
      <ArrowUpDown size={11} />
      <span>Thứ tự có sẵn</span>
    </button>

    <button
      onClick={() => (isShuffle ? onReshuffle() : onSetShuffle(true))}
      style={{
        padding: `3px ${horizontalPadding}px`,
        fontSize: 11,
        fontWeight: 700,
        borderRadius: 14,
        border: 'none',
        background: isShuffle ? '#c53d32' : 'transparent',
        color: isShuffle ? '#ffffff' : '#78716c',
        cursor: 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        boxShadow: isShuffle ? '0 1px 2px rgba(197,61,50,0.25)' : 'none',
        transition: 'all 0.15s ease'
      }}
      title={isShuffle ? shuffleActiveTitle : shuffleInactiveTitle}
    >
      <Shuffle size={11} />
      <span>Ngẫu nhiên</span>
    </button>
  </div>
);
