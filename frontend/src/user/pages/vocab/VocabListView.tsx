import React from 'react';
import { Volume2, Search } from 'lucide-react';
import { VocabularyItem } from '../../types/kizuna';
import { SaveToSrsButton } from '../../components/SaveToSrsButton';
import { isCardFailed, type SavedSrsCard } from '../../services/savedCardsService';

interface VocabListViewProps {
  filteredList: VocabularyItem[];
  searchTerm: string;
  onSearchTermChange: (value: string) => void;
  onSpeakJapanese: (text: string) => void;
  savedMap: Map<string, SavedSrsCard>;
  busyIds: Set<string>;
  onToggleSave: (item: VocabularyItem) => void;
}

export const VocabListView: React.FC<VocabListViewProps> = ({
  filteredList,
  searchTerm,
  onSearchTermChange,
  onSpeakJapanese,
  savedMap,
  busyIds,
  onToggleSave
}) => {
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: '#57534e' }}>
          {filteredList.length} từ vựng trong bài:
        </div>
        <div style={{ position: 'relative', minWidth: 240 }}>
          <Search size={14} color="#78716c" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }} />
          <input
            type="text"
            placeholder="Tìm từ trong bài..."
            value={searchTerm}
            onChange={e => onSearchTermChange(e.target.value)}
            style={{
              width: '100%',
              padding: '7px 12px 7px 30px',
              borderRadius: 8,
              border: '1px solid #d6d3d1',
              fontSize: 13,
              outline: 'none',
              background: '#ffffff'
            }}
          />
        </div>
      </div>

      {/* BẢNG DESKTOP */}
      <div className="vocab-desktop-table" style={{
        background: '#ffffff',
        borderRadius: 12,
        border: '1px solid #ebe7df',
        overflow: 'hidden',
        boxShadow: '0 1px 4px rgba(0,0,0,0.03)'
      }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: 14 }}>
            <thead>
              <tr style={{ background: '#faf8f5', borderBottom: '2px solid #e7e3da' }}>
                <th style={{ padding: '12px 16px', fontWeight: 700, color: '#57534e', width: '24%' }}>単語 · Từ vựng</th>
                <th style={{ padding: '12px 16px', fontWeight: 700, color: '#57534e', width: '26%' }}>意味 · Nghĩa tiếng Việt</th>
                <th style={{ padding: '12px 16px', fontWeight: 700, color: '#57534e', width: '38%' }}>例文 · Câu ví dụ</th>
                <th style={{ padding: '12px 12px', fontWeight: 700, color: '#57534e', width: '12%', textAlign: 'center' }}>Lưu ôn</th>
              </tr>
            </thead>
            <tbody>
              {filteredList.map((item, idx) => {
                const savedCard = savedMap.get(item.id);
                return (
                <tr key={item.id} style={{ borderBottom: '1px solid #f2eee8', background: idx % 2 === 0 ? '#ffffff' : '#fdfcfa' }}>
                  <td style={{ padding: '12px 16px', verticalAlign: 'top' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 18, fontWeight: 900, color: '#1c2536' }}>
                        {item.term}
                      </span>
                      <button
                        onClick={() => onSpeakJapanese(item.reading || item.term)}
                        title="Phát âm từ"
                        style={{
                          background: '#faf8f5',
                          border: '1px solid #e7e5e4',
                          borderRadius: '50%',
                          width: 26,
                          height: 26,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'pointer',
                          color: '#57534e',
                          padding: 0
                        }}
                      >
                        <Volume2 size={13} />
                      </button>
                    </div>
                    <div style={{ fontSize: 13, color: '#2d6d4b', fontWeight: 600, marginTop: 2 }}>
                      {item.reading}
                    </div>
                    {item.sinoVietnamese && (
                      <div style={{ fontSize: 11, fontWeight: 700, color: '#78716c', marginTop: 2 }}>
                        〔 {item.sinoVietnamese} 〕
                      </div>
                    )}
                  </td>

                  <td style={{ padding: '12px 16px', verticalAlign: 'top' }}>
                    <div style={{ fontWeight: 700, color: '#9c2a2a', fontSize: 14 }}>
                      {item.vietnameseMeaning}
                    </div>
                  </td>

                  <td style={{ padding: '12px 16px', verticalAlign: 'top' }}>
                    {item.exampleSentenceJp ? (
                      <div style={{
                        background: '#faf8f5',
                        padding: '8px 12px',
                        borderRadius: 7,
                        border: '1px solid #ebe7df',
                        borderLeft: '3px solid #c53d32'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                          <div style={{ fontWeight: 600, color: '#1c2536', fontSize: 13, marginBottom: 2 }}>
                            {item.exampleSentenceJp}
                          </div>
                          <button
                            onClick={() => onSpeakJapanese(item.exampleSentenceJp || '')}
                            title="Phát âm câu"
                            style={{
                              background: 'transparent',
                              border: 'none',
                              cursor: 'pointer',
                              padding: 2,
                              color: '#78716c',
                              display: 'inline-flex',
                              alignItems: 'center'
                            }}
                          >
                            <Volume2 size={13} />
                          </button>
                        </div>
                        <div style={{ fontSize: 12, color: '#57534e' }}>
                          {item.exampleSentenceVi}
                        </div>
                      </div>
                    ) : (
                      <span style={{ color: '#a8a29e', fontSize: 12 }}>-</span>
                    )}
                  </td>
                  <td style={{ padding: '12px 12px', verticalAlign: 'top', textAlign: 'center' }}>
                    <SaveToSrsButton
                      compact
                      saved={Boolean(savedCard)}
                      isUnlearned={savedCard ? isCardFailed(savedCard) : false}
                      busy={busyIds.has(item.id)}
                      onClick={() => onToggleSave(item)}
                    />
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* THẺ MOBILE THÂN THIỆN MÀN HÌNH NHỎ */}
      <div className="vocab-mobile-cards">
        {filteredList.map((item) => {
          const savedCard = savedMap.get(item.id);
          return (
          <div
            key={item.id}
            style={{
              background: '#ffffff',
              borderRadius: 12,
              border: '1px solid #ebe7df',
              padding: '14px 16px',
              boxShadow: '0 1px 4px rgba(0,0,0,0.02)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 20, fontWeight: 900, color: '#1c2536' }}>
                    {item.term}
                  </span>
                  <button
                    onClick={() => onSpeakJapanese(item.reading || item.term)}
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
                      color: '#57534e'
                    }}
                  >
                    <Volume2 size={14} />
                  </button>
                </div>
                <div style={{ fontSize: 13, color: '#2d6d4b', fontWeight: 700, marginTop: 1 }}>
                  {item.reading}
                </div>
                {item.sinoVietnamese && (
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#78716c' }}>
                    〔 {item.sinoVietnamese} 〕
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, maxWidth: '48%' }}>
                <SaveToSrsButton
                  compact
                  saved={Boolean(savedCard)}
                  isUnlearned={savedCard ? isCardFailed(savedCard) : false}
                  busy={busyIds.has(item.id)}
                  onClick={() => onToggleSave(item)}
                />
                <div style={{
                  fontSize: 14,
                  fontWeight: 800,
                  color: '#9c2a2a',
                  textAlign: 'right'
                }}>
                  {item.vietnameseMeaning}
                </div>
              </div>
            </div>

            {item.exampleSentenceJp && (
              <div style={{
                background: '#faf8f5',
                padding: '8px 10px',
                borderRadius: 8,
                border: '1px solid #ebe7df',
                borderLeft: '3px solid #c53d32',
                marginTop: 10
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <div style={{ fontWeight: 600, color: '#1c2536', fontSize: 12 }}>
                    {item.exampleSentenceJp}
                  </div>
                  <button
                    onClick={() => onSpeakJapanese(item.exampleSentenceJp || '')}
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
                <div style={{ fontSize: 11, color: '#57534e', marginTop: 2 }}>
                  {item.exampleSentenceVi}
                </div>
              </div>
            )}
          </div>
          );
        })}
      </div>
    </div>
  );
};
