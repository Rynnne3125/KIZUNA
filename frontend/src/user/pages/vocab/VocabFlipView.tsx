import React from 'react';
import { ChevronLeft, ChevronRight, Maximize2, Minimize2, RotateCcw } from 'lucide-react';
import { VocabularyItem } from '../../types/kizuna';
import { SakuraFallingBackground } from '../../components/SakuraFallingBackground';
import { VocabShuffleToggle } from './VocabShuffleToggle';
import { VocabFlipCard } from './VocabFlipCard';
import type { SavedSrsCard } from '../../services/savedCardsService';

interface VocabFlipViewProps {
  studyContainerRef: React.RefObject<HTMLDivElement>;
  isFullscreen: boolean;
  isShuffle: boolean;
  slideDirection: 'next' | 'prev';
  unitWordCount: number;
  flipActiveIndex: number;
  isFlipped: boolean;
  masteredCount: number;
  learningCount: number;
  flipStudyList: VocabularyItem[];
  flipFinished: boolean;
  dragX: number;
  isDragging: boolean;
  onToggleFullscreen: () => void;
  onSetShuffle: (shuffle: boolean) => void;
  onReshuffle: () => void;
  onSpeakJapanese: (text: string) => void;
  onMarkFlipResult: (mastered: boolean) => void;
  onRestartAllFlip: () => void;
  onRestartUnlearnedFlip: () => void;
  onPointerDown: (e: React.PointerEvent) => void;
  onPointerMove: (e: React.PointerEvent) => void;
  onPointerUp: (e: React.PointerEvent) => void;
  onPointerCancel: () => void;
  savedMap: Map<string, SavedSrsCard>;
  busyIds: Set<string>;
  onToggleSave: (item: VocabularyItem) => void;
}

export const VocabFlipView: React.FC<VocabFlipViewProps> = ({
  studyContainerRef,
  isFullscreen,
  isShuffle,
  slideDirection,
  unitWordCount,
  flipActiveIndex,
  isFlipped,
  masteredCount,
  learningCount,
  flipStudyList,
  flipFinished,
  dragX,
  isDragging,
  onToggleFullscreen,
  onSetShuffle,
  onReshuffle,
  onSpeakJapanese,
  onMarkFlipResult,
  onRestartAllFlip,
  onRestartUnlearnedFlip,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  savedMap,
  busyIds,
  onToggleSave
}) => {
  const activeItem = flipStudyList[flipActiveIndex];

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

                <VocabShuffleToggle
                  isShuffle={isShuffle}
                  onSetShuffle={onSetShuffle}
                  onReshuffle={onReshuffle}
                  orderedTitle="Sắp xếp thẻ theo thứ tự bài học có sẵn"
                  shuffleTitle="Sắp xếp thẻ ngẫu nhiên"
                  reshuffleTitle="Nhấn để xáo trộn lại thẻ"
                  paddingX={10}
                />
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

          {activeItem && (
            <VocabFlipCard
              item={activeItem}
              activeIndex={flipActiveIndex}
              slideDirection={slideDirection}
              isFullscreen={isFullscreen}
              isDragging={isDragging}
              dragX={dragX}
              isFlipped={isFlipped}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerCancel}
              onSpeakJapanese={onSpeakJapanese}
              savedCard={savedMap.get(activeItem.id)}
              saveBusy={busyIds.has(activeItem.id)}
              onToggleSave={() => onToggleSave(activeItem)}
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
        /* Tổng kết Dạng 1 */
        <div style={{
          maxWidth: 480,
          width: '100%',
          margin: 'auto',
          background: '#ffffff',
          borderRadius: 14,
          border: '1px solid #ebe7df',
          padding: 32,
          textAlign: 'center',
          boxShadow: '0 4px 12px rgba(0,0,0,0.04)',
          position: 'relative',
          zIndex: 2
        }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 44,
            height: 44,
            borderRadius: 22,
            background: '#f1f8f3',
            color: '#2d6d4b',
            fontSize: 22,
            marginBottom: 10
          }}>
            完
          </div>
          <h3 style={{ fontSize: 20, fontWeight: 800, color: '#1c2536', marginBottom: 6 }}>
            Hoàn thành bài học từ vựng
          </h3>
          {learningCount > 0 && (
            <p style={{ fontSize: 12.5, color: '#9c2a2a', marginBottom: 10 }}>
              Đã tự động đưa {learningCount} thẻ chưa thuộc vào mục Ôn tập trên Trang chủ.
            </p>
          )}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, margin: '20px 0' }}>
            <div style={{ background: '#f1f8f3', border: '1px solid #c6e2ce', borderRadius: 8, padding: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#2d6d4b' }}>覚えた · ĐÃ THUỘC</div>
              <div style={{ fontSize: 26, fontWeight: 900, color: '#2d6d4b', marginTop: 4 }}>
                {masteredCount}
              </div>
            </div>

            <div style={{ background: '#fdf2f0', border: '1px solid #f3d5d2', borderRadius: 8, padding: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#c53d32' }}>まだ · CHƯA THUỘC</div>
              <div style={{ fontSize: 26, fontWeight: 900, color: '#c53d32', marginTop: 4 }}>
                {learningCount}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {learningCount > 0 && (
              <button
                onClick={onRestartUnlearnedFlip}
                style={{
                  padding: '11px 0',
                  background: '#c53d32',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: 8,
                  fontWeight: 700,
                  fontSize: 14,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8
                }}
              >
                <RotateCcw size={16} /> Làm lại các thẻ chưa thuộc ({learningCount} từ)
              </button>
            )}

            <button
              onClick={onRestartAllFlip}
              style={{
                padding: '11px 0',
                background: '#1c2536',
                color: '#ffffff',
                border: 'none',
                borderRadius: 8,
                fontWeight: 700,
                fontSize: 14,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8
              }}
            >
              <RotateCcw size={16} /> Làm lại tất cả ({unitWordCount} từ)
            </button>

            {isFullscreen && (
              <button
                onClick={onToggleFullscreen}
                style={{
                  padding: '10px 0',
                  background: '#ffffff',
                  color: '#44403c',
                  border: '1px solid #d6d3d1',
                  borderRadius: 8,
                  fontWeight: 600,
                  fontSize: 13,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6
                }}
              >
                <Minimize2 size={15} />
                Thoát toàn màn hình (Esc)
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
