import React from 'react';
import { BookOpen, Layers, Lightbulb, PenTool, Sparkles, Volume2 } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';
import { KanjiItem } from '../../types/kizuna';
import { JlptLevelKey, RADICAL_INFO } from './kanjiConstants';
import { KanjiStrokeBox } from './KanjiStrokeBox';
import { SaveToSrsButton } from '../../components/SaveToSrsButton';
import { isCardFailed, type SavedSrsCard } from '../../services/savedCardsService';

interface KanjiDetailPanelProps {
  selectedKanji: KanjiItem | null;
  selectedLevel: JlptLevelKey;
  onSpeak: (text: string) => void;
  onPracticeWriting?: (item: KanjiItem) => void;
  savedCard?: SavedSrsCard;
  saveBusy?: boolean;
  onToggleSave?: () => void;
}

export const KanjiDetailPanel: React.FC<KanjiDetailPanelProps> = ({
  selectedKanji,
  selectedLevel,
  onSpeak,
  onPracticeWriting,
  savedCard,
  saveBusy = false,
  onToggleSave
}) => {
  const { isDark } = useTheme();
  if (!selectedKanji) {
    return (
      <div style={{
        background: '#ffffff',
        borderRadius: 14,
        border: '1px solid #ebe7df',
        padding: '60px 24px',
        textAlign: 'center',
        boxShadow: '0 2px 10px rgba(0,0,0,0.03)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 12
      }}>
        <BookOpen style={{ width: 44, height: 44, color: '#cbd5e1' }} />
        <div style={{ fontSize: 16, fontWeight: 700, color: '#334155' }}>
          Chọn một chữ Hán
        </div>
        <div style={{ fontSize: 13, color: '#94a3b8', maxWidth: 320, lineHeight: 1.5 }}>
          Nhấn vào bất kỳ chữ Hán nào trong danh sách bên trái để xem chi tiết thứ tự nét vẽ và mẹo ghi nhớ.
        </div>
      </div>
    );
  }

  return (
    <div id="kanji-detail-section" className="kanji-detail-panel" style={{
      background: '#ffffff',
      borderRadius: 14,
      border: '1px solid #ebe7df',
      padding: 24,
      boxShadow: '0 2px 10px rgba(0,0,0,0.03)',
      display: 'flex',
      flexDirection: 'column',
      gap: 20
    }}>
      {/* 1. Header chữ Hán & Phát âm */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <div style={{
            width: 80,
            height: 80,
            background: '#fffefc',
            border: '2px solid #e2dcd2',
            borderRadius: 10,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 42,
            fontWeight: 600,
            color: '#1c2536',
            fontFamily: "'Hiragino Mincho ProN', 'Yu Mincho', serif",
            boxShadow: 'inset 0 0 8px rgba(0,0,0,0.03)'
          }}>
            {selectedKanji.kanji}
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <h3 style={{ fontSize: 24, fontWeight: 900, color: '#c53d32', margin: 0 }}>
                {selectedKanji.sinoVietnamese}
              </h3>
              <button
                onClick={() => onSpeak(selectedKanji.kanji)}
                title="Phát âm chữ Hán"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  background: '#faf8f5',
                  border: '1px solid #d6d3d1',
                  borderRadius: 16,
                  padding: '3px 10px',
                  fontSize: 12,
                  cursor: 'pointer',
                  fontWeight: 600,
                  color: '#44403c'
                }}
              >
                <Volume2 style={{ width: 14, height: 14 }} />
                <span>Phát âm</span>
              </button>
              {onToggleSave && (
                <SaveToSrsButton
                  saved={Boolean(savedCard)}
                  isUnlearned={savedCard ? isCardFailed(savedCard) : false}
                  busy={saveBusy}
                  onClick={onToggleSave}
                />
              )}
            </div>
            <div style={{ fontSize: 16, color: '#2d6d4b', fontWeight: 700, marginTop: 4 }}>
              {selectedKanji.vietnameseMeaning || selectedKanji.meaning_vi}
            </div>
            <div style={{ fontSize: 12, color: '#78716c', marginTop: 3 }}>
              Cấp độ: <strong>{selectedKanji.jlptLevel || selectedLevel}</strong> · Số nét: <strong>{selectedKanji.strokeCount} nét</strong>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Xem thứ tự từng nét vẽ (phần tự tập viết tay đã tách sang tab bài tập "3 Luyện viết") */}
      <div>
        <div style={{
          fontSize: 12,
          fontWeight: 800,
          color: '#64748b',
          textTransform: 'uppercase',
          marginBottom: 10,
          letterSpacing: '0.6px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 8
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <PenTool style={{ width: 14, height: 14, color: '#c53d32' }} />
            <span>Thứ Tự Từng Nét Vẽ</span>
          </div>
          {onPracticeWriting && (
            <button
              type="button"
              onClick={() => onPracticeWriting(selectedKanji)}
              style={{
                padding: '4px 10px',
                borderRadius: 8,
                fontSize: 11.5,
                fontWeight: 800,
                textTransform: 'none',
                letterSpacing: 0,
                border: isDark ? '1px solid rgba(251, 191, 36, 0.45)' : '1px solid #f59e0b',
                background: isDark ? 'rgba(180, 83, 9, 0.25)' : '#fef3c7',
                color: isDark ? '#fcd34d' : '#92400e',
                cursor: 'pointer'
              }}
            >
              Mở bài tập Luyện viết →
            </button>
          )}
        </div>
        <KanjiStrokeBox kanji={selectedKanji.kanji} strokeCount={selectedKanji.strokeCount} />
      </div>

      {/* 3. Bộ thủ chuẩn & Mẹo ghi nhớ chiết tự (Theo đúng phong cách: Chữ ghép từ các bộ thủ) */}
      <div>
        <div style={{
          fontSize: 12,
          fontWeight: 800,
          color: '#64748b',
          textTransform: 'uppercase',
          marginBottom: 10,
          letterSpacing: '0.6px',
          display: 'flex',
          alignItems: 'center',
          gap: 6
        }}>
          <Layers style={{ width: 14, height: 14, color: '#c53d32' }} />
          <span>Bộ Thủ & Mẹo Nhớ Chiết Tự</span>
        </div>
        <div style={{
          background: '#faf8f5',
          border: '1px solid #ebe7df',
          borderRadius: 12,
          padding: '16px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: 12
        }}>
          {/* Huy hiệu bộ thủ */}
          {selectedKanji.radicals && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{
                background: '#fdf2f0',
                color: '#c53d32',
                border: '1px solid #f3d5d2',
                padding: '4px 12px',
                borderRadius: 6,
                fontSize: 13,
                fontWeight: 800
              }}>
                Bộ thủ chính: {selectedKanji.radicals}
              </span>
              {RADICAL_INFO[selectedKanji.radicals] && (
                <span style={{ fontSize: 13, color: '#44403c', fontWeight: 600 }}>
                  〔 Bộ {RADICAL_INFO[selectedKanji.radicals].sino} · {RADICAL_INFO[selectedKanji.radicals].meaning} 〕
                </span>
              )}
            </div>
          )}

          {/* Mẹo nhớ chiết tự logic chuẩn câu chuyện */}
          {selectedKanji.mnemonicStory && (
            <div style={{
              background: '#fffdfa',
              border: '1.5px solid #fed7aa',
              borderLeft: '5px solid #ea580c',
              borderRadius: 10,
              padding: '14px 16px',
              boxShadow: '0 2px 8px rgba(234, 88, 12, 0.05)'
            }}>
              <div style={{
                fontSize: 12,
                fontWeight: 800,
                color: '#ea580c',
                marginBottom: 6,
                display: 'flex',
                alignItems: 'center',
                gap: 6
              }}>
                <Lightbulb style={{ width: 14, height: 14, color: '#ea580c' }} />
                <span>Mẹo Chiết Tự Bộ Thủ & Câu Chuyện Liên Tưởng</span>
              </div>
              <div style={{
                fontSize: 14.5,
                color: '#1c2536',
                lineHeight: 1.7,
                fontWeight: 500
              }}>
                {selectedKanji.mnemonicStory}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 4. Âm On (Katakana) & Âm Kun (Hiragana) */}
      <div>
        <div style={{
          fontSize: 12,
          fontWeight: 800,
          color: '#64748b',
          textTransform: 'uppercase',
          marginBottom: 10,
          letterSpacing: '0.6px',
          display: 'flex',
          alignItems: 'center',
          gap: 6
        }}>
          <BookOpen style={{ width: 14, height: 14, color: '#c53d32' }} />
          <span>Cách Đọc Âm On & Âm Kun</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
          {/* Âm On */}
          <div style={{
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            borderRadius: 8,
            padding: '12px 14px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#64748b' }}>音読み · ÂM ON</div>
              <div style={{ fontSize: 16, fontWeight: 900, color: '#1e40af', marginTop: 3 }}>
                {selectedKanji.onyomi || '—'}
              </div>
            </div>
            {selectedKanji.onyomi && selectedKanji.onyomi !== '—' && (
              <button
                onClick={() => onSpeak(selectedKanji.onyomi || '')}
                title="Nghe âm On"
                style={{
                  background: '#ffffff',
                  border: '1px solid #cbd5e1',
                  borderRadius: '50%',
                  width: 28,
                  height: 28,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: '#1e40af'
                }}
              >
                <Volume2 style={{ width: 14, height: 14 }} />
              </button>
            )}
          </div>

          {/* Âm Kun */}
          <div style={{
            background: '#f0fdf4',
            border: '1px solid #bbf7d0',
            borderRadius: 8,
            padding: '12px 14px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <div>
              <div style={{ fontSize: 11, fontWeight: 800, color: '#166534' }}>訓読み · ÂM KUN</div>
              <div style={{ fontSize: 16, fontWeight: 900, color: '#15803d', marginTop: 3 }}>
                {selectedKanji.kunyomi || '—'}
              </div>
            </div>
            {selectedKanji.kunyomi && selectedKanji.kunyomi !== '—' && (
              <button
                onClick={() => onSpeak(selectedKanji.kunyomi || '')}
                title="Nghe âm Kun"
                style={{
                  background: '#ffffff',
                  border: '1px solid #bbf7d0',
                  borderRadius: '50%',
                  width: 28,
                  height: 28,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: '#15803d'
                }}
              >
                <Volume2 style={{ width: 14, height: 14 }} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 5. Từ ghép thực tế cùng cấp độ JLPT */}
      {selectedKanji.exampleCompounds && selectedKanji.exampleCompounds.length > 0 && (
        <div>
          <div style={{
            fontSize: 12,
            fontWeight: 800,
            color: '#64748b',
            textTransform: 'uppercase',
            marginBottom: 10,
            letterSpacing: '0.6px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 6
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <Sparkles style={{ width: 14, height: 14, color: '#c53d32' }} />
              <span>Từ Ghép Tiêu Biểu ({selectedKanji.jlptLevel || selectedLevel})</span>
            </div>
            <span style={{
              background: '#fdf2f0',
              color: '#c53d32',
              fontSize: 11,
              padding: '2px 8px',
              borderRadius: 6,
              fontWeight: 700
            }}>
              {selectedKanji.exampleCompounds.length} từ cùng cấp độ
            </span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {selectedKanji.exampleCompounds.map((comp, ci) => {
              const wordText = comp.word || comp.compound || '';
              const compLvl = comp.level || selectedKanji.jlptLevel || selectedLevel;
              return (
                <div
                  key={ci}
                  style={{
                    background: '#faf8f5',
                    border: '1px solid #ebe7df',
                    borderRadius: 8,
                    padding: '8px 12px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
                    <span style={{
                      fontSize: 11,
                      fontWeight: 800,
                      background: '#f1f5f9',
                      color: '#475569',
                      padding: '2px 6px',
                      borderRadius: 4
                    }}>
                      {compLvl}
                    </span>
                    <span style={{ fontSize: 15, fontWeight: 900, color: '#1c2536' }}>
                      {wordText}
                    </span>
                    <span style={{ fontSize: 13, color: '#2d6d4b', fontWeight: 700 }}>
                      【 {comp.reading} 】
                    </span>
                    <span style={{ fontSize: 13, color: '#57534e' }}>
                      : {comp.meaning}
                    </span>
                  </div>
                  <button
                    onClick={() => onSpeak(comp.reading || wordText)}
                    title="Phát âm từ ghép"
                    style={{
                      background: '#ffffff',
                      border: '1px solid #e2e8f0',
                      borderRadius: '50%',
                      width: 26,
                      height: 26,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      color: '#64748b',
                      flexShrink: 0
                    }}
                  >
                    <Volume2 style={{ width: 13, height: 13 }} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
