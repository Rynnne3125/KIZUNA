import React from 'react';
import {
  AlertTriangle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  PenTool,
  Search,
  Sparkles,
  Volume2
} from 'lucide-react';
import { GrammarItem } from '../../types/kizuna';
import { SaveToSrsButton } from '../../components/SaveToSrsButton';
import { isCardFailed, type SavedSrsCard } from '../../services/savedCardsService';

interface GrammarListViewProps {
  filteredList: GrammarItem[];
  searchTerm: string;
  expandedItemId: string | null;
  onSearchChange: (value: string) => void;
  onToggleExpand: (itemId: string) => void;
  onSpeakJapanese: (text: string) => void;
  savedMap: Map<string, SavedSrsCard>;
  busyIds: Set<string>;
  onToggleSave: (item: GrammarItem) => void;
}

export const GrammarListView: React.FC<GrammarListViewProps> = ({
  filteredList,
  searchTerm,
  expandedItemId,
  onSearchChange,
  onToggleExpand,
  onSpeakJapanese,
  savedMap,
  busyIds,
  onToggleSave
}) => (
  <div>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: '#57534e' }}>
        {filteredList.length} mẫu câu trong bài:
      </div>
      <div style={{ position: 'relative', minWidth: 260 }}>
        <Search size={15} color="#78716c" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
        <input
          type="text"
          placeholder="Tìm mẫu câu hoặc ý nghĩa..."
          value={searchTerm}
          onChange={e => onSearchChange(e.target.value)}
          style={{
            width: '100%',
            padding: '7px 12px 7px 32px',
            borderRadius: 7,
            border: '1px solid #d6d3d1',
            fontSize: 13,
            outline: 'none',
            background: '#ffffff'
          }}
        />
      </div>
    </div>

    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {filteredList.map((item, idx) => {
        const isExpanded = expandedItemId === item.id;
        return (
          <div
            key={item.id}
            style={{
              background: '#ffffff',
              borderRadius: 12,
              border: '1px solid #ebe7df',
              borderLeft: '4px solid #c53d32',
              boxShadow: '0 2px 6px rgba(0,0,0,0.02)',
              overflow: 'hidden',
              transition: 'all 0.15s ease'
            }}
          >
            {/* Card Header clickable to expand */}
            <div
              onClick={() => onToggleExpand(item.id)}
              className="grammar-card-header"
              style={{
                padding: '16px 20px',
                cursor: 'pointer',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                background: isExpanded ? '#faf8f5' : '#ffffff',
                borderBottom: isExpanded ? '1px solid #ebe7df' : 'none',
                gap: 12
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <span style={{
                  width: 24,
                  height: 24,
                  borderRadius: 12,
                  background: '#fdf2f0',
                  color: '#c53d32',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 12,
                  fontWeight: 800
                }}>
                  {idx + 1}
                </span>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
                  <span className="grammar-pattern-text" style={{ fontSize: 17, fontWeight: 900, color: '#1c2536', fontFamily: "'Hiragino Mincho ProN', 'Yu Mincho', serif" }}>
                    {item.pattern}
                  </span>
                  <span className="grammar-title-vi" style={{ fontSize: 14, fontWeight: 700, color: '#9c2a2a' }}>
                    · {item.titleVi}
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <SaveToSrsButton
                  compact
                  saved={savedMap.has(item.id)}
                  isUnlearned={savedMap.get(item.id) ? isCardFailed(savedMap.get(item.id)!) : false}
                  busy={busyIds.has(item.id)}
                  onClick={() => onToggleSave(item)}
                />
                <button
                  onClick={e => {
                    e.stopPropagation();
                    onSpeakJapanese(item.pattern || item.masterExampleJp);
                  }}
                  title="Phát âm cấu trúc ngữ pháp"
                  style={{
                    background: '#faf8f5',
                    border: '1px solid #e7e5e4',
                    borderRadius: '50%',
                    width: 28,
                    height: 28,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    color: '#57534e',
                    padding: 0
                  }}
                >
                  <Volume2 size={14} />
                </button>
                <span style={{ fontSize: 13, color: '#78716c', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  {isExpanded ? (
                    <>Thu gọn <ChevronUp size={14} /></>
                  ) : (
                    <>Chi tiết <ChevronDown size={14} /></>
                  )}
                </span>
              </div>
            </div>

            {/* Chi tiết 6 thành phần ngữ pháp (Khi mở rộng) */}
            {isExpanded && (
              <div className="grammar-card-body" style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 18 }}>
                {/* 1. Cấu trúc / Công thức ghép (Structure) */}
                {item.structure && (
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 800, color: '#78716c', textTransform: 'uppercase', marginBottom: 6, letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <PenTool size={13} color="#78716c" /> Cấu Trúc / Công Thức Ghép:
                    </div>
                    <div className="grammar-structure-box" style={{
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: 8,
                      padding: '10px 14px',
                      fontSize: 15,
                      fontWeight: 700,
                      color: '#1e3a8a',
                      fontFamily: 'monospace'
                    }}>
                      {item.structure}
                    </div>
                  </div>
                )}

                {/* 2. Giải thích ý nghĩa & cách dùng (Explanation) */}
                <div>
                  <div style={{ fontSize: 12, fontWeight: 800, color: '#78716c', textTransform: 'uppercase', marginBottom: 6, letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <BookOpen size={13} color="#78716c" /> Giải Thích & Hoàn Cảnh Sử Dụng:
                  </div>
                  <div className="grammar-explanation-box" style={{ fontSize: 14, color: '#334155', lineHeight: 1.6, background: '#faf8f5', padding: '12px 16px', borderRadius: 8, border: '1px solid #ebe7df' }}>
                    {item.explanation}
                  </div>
                </div>

                {/* 3. Bẫy lỗi sai người Việt hay mắc (Common Mistake) */}
                {item.commonMistake && (
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 800, color: '#991b1b', textTransform: 'uppercase', marginBottom: 6, letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <AlertTriangle size={13} color="#ef4444" /> Bẫy Lỗi Sai Cần Tránh:
                    </div>
                    <div className="grammar-mistake-box" style={{
                      background: '#fef2f2',
                      border: '1px solid #fecaca',
                      borderLeft: '4px solid #ef4444',
                      borderRadius: 8,
                      padding: '12px 16px',
                      fontSize: 13,
                      color: '#7f1d1d',
                      lineHeight: 1.6
                    }}>
                      {item.commonMistake}
                    </div>
                  </div>
                )}

                {/* 4. Danh sách câu ví dụ chuẩn (Examples + Pronunciation) */}
                {item.examples && item.examples.length > 0 && (
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 800, color: '#78716c', textTransform: 'uppercase', marginBottom: 8, letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <Sparkles size={13} color="#d97706" /> Câu Ví Dụ Điển Hình:
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {item.examples.map((ex, i) => (
                        <div
                          key={i}
                          style={{
                            background: '#ffffff',
                            border: '1px solid #ebe7df',
                            borderRadius: 8,
                            padding: '10px 14px',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 12
                          }}
                        >
                          <div style={{ flex: 1 }}>
                            <div className="grammar-example-jp" style={{ fontSize: 14, fontWeight: 700, color: '#1c2536', marginBottom: 3 }}>
                              {ex.sentence}
                            </div>
                            <div className="grammar-example-vi" style={{ fontSize: 13, color: '#57534e' }}>
                              {ex.translation}
                            </div>
                          </div>
                          <button
                            onClick={() => onSpeakJapanese(ex.sentence)}
                            title="Phát âm câu"
                            style={{
                              background: '#faf8f5',
                              border: '1px solid #d6d3d1',
                              borderRadius: 6,
                              padding: '5px 8px',
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: '#57534e'
                            }}
                          >
                            <Volume2 size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 5. Đoạn hội thoại mẫu thực chiến (Dialogue) */}
                {item.dialogue && item.dialogue.lines && item.dialogue.lines.length > 0 && (
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 800, color: '#78716c', textTransform: 'uppercase', marginBottom: 8, letterSpacing: '0.5px', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <MessageSquare size={13} color="#78716c" /> Đoạn Hội Thoại Thực Chiến: {item.dialogue.title ? `(${item.dialogue.title})` : ''}
                    </div>
                    <div style={{
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: 10,
                      padding: '14px 16px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 10
                    }}>
                      {item.dialogue.lines.map((line, li) => {
                        const isSpeakerA = line.speaker === 'A';
                        return (
                          <div key={li} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                            <span style={{
                              padding: '2px 8px',
                              borderRadius: 6,
                              fontSize: 11,
                              fontWeight: 900,
                              background: isSpeakerA ? '#dbeafe' : '#e0e7ff',
                              color: isSpeakerA ? '#1e40af' : '#3730a3',
                              minWidth: 26,
                              textAlign: 'center'
                            }}>
                              {line.speaker}
                            </span>
                            <div style={{ flex: 1 }}>
                              <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>
                                {line.text}
                              </div>
                              <div style={{ fontSize: 12, color: '#64748b', marginTop: 1 }}>
                                {line.translation}
                              </div>
                            </div>
                            <button
                              onClick={() => onSpeakJapanese(line.text)}
                              title="Phát âm"
                              style={{
                                background: 'transparent',
                                border: 'none',
                                cursor: 'pointer',
                                padding: 4,
                                color: '#64748b',
                                display: 'inline-flex',
                                alignItems: 'center'
                              }}
                            >
                              <Volume2 size={13} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  </div>
);
