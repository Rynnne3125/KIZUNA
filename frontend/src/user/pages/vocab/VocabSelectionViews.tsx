import React from 'react';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { VocabularyBook, VocabularyUnit } from '../../types/kizuna';
import { JlptLevelKey, LEVEL_LABELS } from './vocabTypes';

interface VocabPageHeaderProps {
  selectedLevel: JlptLevelKey;
  selectedBook: VocabularyBook | null;
  selectedUnit: VocabularyUnit | null;
  onSelectLevel: (lvl: JlptLevelKey) => void;
  onBackToBooks: () => void;
  onBackToUnits: () => void;
}

export const VocabPageHeader: React.FC<VocabPageHeaderProps> = ({
  selectedLevel,
  selectedBook,
  selectedUnit,
  onSelectLevel,
  onBackToBooks,
  onBackToUnits
}) => {
  return (
    <div style={{ marginBottom: 24 }}>
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 16,
        marginBottom: 16,
        paddingBottom: 16,
        borderBottom: '1px solid #ebe7df'
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
            {/* Dấu triện Hanko đỏ (印鑑) KIZUNA */}
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 32,
              height: 32,
              borderRadius: 8,
              background: '#c53d32',
              color: '#ffffff',
              fontSize: 16,
              fontWeight: 900,
              fontFamily: 'serif',
              lineHeight: 1,
              boxShadow: '0 3px 8px rgba(197, 61, 50, 0.25)'
            }}>
              絆
            </span>
            <h1 style={{ fontSize: 22, fontWeight: 900, color: '#1c2536', margin: 0, letterSpacing: '-0.3px' }}>
              Từ Vựng
            </h1>
          </div>
        </div>

        {/* Thanh chuyển cấp độ N phong cách Thẻ bài Nhật Bản (札 - Fuda) */}
        <div style={{
          display: 'flex',
          background: '#f4f2ee',
          padding: 3,
          borderRadius: 10,
          border: '1px solid #e5e0d8',
          gap: 2
        }}>
          {(['N5', 'N4', 'N3', 'N2', 'N1'] as JlptLevelKey[]).map(lvl => {
            const isActive = selectedLevel === lvl;
            const meta = LEVEL_LABELS[lvl];
            return (
              <button
                key={lvl}
                onClick={() => onSelectLevel(lvl)}
                style={{
                  padding: '6px 14px',
                  borderRadius: 7,
                  border: 'none',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  background: isActive ? '#c53d32' : 'transparent',
                  color: isActive ? '#ffffff' : '#57534e',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  lineHeight: 1.15
                }}
              >
                <span style={{ fontSize: 13, fontWeight: 900, letterSpacing: '0.5px' }}>{lvl}</span>
                <span style={{ fontSize: 10, opacity: isActive ? 0.95 : 0.7, fontWeight: 600 }}>{meta.kanji}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Breadcrumb Navigation phong cách chỉ mục Nhật */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        fontSize: 13,
        color: '#78716c',
        padding: '8px 14px',
        background: '#faf8f5',
        borderRadius: 8,
        border: '1px solid #ebe7df',
        overflowX: 'auto',
        whiteSpace: 'nowrap',
        scrollbarWidth: 'none',
        msOverflowStyle: 'none',
        WebkitOverflowScrolling: 'touch'
      }}>
        <span
          onClick={onBackToBooks}
          style={{
            cursor: selectedBook ? 'pointer' : 'default',
            color: selectedBook ? '#2563eb' : '#1c2536',
            fontWeight: 700,
            flexShrink: 0
          }}
        >
          【 {selectedLevel} · {LEVEL_LABELS[selectedLevel].kanji} 】
        </span>
        {selectedBook && (
          <>
            <ChevronRight size={13} style={{ color: '#a8a29e', flexShrink: 0 }} />
            <span
              onClick={onBackToUnits}
              style={{
                cursor: selectedUnit ? 'pointer' : 'default',
                color: selectedUnit ? '#2563eb' : '#1c2536',
                fontWeight: 600,
                flexShrink: 0,
                maxWidth: 240,
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
              title={selectedBook.bookName}
            >
              {selectedBook.bookName}
            </span>
          </>
        )}
        {selectedUnit && (
          <>
            <ChevronRight size={13} style={{ color: '#a8a29e', flexShrink: 0 }} />
            <span
              style={{
                color: '#1c2536',
                fontWeight: 700,
                flexShrink: 0,
                maxWidth: 300,
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
              title={selectedUnit.unitTitle}
            >
              {selectedUnit.unitTitle}
            </span>
          </>
        )}
      </div>
    </div>
  );
};

interface VocabBookGridProps {
  selectedLevel: JlptLevelKey;
  books: VocabularyBook[];
  onSelectBook: (book: VocabularyBook) => void;
}

export const VocabBookGrid: React.FC<VocabBookGridProps> = ({
  selectedLevel,
  books,
  onSelectBook
}) => {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 20 }}>
      {books.map(book => {
        const isTango = book.bookId.includes('tango');
        const spineColor = isTango ? '#2d6d4b' : '#c53d32';
        return (
          <div
            key={book.bookId}
            style={{
              background: '#ffffff',
              borderRadius: 12,
              border: '1px solid #ebe7df',
              borderLeft: `5px solid ${spineColor}`,
              padding: 24,
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              transition: 'all 0.2s ease',
              cursor: 'pointer',
              position: 'relative'
            }}
            onClick={() => onSelectBook(book)}
            onMouseEnter={e => {
              e.currentTarget.style.borderColor = spineColor;
              e.currentTarget.style.borderLeftColor = spineColor;
              e.currentTarget.style.transform = 'translateY(-2px)';
              e.currentTarget.style.boxShadow = '0 6px 16px rgba(0, 0, 0, 0.06)';
            }}
            onMouseLeave={e => {
              e.currentTarget.style.borderColor = '#ebe7df';
              e.currentTarget.style.borderLeftColor = spineColor;
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.03)';
            }}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <span style={{
                  padding: '3px 10px',
                  borderRadius: 14,
                  fontSize: 12,
                  fontWeight: 700,
                  background: isTango ? '#f1f8f3' : '#fdf2f0',
                  color: spineColor,
                  border: `1px solid ${isTango ? '#c6e2ce' : '#f3d5d2'}`
                }}>
                  {isTango ? '『新完全マスター · 単語』' : '『耳から覚える』'}
                </span>
                <span style={{ fontSize: 13, fontWeight: 900, color: '#c53d32' }}>
                  {selectedLevel} · {LEVEL_LABELS[selectedLevel].kanji}
                </span>
              </div>

              <h3 style={{ fontSize: 18, fontWeight: 800, color: '#1c2536', marginBottom: 6 }}>
                {book.bookName}
              </h3>

              <p style={{ color: '#78716c', fontSize: 13, lineHeight: 1.5, marginBottom: 18 }}>
                {book.description}
              </p>

              <div style={{
                display: 'flex',
                gap: 16,
                background: '#faf8f5',
                padding: '10px 14px',
                borderRadius: 8,
                marginBottom: 16,
                border: '1px solid #f0ece3'
              }}>
                <div>
                  <div style={{ fontSize: 11, color: '#a8a29e', fontWeight: 600 }}>課 (Số bài)</div>
                  <div style={{ fontSize: 15, fontWeight: 800, color: '#1c2536' }}>{book.units.length} bài</div>
                </div>
                <div style={{ width: 1, background: '#e7e3da' }} />
                <div>
                  <div style={{ fontSize: 11, color: '#a8a29e', fontWeight: 600 }}>語 (Từ vựng)</div>
                  <div style={{ fontSize: 15, fontWeight: 800, color: '#2d6d4b' }}>{book.totalWords.toLocaleString()} từ</div>
                </div>
              </div>
            </div>

            <button
              style={{
                width: '100%',
                padding: '10px 0',
                background: '#1c2536',
                color: '#ffffff',
                border: 'none',
                borderRadius: 8,
                fontWeight: 700,
                fontSize: 14,
                cursor: 'pointer',
                transition: 'background 0.15s',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6
              }}
              onMouseEnter={e => e.currentTarget.style.background = '#c53d32'}
              onMouseLeave={e => e.currentTarget.style.background = '#1c2536'}
              onClick={(e) => {
                e.stopPropagation();
                onSelectBook(book);
              }}
            >
              <span>開く (Mở sách)</span>
              <ChevronRight size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
};

interface VocabUnitGridProps {
  selectedBook: VocabularyBook;
  completedUnits: string[];
  onSelectUnit: (unit: VocabularyUnit) => void;
  onBackToBooks: () => void;
}

export const VocabUnitGrid: React.FC<VocabUnitGridProps> = ({
  selectedBook,
  completedUnits,
  onSelectUnit,
  onBackToBooks
}) => {
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 style={{ fontSize: 18, fontWeight: 800, color: '#1c2536', margin: '0 0 2px 0' }}>
            {selectedBook.bookName}
          </h2>
          <div style={{ color: '#78716c', fontSize: 13 }}>
            Tổng cộng {selectedBook.units.length} bài học · {selectedBook.totalWords.toLocaleString()} từ vựng
          </div>
        </div>

        <button
          onClick={onBackToBooks}
          style={{
            background: '#ffffff',
            border: '1px solid #d6d3d1',
            padding: '6px 14px',
            borderRadius: 8,
            fontSize: 13,
            fontWeight: 600,
            color: '#57534e',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4
          }}
        >
          <ChevronLeft size={14} /> Chọn bộ sách khác
        </button>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
        gap: 14
      }}>
        {selectedBook.units.map(unit => {
          const isUnitDone = completedUnits.includes(unit.unitId);
          return (
            <div
              key={unit.unitId}
              onClick={() => onSelectUnit(unit)}
              style={{
                background: '#ffffff',
                borderRadius: 10,
                border: isUnitDone ? '1px solid #c6e2ce' : '1px solid #ebe7df',
                borderLeft: isUnitDone ? '4px solid #16a34a' : '1px solid #ebe7df',
                padding: '16px 18px',
                cursor: 'pointer',
                boxShadow: '0 1px 3px rgba(0,0,0,0.02)',
                transition: 'all 0.15s ease'
              }}
              onMouseEnter={e => {
                e.currentTarget.style.borderColor = '#c53d32';
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.boxShadow = '0 4px 10px rgba(0,0,0,0.05)';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.borderColor = isUnitDone ? '#c6e2ce' : '#ebe7df';
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 1px 3px rgba(0,0,0,0.02)';
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 700, color: '#2d6d4b' }}>
                  {unit.wordCount} 語
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {isUnitDone && (
                    <span style={{
                      background: '#f0fdf4',
                      color: '#15803d',
                      border: '1px solid #bbf7d0',
                      borderRadius: 4,
                      padding: '1px 6px',
                      fontSize: 10,
                      fontWeight: 800,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 2
                    }}>
                      <Check size={10} strokeWidth={3} /> Đã thuộc 100%
                    </span>
                  )}
                  {unit.chapterTitle && (
                    <span style={{ fontSize: 11, color: '#78716c', background: '#faf8f5', padding: '2px 8px', borderRadius: 4, border: '1px solid #f0ece3' }}>
                      {unit.chapterTitle}
                    </span>
                  )}
                </div>
              </div>

              <h4 style={{ fontSize: 14, fontWeight: 700, color: '#1c2536', margin: '4px 0 0 0', lineHeight: 1.4 }}>
                {unit.unitTitle}
              </h4>
            </div>
          );
        })}
      </div>
    </div>
  );
};
