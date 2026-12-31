import React from 'react';
import { Bookmark, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Search, X } from 'lucide-react';
import { KanjiItem } from '../../types/kizuna';
import { JlptLevelKey, PAGE_SIZE } from './kanjiConstants';
import { KanjiDetailPanel } from './KanjiDetailPanel';
import { isCardFailed, type SavedSrsCard } from '../../services/savedCardsService';

interface KanjiListViewProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  activePage: number;
  totalPages: number;
  filteredCount: number;
  currentPageItems: KanjiItem[];
  selectedKanji: KanjiItem | null;
  selectedLevel: JlptLevelKey;
  onPageChange: (page: number) => void;
  onSelectKanji: (item: KanjiItem) => void;
  onPracticeWriting?: (item: KanjiItem) => void;
  onSpeak: (text: string) => void;
  savedMap: Map<string, SavedSrsCard>;
  busyIds: Set<string>;
  onToggleSave: (item: KanjiItem) => void;
}

export const KanjiListView: React.FC<KanjiListViewProps> = ({
  searchTerm,
  onSearchChange,
  activePage,
  totalPages,
  filteredCount,
  currentPageItems,
  selectedKanji,
  selectedLevel,
  onPageChange,
  onSelectKanji,
  onPracticeWriting,
  onSpeak,
  savedMap,
  busyIds,
  onToggleSave
}) => {
  return (
    <div>
      {/* Thanh điều khiển phân trang & Tìm kiếm */}
      <div className="kanji-pagination-bar" style={{
        background: '#ffffff',
        border: '1px solid #ebe7df',
        borderRadius: 12,
        padding: '12px 18px',
        marginBottom: 16,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 12
      }}>
        <div className="kanji-search-box" style={{ minWidth: 260, flex: 1, position: 'relative', maxWidth: 380 }}>
          <Search style={{
            position: 'absolute',
            left: 12,
            top: '50%',
            transform: 'translateY(-50%)',
            width: 15,
            height: 15,
            color: '#94a3b8',
            pointerEvents: 'none'
          }} />
          <input
            type="text"
            placeholder="Tìm chữ Hán, Hán Việt, nghĩa (ví dụ: 休, HƯU, Nghỉ ngơi)..."
            value={searchTerm}
            onChange={e => onSearchChange(e.target.value)}
            style={{
              width: '100%',
              padding: '8px 32px 8px 36px',
              borderRadius: 8,
              border: '1px solid #d6d3d1',
              fontSize: 13,
              outline: 'none',
              background: '#faf8f5',
              boxSizing: 'border-box',
              transition: 'border-color 0.15s ease'
            }}
          />
          {searchTerm && (
            <button
              onClick={() => onSearchChange('')}
              style={{
                position: 'absolute',
                right: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: 2,
                color: '#94a3b8',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
              title="Xóa tìm kiếm"
            >
              <X style={{ width: 14, height: 14 }} />
            </button>
          )}
        </div>

        {/* Phân trang: Hiển thị 40 từ / trang */}
        <div className="kanji-page-buttons" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13, color: '#78716c', fontWeight: 600, marginRight: 6 }}>
            Trang <strong>{activePage}</strong> / {totalPages} (Chữ {(activePage - 1) * PAGE_SIZE + 1} - {Math.min(activePage * PAGE_SIZE, filteredCount)} / {filteredCount})
          </span>

          <button
            disabled={activePage <= 1}
            onClick={() => onPageChange(1)}
            style={{
              padding: '5px 8px',
              borderRadius: 6,
              border: '1px solid #d6d3d1',
              background: activePage <= 1 ? '#f5f5f4' : '#ffffff',
              color: activePage <= 1 ? '#a8a29e' : '#1c2536',
              cursor: activePage <= 1 ? 'not-allowed' : 'pointer',
              fontSize: 12,
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
            title="Trang đầu"
          >
            <ChevronsLeft style={{ width: 14, height: 14 }} />
          </button>

          <button
            disabled={activePage <= 1}
            onClick={() => onPageChange(activePage - 1)}
            style={{
              padding: '5px 10px',
              borderRadius: 6,
              border: '1px solid #d6d3d1',
              background: activePage <= 1 ? '#f5f5f4' : '#ffffff',
              color: activePage <= 1 ? '#a8a29e' : '#1c2536',
              cursor: activePage <= 1 ? 'not-allowed' : 'pointer',
              fontSize: 12,
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4
            }}
          >
            <ChevronLeft style={{ width: 14, height: 14 }} />
            <span>Trước</span>
          </button>

          {/* Nút bấm số trang */}
          {Array.from({ length: totalPages }, (_, idx) => idx + 1)
            .filter(p => p === 1 || p === totalPages || Math.abs(p - activePage) <= 1)
            .map((p, idx, arr) => {
              const prev = arr[idx - 1];
              return (
                <React.Fragment key={p}>
                  {prev && p - prev > 1 && <span style={{ color: '#a8a29e', fontSize: 12 }}>...</span>}
                  <button
                    onClick={() => onPageChange(p)}
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 6,
                      border: p === activePage ? 'none' : '1px solid #d6d3d1',
                      background: p === activePage ? '#c53d32' : '#ffffff',
                      color: p === activePage ? '#ffffff' : '#1c2536',
                      fontWeight: p === activePage ? 900 : 600,
                      fontSize: 12,
                      cursor: 'pointer'
                    }}
                  >
                    {p}
                  </button>
                </React.Fragment>
              );
            })}

          <button
            disabled={activePage >= totalPages}
            onClick={() => onPageChange(activePage + 1)}
            style={{
              padding: '5px 10px',
              borderRadius: 6,
              border: '1px solid #d6d3d1',
              background: activePage >= totalPages ? '#f5f5f4' : '#ffffff',
              color: activePage >= totalPages ? '#a8a29e' : '#1c2536',
              cursor: activePage >= totalPages ? 'not-allowed' : 'pointer',
              fontSize: 12,
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4
            }}
          >
            <span>Sau</span>
            <ChevronRight style={{ width: 14, height: 14 }} />
          </button>

          <button
            disabled={activePage >= totalPages}
            onClick={() => onPageChange(totalPages)}
            style={{
              padding: '5px 8px',
              borderRadius: 6,
              border: '1px solid #d6d3d1',
              background: activePage >= totalPages ? '#f5f5f4' : '#ffffff',
              color: activePage >= totalPages ? '#a8a29e' : '#1c2536',
              cursor: activePage >= totalPages ? 'not-allowed' : 'pointer',
              fontSize: 12,
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
            title="Trang cuối"
          >
            <ChevronsRight style={{ width: 14, height: 14 }} />
          </button>
        </div>
      </div>

      {/* Bố cục 2 Cột: Cột trái lưới 40 chữ Hán · Cột phải Chi tiết nét vẽ & Mẹo nhớ (Responsive 1 cột trên mobile) */}
      <div className="kanji-layout-grid" style={{ display: 'grid', gridTemplateColumns: 'minmax(280px, 340px) 1fr', gap: 20 }}>
        {/* Cột trái: Lưới 40 chữ Hán của trang hiện tại */}
        <div>
          <div className="kanji-grid-items" style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(78px, 1fr))',
            gap: 8,
            alignContent: 'start'
          }}>
            {currentPageItems.map((item, index) => {
              const isSelected = selectedKanji?.id === item.id;
              const globalIndex = (activePage - 1) * PAGE_SIZE + index + 1;
              return (
                <div
                  key={item.id}
                  onClick={() => {
                    onSelectKanji(item);
                    if (window.innerWidth <= 860) {
                      setTimeout(() => {
                        document.getElementById('kanji-detail-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }, 60);
                    }
                  }}
                  style={{
                    background: isSelected ? '#fdf2f0' : '#ffffff',
                    borderRadius: 10,
                    border: isSelected ? '2px solid #c53d32' : '1px solid #ebe7df',
                    padding: '10px 4px',
                    textAlign: 'center',
                    cursor: 'pointer',
                    boxShadow: isSelected ? '0 4px 10px rgba(197, 61, 50, 0.12)' : '0 1px 3px rgba(0,0,0,0.02)',
                    transition: 'all 0.15s ease',
                    position: 'relative'
                  }}
                >
                  <span style={{
                    position: 'absolute',
                    top: 3,
                    left: 5,
                    fontSize: 9,
                    color: isSelected ? '#c53d32' : '#a8a29e',
                    fontWeight: 700
                  }}>
                    {globalIndex}
                  </span>
                  {savedMap.has(item.id) && (
                    <span
                      title={isCardFailed(savedMap.get(item.id)!) ? 'Đang ở mục Chưa thuộc trên Trang chủ' : 'Đã lưu ôn tập trên Trang chủ'}
                      style={{
                        position: 'absolute',
                        top: 3,
                        right: 4,
                        color: isCardFailed(savedMap.get(item.id)!) ? '#e11d48' : '#059669',
                        display: 'inline-flex'
                      }}
                    >
                      <Bookmark size={11} fill="currentColor" />
                    </span>
                  )}
                  <div style={{
                    fontSize: 26,
                    fontWeight: 600,
                    color: isSelected ? '#c53d32' : '#1c2536',
                    fontFamily: "'Hiragino Mincho ProN', 'Yu Mincho', serif"
                  }}>
                    {item.kanji}
                  </div>
                  <div style={{
                    fontSize: 11,
                    fontWeight: 800,
                    color: isSelected ? '#c53d32' : '#57534e',
                    marginTop: 2,
                    letterSpacing: '0.3px',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    padding: '0 4px'
                  }}>
                    {item.sinoVietnamese}
                  </div>
                </div>
              );
            })}

            {currentPageItems.length === 0 && (
              <div style={{
                gridColumn: '1 / -1',
                padding: '48px 16px',
                textAlign: 'center',
                color: '#94a3b8',
                background: '#ffffff',
                borderRadius: 10,
                border: '1px dashed #e2e8f0',
                fontSize: 13
              }}>
                {searchTerm ? 'Không tìm thấy chữ Hán nào phù hợp với từ khóa.' : 'Đang chuẩn bị danh sách chữ Hán...'}
              </div>
            )}
          </div>
        </div>

        {/* Cột phải: Bảng chi tiết toàn diện (Nét vẽ, Bộ thủ, Mẹo nhớ chiết tự, Âm On/Kun, Từ ghép) */}
        <KanjiDetailPanel
          selectedKanji={selectedKanji}
          selectedLevel={selectedLevel}
          onSpeak={onSpeak}
          onPracticeWriting={onPracticeWriting}
          savedCard={selectedKanji ? savedMap.get(selectedKanji.id) : undefined}
          saveBusy={selectedKanji ? busyIds.has(selectedKanji.id) : false}
          onToggleSave={selectedKanji ? () => onToggleSave(selectedKanji) : undefined}
        />
      </div>
    </div>
  );
};
