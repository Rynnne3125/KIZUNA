import React from 'react';
import { JlptLevelKey, LEVEL_LABELS, StudyMode } from './kanjiConstants';

interface KanjiHeaderProps {
  selectedLevel: JlptLevelKey;
  levelCount: number;
  currentMode: StudyMode;
  studyPoolCount: number;
  onSelectLevel: (lvl: JlptLevelKey) => void;
  onSelectListMode: () => void;
  onSelectFlipMode: () => void;
  onSelectQuizMode: () => void;
  onSelectWritingMode: () => void;
}

export const KanjiHeader: React.FC<KanjiHeaderProps> = ({
  selectedLevel,
  levelCount,
  currentMode,
  studyPoolCount,
  onSelectLevel,
  onSelectListMode,
  onSelectFlipMode,
  onSelectQuizMode,
  onSelectWritingMode
}) => {
  return (
    <div style={{ marginBottom: 20 }}>
      <div className="kanji-header-bar" style={{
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
              width: 28,
              height: 28,
              border: '1.5px solid #c53d32',
              borderRadius: 4,
              color: '#c53d32',
              fontSize: 14,
              fontWeight: 900,
              fontFamily: 'serif',
              lineHeight: 1,
              background: '#fffcfb'
            }}>
              絆
            </span>
            <h1 style={{ fontSize: 22, fontWeight: 900, color: '#1c2536', margin: 0, letterSpacing: '-0.3px' }}>
              Kanji
            </h1>
          </div>
        </div>

        {/* Thanh chuyển cấp độ N5 -> N1 phong cách Thẻ bài Nhật Bản (札 - Fuda) */}
        <div className="kanji-level-fuda" style={{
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
                <span style={{ fontSize: 10, opacity: isActive ? 0.95 : 0.7, fontWeight: 600 }}>
                  {meta.count} chữ
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Thanh trạng thái cấp độ & Chế độ học tập */}
      <div className="kanji-status-bar" style={{
        background: '#ffffff',
        borderRadius: 12,
        border: '1px solid #ebe7df',
        padding: '14px 18px',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 12,
        boxShadow: '0 2px 6px rgba(0,0,0,0.02)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span style={{
            background: '#fdf2f0',
            color: '#c53d32',
            border: '1px solid #f3d5d2',
            padding: '3px 10px',
            borderRadius: 6,
            fontSize: 13,
            fontWeight: 900,
            flexShrink: 0
          }}>
            【 {selectedLevel} · {LEVEL_LABELS[selectedLevel].kanji} 】
          </span>
          <span style={{ fontSize: 13, color: '#57534e', fontWeight: 600 }}>
            {LEVEL_LABELS[selectedLevel].desc} ({levelCount} chữ Hán)
          </span>
        </div>

        {/* 3 Tabs chuyển chế độ học tập */}
        <div className="kanji-mode-tabs" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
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
              transition: 'all 0.15s ease'
            }}
          >
            Danh sách chữ Hán
          </button>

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
            <span>Ôn tập ({studyPoolCount} thẻ)</span>
          </button>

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

          <button
            onClick={onSelectWritingMode}
            style={{
              padding: '6px 14px',
              borderRadius: 8,
              fontSize: 13,
              fontWeight: 700,
              border: 'none',
              cursor: 'pointer',
              background: currentMode === 'writing' ? '#b45309' : '#faf8f5',
              color: currentMode === 'writing' ? '#ffffff' : '#78716c',
              borderBottom: currentMode === 'writing' ? '2px solid #92400e' : '1px solid #e7e3da',
              display: 'flex',
              alignItems: 'center',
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
            }}>3</span>
            <span>Luyện viết</span>
          </button>
        </div>
      </div>
    </div>
  );
};
