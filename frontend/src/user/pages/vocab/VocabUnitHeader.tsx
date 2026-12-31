import React from 'react';
import { ChevronLeft, Headphones, Mic, PenTool } from 'lucide-react';
import { VocabularyBook, VocabularyUnit } from '../../types/kizuna';
import { StudyMode } from './vocabTypes';

interface VocabUnitHeaderProps {
  selectedBook: VocabularyBook;
  selectedUnit: VocabularyUnit;
  wordCount: number;
  currentMode: StudyMode;
  onBackToUnits: () => void;
  onSelectListMode: () => void;
  onSelectFlipMode: () => void;
  onSelectQuizMode: () => void;
  onSelectTypingMode: () => void;
  onSelectListeningMode: () => void;
  onSelectSpeakingMode: () => void;
  onSelectWritingMode: () => void;
}

export const VocabUnitHeader: React.FC<VocabUnitHeaderProps> = ({
  selectedBook,
  selectedUnit,
  wordCount,
  currentMode,
  onBackToUnits,
  onSelectListMode,
  onSelectFlipMode,
  onSelectQuizMode,
  onSelectTypingMode,
  onSelectListeningMode,
  onSelectSpeakingMode,
  onSelectWritingMode
}) => {
  return (
    <div className="vocab-unit-header-card" style={{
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
            {selectedUnit.unitTitle}
          </h2>
          <div style={{ fontSize: 13, color: '#78716c' }}>
            {selectedBook.bookName} · {wordCount} từ vựng
          </div>
        </div>

        <button
          onClick={onBackToUnits}
          style={{
            background: '#faf8f5',
            border: '1px solid #d6d3d1',
            padding: '6px 12px',
            borderRadius: 7,
            fontSize: 13,
            fontWeight: 600,
            color: '#44403c',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5
          }}
        >
          <ChevronLeft size={15} />
          <span>Danh sách bài</span>
        </button>
      </div>

      {/* Tabs chuyển chế độ: Danh sách + 6 dạng bài tập */}
      <div className="vocab-mode-tabs" style={{
        display: 'flex',
        gap: 6,
        borderTop: '1px solid #f2eee8',
        paddingTop: 12,
        flexWrap: 'wrap'
      }}>
        {/* CHẾ ĐỘ 0: DANH SÁCH TỪ */}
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

        {/* DẠNG 1: ÔN TẬP (Flashcard Lật 3D SRS) */}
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

        {/* DẠNG 2: LUYỆN GHI NHỚ (Trắc nghiệm 4 đáp án chọn nghĩa từ) */}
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

        {/* DẠNG 3: GÕ GHI NHỚ (Nhập Hiragana cách đọc từ vựng) */}
        <button
          onClick={onSelectTypingMode}
          style={{
            padding: '6px 14px',
            borderRadius: 8,
            fontSize: 13,
            fontWeight: 700,
            border: 'none',
            cursor: 'pointer',
            background: currentMode === 'typing' ? '#2d6d4b' : '#faf8f5',
            color: currentMode === 'typing' ? '#ffffff' : '#78716c',
            borderBottom: currentMode === 'typing' ? '2px solid #2d6d4b' : '1px solid #e7e3da',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            transition: 'all 0.15s ease'
          }}
        >
          <span style={{
            background: currentMode === 'typing' ? 'rgba(255,255,255,0.25)' : '#ede7de',
            padding: '1px 6px',
            borderRadius: 4,
            fontSize: 11,
            fontWeight: 900
          }}>3</span>
          <span>Gõ ghi nhớ</span>
        </button>

        {/* DẠNG 4: LUYỆN NGHE (Phát giọng đã lưu chọn từ vựng đúng) */}
        <button
          type="button"
          onClick={onSelectListeningMode}
          disabled={wordCount === 0}
          style={{
            padding: '6px 14px',
            borderRadius: 8,
            fontSize: 13,
            fontWeight: 700,
            border: 'none',
            cursor: wordCount === 0 ? 'not-allowed' : 'pointer',
            opacity: wordCount === 0 ? 0.5 : 1,
            background: currentMode === 'listening' ? '#0f766e' : '#faf8f5',
            color: currentMode === 'listening' ? '#ffffff' : '#78716c',
            borderBottom: currentMode === 'listening' ? '2px solid #0d5e58' : '1px solid #e7e3da',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            transition: 'all 0.15s ease'
          }}
        >
          <span style={{
            background: currentMode === 'listening' ? 'rgba(255,255,255,0.25)' : '#ede7de',
            padding: '1px 6px',
            borderRadius: 4,
            fontSize: 11,
            fontWeight: 900
          }}>4</span>
          <Headphones size={13} />
          <span>Luyện nghe</span>
        </button>

        {/* DẠNG 5: LUYỆN PHÁT ÂM (Đọc lại theo giọng mẫu, đạt >=80% qua thẻ tiếp) */}
        <button
          type="button"
          onClick={onSelectSpeakingMode}
          disabled={wordCount === 0}
          style={{
            padding: '6px 14px',
            borderRadius: 8,
            fontSize: 13,
            fontWeight: 700,
            border: 'none',
            cursor: wordCount === 0 ? 'not-allowed' : 'pointer',
            opacity: wordCount === 0 ? 0.5 : 1,
            background: currentMode === 'speaking' ? '#be123c' : '#faf8f5',
            color: currentMode === 'speaking' ? '#ffffff' : '#78716c',
            borderBottom: currentMode === 'speaking' ? '2px solid #9f1239' : '1px solid #e7e3da',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            transition: 'all 0.15s ease'
          }}
        >
          <span style={{
            background: currentMode === 'speaking' ? 'rgba(255,255,255,0.25)' : '#ede7de',
            padding: '1px 6px',
            borderRadius: 4,
            fontSize: 11,
            fontWeight: 900
          }}>5</span>
          <Mic size={13} />
          <span>Luyện phát âm</span>
        </button>

        {/* DẠNG 6: LUYỆN VIẾT (Quan sát mẫu nét KanjiVG chi tiết & viết tay từng ký tự) */}
        <button
          type="button"
          onClick={onSelectWritingMode}
          disabled={wordCount === 0}
          style={{
            padding: '6px 14px',
            borderRadius: 8,
            fontSize: 13,
            fontWeight: 700,
            border: 'none',
            cursor: wordCount === 0 ? 'not-allowed' : 'pointer',
            opacity: wordCount === 0 ? 0.5 : 1,
            background: currentMode === 'writing' ? '#b45309' : '#faf8f5',
            color: currentMode === 'writing' ? '#ffffff' : '#78716c',
            borderBottom: currentMode === 'writing' ? '2px solid #92400e' : '1px solid #e7e3da',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            transition: 'all 0.15s ease'
          }}
        >
          <span style={{
            background: currentMode === 'writing' ? 'rgba(255,255,255,0.25)' : '#ede7de',
            padding: '1px 6px',
            borderRadius: 4,
            fontSize: 11,
            fontWeight: 900
          }}>6</span>
          <PenTool size={13} />
          <span>Luyện viết</span>
        </button>
      </div>
    </div>
  );
};
