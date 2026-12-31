import React from 'react';
import { ArrowUpDown, ChevronLeft, ChevronRight, Maximize2, Minimize2, Shuffle } from 'lucide-react';
import { KanjiItem } from '../../types/kizuna';
import { SakuraFallingBackground } from '../../components/SakuraFallingBackground';
import { JlptLevelKey } from './kanjiConstants';
import { KanjiFlipCard } from './KanjiFlipCard';
import { KanjiFlipSummary } from './KanjiFlipSummary';
import type { SavedSrsCard } from '../../services/savedCardsService';

interface KanjiFlipViewProps {
  studyContainerRef: React.RefObject<HTMLDivElement>;
  isFullscreen: boolean;
  studyScope: 'page' | 'all';
  selectedLevel: JlptLevelKey;
  currentPageCount: number;
  filteredCount: number;
  activeStudyPoolCount: number;
  flipStudyList: KanjiItem[];
  flipActiveIndex: number;
  flipFinished: boolean;
  isShuffle: boolean;
  masteredCount: number;
  learningCount: number;
  slideDirection: 'next' | 'prev';
  isDragging: boolean;
  dragX: number;
  isFlipped: boolean;
  onChangeScope: (scope: 'page' | 'all') => void;
  onToggleFullscreen: () => void;
  onSetShuffle: (shuffle: boolean) => void;
  onReshuffleCurrent: () => void;
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerMove: (e: React.PointerEvent) => void;
  onPointerUp: (e: React.PointerEvent) => void;
  onPointerCancel: () => void;
  onMarkFlipResult: (mastered: boolean) => void;
  onRestartUnlearned: () => void;
  onRestartAll: () => void;
  onSpeak: (text: string) => void;
  savedMap: Map<string, SavedSrsCard>;
  busyIds: Set<string>;
  onToggleSave: (item: KanjiItem) => void;
}

export const KanjiFlipView: React.FC<KanjiFlipViewProps> = ({
  studyContainerRef,
  isFullscreen,
  studyScope,
  selectedLevel,
  currentPageCount,
  filteredCount,
  activeStudyPoolCount,
  flipStudyList,
  flipActiveIndex,
  flipFinished,
  isShuffle,
  masteredCount,
  learningCount,
  slideDirection,
  isDragging,
  dragX,
  isFlipped,
  onChangeScope,
  onToggleFullscreen,
  onSetShuffle,
  onReshuffleCurrent,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onMarkFlipResult,
  onRestartUnlearned,
  onRestartAll,
  onSpeak,
  savedMap,
  busyIds,
  onToggleSave
}) => {
  const currentCard = flipStudyList[flipActiveIndex];

  return (
    <div
      ref={studyContainerRef}
      style={isFullscreen ? {
        position: 'fixed',
        inset: 0,
        zIndex: 99999,
        width: '100vw',
        height: '100vh',
        background: 'linear-gradient(180deg, #fcfbf9 0%, #f4efe6 100%)',
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '16px 20px',
        boxSizing: 'border-box'
      } : undefined}
    >
      {/* Sakura background khi toàn màn hình */}
      {isFullscreen && <SakuraFallingBackground />}

      {/* Lựa chọn phạm vi học: 40 từ của trang hiện tại vs Toàn bộ cấp độ */}
      {!isFullscreen && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 14 }}>
          <button
            onClick={() => onChangeScope('page')}
            style={{
              padding: '4px 12px',
              borderRadius: 6,
              fontSize: 12,
              fontWeight: 700,
              border: '1px solid #d6d3d1',
              background: studyScope === 'page' ? '#c53d32' : '#ffffff',
              color: studyScope === 'page' ? '#ffffff' : '#57534e',
              cursor: 'pointer'
            }}
          >
            Trang hiện tại ({currentPageCount} chữ)
          </button>
          <button
            onClick={() => onChangeScope('all')}
            style={{
              padding: '4px 12px',
              borderRadius: 6,
              fontSize: 12,
              fontWeight: 700,
              border: '1px solid #d6d3d1',
              background: studyScope === 'all' ? '#c53d32' : '#ffffff',
              color: studyScope === 'all' ? '#ffffff' : '#57534e',
              cursor: 'pointer'
            }}
          >
            Toàn bộ {selectedLevel} ({filteredCount} chữ)
          </button>
        </div>
      )}

      {!flipFinished ? (
        <div style={{
          width: '100%',
          maxWidth: isFullscreen ? 720 : 640,
          margin: '0 auto',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: isFullscreen ? 'space-between' : 'flex-start',
          minHeight: isFullscreen ? '100%' : 'auto',
          position: 'relative',
          zIndex: 2
        }}>
          {/* Thanh Header: Tiến trình & Chế độ sắp xếp */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, fontSize: 13, color: '#78716c', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                {isFullscreen && (
                  <button
                    onClick={onToggleFullscreen}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      padding: '5px 12px',
                      borderRadius: 16,
                      border: '1px solid #d6d3d1',
                      background: '#ffffff',
                      color: '#1c2536',
                      fontWeight: 700,
                      fontSize: 12,
                      cursor: 'pointer',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.06)'
                    }}
                    title="Thoát toàn màn hình (Phím F hoặc Esc)"
                  >
                    <Minimize2 size={13} />
                    <span>Thu nhỏ</span>
                    <span style={{ fontSize: 10, color: '#78716c', background: '#f3f4f6', padding: '1px 4px', borderRadius: 4 }}>Esc</span>
                  </button>
                )}

                <span style={{ fontWeight: 700, color: '#1c2536' }}>
                  Thẻ {flipActiveIndex + 1} / {flipStudyList.length}
                </span>

                {/* BỘ CHỌN SẮP XẾP THẺ: THỨ TỰ CÓ SẴN / NGẪU NHIÊN */}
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
                      padding: '3px 10px',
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
                    title="Sắp xếp thẻ theo thứ tự bài học có sẵn"
                  >
                    <ArrowUpDown size={11} />
                    <span>Thứ tự có sẵn</span>
                  </button>

                  <button
                    onClick={() => {
                      if (isShuffle) {
                        onReshuffleCurrent();
                      } else {
                        onSetShuffle(true);
                      }
                    }}
                    style={{
                      padding: '3px 10px',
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
                    title={isShuffle ? 'Nhấn để xáo trộn lại thẻ' : 'Sắp xếp thẻ ngẫu nhiên'}
                  >
                    <Shuffle size={11} />
                    <span>Ngẫu nhiên</span>
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ fontSize: 12 }}>
                  Đã thuộc: <strong style={{ color: '#2d6d4b' }}>{masteredCount}</strong> | Chưa thuộc: <strong style={{ color: '#c53d32' }}>{learningCount}</strong>
                </div>

                {!isFullscreen && (
                  <button
                    onClick={onToggleFullscreen}
                    style={{
                      padding: '4px 10px',
                      fontSize: 12,
                      fontWeight: 600,
                      borderRadius: 16,
                      border: '1px solid #d6d3d1',
                      background: '#ffffff',
                      color: '#1c2536',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                      transition: 'all 0.15s ease'
                    }}
                    title="Bật chế độ học toàn màn hình (Phím F)"
                  >
                    <Maximize2 size={12} />
                    <span>Toàn màn hình</span>
                    <span style={{ fontSize: 10, color: '#78716c', background: '#f3f4f6', padding: '0 4px', borderRadius: 3 }}>F</span>
                  </button>
                )}
              </div>
            </div>

            {/* Thanh tiến trình */}
            <div style={{ width: '100%', height: 4, background: '#e7e3da', borderRadius: 2, marginBottom: 16, overflow: 'hidden' }}>
              <div style={{
                width: `${((flipActiveIndex + 1) / Math.max(1, flipStudyList.length)) * 100}%`,
                height: '100%',
                background: '#c53d32',
                transition: 'width 0.2s ease'
              }} />
            </div>
          </div>

          {/* Hiệu ứng lướt thẻ mượt mà & Lật 3D */}
          {currentCard && (
            <KanjiFlipCard
              item={currentCard}
              flipActiveIndex={flipActiveIndex}
              selectedLevel={selectedLevel}
              slideDirection={slideDirection}
              isDragging={isDragging}
              dragX={dragX}
              isFlipped={isFlipped}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerCancel}
              onSpeak={onSpeak}
              savedCard={savedMap.get(currentCard.id)}
              saveBusy={busyIds.has(currentCard.id)}
              onToggleSave={() => onToggleSave(currentCard)}
            />
          )}

          {/* Các nút điều hướng thẻ & Chỉ dẫn duy nhất */}
          <div>
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 28,
              marginTop: 20
            }}>
              <button
                onClick={() => onMarkFlipResult(false)}
                title="Mũi tên trái: Chưa học (←)"
                aria-label="Chưa học"
                className="transition-all hover:scale-110 active:scale-95"
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: '50%',
                  background: 'rgba(239, 68, 68, 0.08)',
                  color: '#ef4444',
                  border: '1.5px solid rgba(239, 68, 68, 0.25)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  boxShadow: '0 2px 8px rgba(239, 68, 68, 0.12)'
                }}
              >
                <ChevronLeft size={24} strokeWidth={2.5} />
              </button>

              <button
                onClick={() => onMarkFlipResult(true)}
                title="Mũi tên phải: Đã học (→)"
                aria-label="Đã học"
                className="transition-all hover:scale-110 active:scale-95"
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: '50%',
                  background: 'rgba(34, 197, 94, 0.08)',
                  color: '#16a34a',
                  border: '1.5px solid rgba(34, 197, 94, 0.25)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  boxShadow: '0 2px 8px rgba(34, 197, 94, 0.12)'
                }}
              >
                <ChevronRight size={24} strokeWidth={2.5} />
              </button>
            </div>

            {/* Chú thích duy nhất */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              marginTop: 14,
              fontSize: 12.5,
              color: '#64748b',
              textAlign: 'center',
              flexWrap: 'wrap'
            }}>
              <span>Chạm vào thẻ để lật (hoặc phím Space)</span>
              <span style={{ color: '#94a3b8' }}>·</span>
              <span>Mũi tên trái (hoặc vuốt trái) là chưa học</span>
              <span style={{ color: '#94a3b8' }}>·</span>
              <span>Mũi tên phải (hoặc vuốt phải) là đã học</span>
            </div>
          </div>
        </div>
      ) : (
        /* Tổng kết hoàn thành Dạng 1 */
        <KanjiFlipSummary
          masteredCount={masteredCount}
          learningCount={learningCount}
          totalPoolCount={activeStudyPoolCount}
          isFullscreen={isFullscreen}
          onRestartUnlearned={onRestartUnlearned}
          onRestartAll={onRestartAll}
          onToggleFullscreen={onToggleFullscreen}
        />
      )}
    </div>
  );
};
