import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Grid3X3, Pause, Play, RotateCcw } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';
import { getCharTypeLabel, type CharStrokeBundle } from './vocabWritingHelpers';

interface VocabWritingObservationPanelProps {
  char: string;
  bundle: CharStrokeBundle | null;
  loading: boolean;
  showGrid: boolean;
  onToggleGrid: () => void;
}

const SPEEDS = [
  { label: 'Chậm', ms: 900 },
  { label: 'Vừa', ms: 550 },
  { label: 'Nhanh', ms: 320 }
] as const;

export const VocabWritingObservationPanel: React.FC<VocabWritingObservationPanelProps> = ({
  char,
  bundle,
  loading,
  showGrid,
  onToggleGrid
}) => {
  const { isDark } = useTheme();
  const [currentStrokeIdx, setCurrentStrokeIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [drawDuration, setDrawDuration] = useState<number>(550);
  const [loopCount, setLoopCount] = useState(0);

  const strokes = bundle?.strokes || [];
  const numbers = bundle?.numbers || [];

  useEffect(() => {
    setCurrentStrokeIdx(0);
    setLoopCount(0);
    setIsPlaying(true);
  }, [char]);

  useEffect(() => {
    if (!isPlaying || strokes.length === 0) return;
    let timer: ReturnType<typeof setTimeout>;
    if (currentStrokeIdx < strokes.length) {
      timer = setTimeout(() => setCurrentStrokeIdx(prev => prev + 1), drawDuration + 120);
    } else {
      timer = setTimeout(() => {
        setCurrentStrokeIdx(0);
        setLoopCount(c => c + 1);
      }, 1500);
    }
    return () => clearTimeout(timer);
  }, [isPlaying, strokes.length, currentStrokeIdx, drawDuration, loopCount]);

  return (
    <div style={{
      background: isDark ? '#1e293b' : '#faf8f5',
      borderRadius: 14,
      border: isDark ? '1px solid #334155' : '1px solid #ebe7df',
      padding: 16,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 12
    }}>
      <style>{`
        @keyframes drawKvgStroke {
          0% { stroke-dashoffset: 100; }
          100% { stroke-dashoffset: 0; }
        }
      `}</style>

      <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, fontWeight: 800, color: isDark ? '#e2e8f0' : '#44403c', gap: 6, flexWrap: 'wrap' }}>
        <span>Mẫu quan sát chi tiết</span>
        {bundle && (
          <span style={{
            fontSize: 11,
            fontWeight: 700,
            color: isDark ? '#fcd34d' : '#b45309',
            background: isDark ? 'rgba(180, 83, 9, 0.25)' : '#fef3c7',
            padding: '2px 8px',
            borderRadius: 10
          }}>
            {getCharTypeLabel(bundle.charType)} {strokes.length > 0 ? `• ${Math.min(currentStrokeIdx + 1, strokes.length)}/${strokes.length} nét` : ''}
          </span>
        )}
      </div>

      <div style={{
        position: 'relative',
        width: '100%',
        maxWidth: 260,
        aspectRatio: '1 / 1',
        background: isDark ? '#0f172a' : '#ffffff',
        borderRadius: 12,
        border: isDark ? '1.5px solid #334155' : '1.5px solid #e2e8f0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden'
      }}>
        {showGrid && (
          <svg
            viewBox="0 0 100 100"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
          >
            <line x1="50" y1="0" x2="50" y2="100" stroke={isDark ? '#334155' : '#cbd5e1'} strokeWidth="0.6" strokeDasharray="3 3" />
            <line x1="0" y1="50" x2="100" y2="50" stroke={isDark ? '#334155' : '#cbd5e1'} strokeWidth="0.6" strokeDasharray="3 3" />
            <line x1="0" y1="0" x2="100" y2="100" stroke={isDark ? '#1e293b' : '#e2e8f0'} strokeWidth="0.5" strokeDasharray="2 4" />
            <line x1="100" y1="0" x2="0" y2="100" stroke={isDark ? '#1e293b' : '#e2e8f0'} strokeWidth="0.5" strokeDasharray="2 4" />
          </svg>
        )}

        {loading ? (
          <span style={{ fontSize: 13, color: '#94a3b8' }}>Đang nạp mẫu nét viết...</span>
        ) : strokes.length > 0 ? (
          <svg
            key={`obs-${char}-${loopCount}-${isPlaying}`}
            viewBox="0 0 109 109"
            style={{ position: 'relative', zIndex: 1, width: '92%', height: '92%', overflow: 'visible' }}
          >
            {strokes.map(st => (
              <path
                key={`g-${st.id}`}
                d={st.d}
                fill="none"
                stroke={isDark ? '#334155' : '#e2e8f0'}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
            {strokes.map((st, i) => {
              const done = i < currentStrokeIdx || currentStrokeIdx === strokes.length;
              const active = i === currentStrokeIdx;
              if (done) {
                return (
                  <path
                    key={`d-${st.id}`}
                    d={st.d}
                    fill="none"
                    stroke={isDark ? '#f8fafc' : '#1e293b'}
                    strokeWidth={2.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                );
              }
              if (active) {
                return (
                  <path
                    key={`a-${st.id}-${loopCount}`}
                    d={st.d}
                    pathLength="100"
                    fill="none"
                    stroke="#dc2626"
                    strokeWidth={3.3}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={isPlaying ? {
                      strokeDasharray: 100,
                      strokeDashoffset: 100,
                      animation: `drawKvgStroke ${drawDuration}ms cubic-bezier(0.25, 0.1, 0.25, 1) forwards`
                    } : undefined}
                  />
                );
              }
              return null;
            })}
            {numbers.map((numItem, ni) => {
              const idx = numItem.num - 1;
              const isCur = idx === currentStrokeIdx;
              return (
                <text
                  key={ni}
                  transform={numItem.transform}
                  style={{
                    fontSize: isCur ? '10.5px' : '7.5px',
                    fontWeight: isCur ? 900 : 700,
                    fill: isCur ? '#dc2626' : (isDark ? '#94a3b8' : '#64748b')
                  }}
                >
                  {numItem.text}
                </text>
              );
            })}
          </svg>
        ) : (
          <div style={{
            position: 'relative',
            zIndex: 1,
            fontSize: 150,
            fontFamily: "'Hiragino Mincho ProN', 'Yu Mincho', 'Noto Serif JP', serif",
            color: isDark ? '#e2e8f0' : '#1c2536'
          }}>
            {char}
          </div>
        )}
      </div>

      {strokes.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, width: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button
              type="button"
              aria-label="Nét trước"
              onClick={() => {
                setIsPlaying(false);
                setCurrentStrokeIdx(prev => Math.max(0, prev - 1));
              }}
              style={{
                padding: '5px 8px',
                borderRadius: 7,
                border: isDark ? '1px solid #475569' : '1px solid #d6d3d1',
                background: isDark ? '#0f172a' : '#fff',
                color: isDark ? '#e2e8f0' : '#44403c',
                cursor: 'pointer',
                display: 'inline-flex'
              }}
            >
              <ChevronLeft size={14} />
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying(p => !p)}
              style={{
                padding: '5px 12px',
                borderRadius: 7,
                border: 'none',
                background: '#b45309',
                color: '#fff',
                fontSize: 11.5,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4
              }}
            >
              {isPlaying ? <Pause size={13} /> : <Play size={13} />}
              <span>{isPlaying ? 'Tạm dừng' : 'Chạy mẫu'}</span>
            </button>
            <button
              type="button"
              aria-label="Nét sau"
              onClick={() => {
                setIsPlaying(false);
                setCurrentStrokeIdx(prev => Math.min(strokes.length, prev + 1));
              }}
              style={{
                padding: '5px 8px',
                borderRadius: 7,
                border: isDark ? '1px solid #475569' : '1px solid #d6d3d1',
                background: isDark ? '#0f172a' : '#fff',
                color: isDark ? '#e2e8f0' : '#44403c',
                cursor: 'pointer',
                display: 'inline-flex'
              }}
            >
              <ChevronRight size={14} />
            </button>
            <button
              type="button"
              onClick={() => {
                setCurrentStrokeIdx(0);
                setLoopCount(c => c + 1);
                setIsPlaying(true);
              }}
              style={{
                padding: '5px 10px',
                borderRadius: 7,
                border: isDark ? '1px solid #475569' : '1px solid #d6d3d1',
                background: isDark ? '#0f172a' : '#fff',
                color: isDark ? '#e2e8f0' : '#44403c',
                fontSize: 11.5,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4
              }}
            >
              <RotateCcw size={12} />
              <span>Xem lại</span>
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
            {SPEEDS.map(sp => {
              const active = drawDuration === sp.ms;
              return (
                <button
                  key={sp.ms}
                  type="button"
                  onClick={() => setDrawDuration(sp.ms)}
                  style={{
                    padding: '3px 9px',
                    borderRadius: 12,
                    border: active ? '1px solid #b45309' : (isDark ? '1px solid #475569' : '1px solid #d6d3d1'),
                    background: active ? (isDark ? 'rgba(180, 83, 9, 0.28)' : '#fef3c7') : (isDark ? '#0f172a' : '#ffffff'),
                    color: active ? (isDark ? '#fcd34d' : '#92400e') : (isDark ? '#cbd5e1' : '#78716c'),
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  {sp.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={onToggleGrid}
              style={{
                padding: '3px 9px',
                borderRadius: 12,
                border: showGrid ? '1px solid #0284c7' : (isDark ? '1px solid #475569' : '1px solid #d6d3d1'),
                background: showGrid ? (isDark ? 'rgba(2, 132, 199, 0.22)' : '#e0f2fe') : (isDark ? '#0f172a' : '#ffffff'),
                color: showGrid ? (isDark ? '#7dd3fc' : '#0369a1') : (isDark ? '#cbd5e1' : '#78716c'),
                fontSize: 11,
                fontWeight: 700,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3
              }}
            >
              <Grid3X3 size={11} />
              <span>Ô li</span>
            </button>
          </div>
        </div>
      )}

      <div style={{ fontSize: 10.5, color: isDark ? '#94a3b8' : '#78716c', textAlign: 'center' }}>
        {bundle?.source === 'FONT_GUIDE'
          ? 'Hiển thị mẫu chữ chuẩn (chưa có dữ liệu SVG nét riêng cho ký tự này).'
          : bundle
            ? `Dữ liệu nét vẽ: KanjiVG (U+${bundle.hex.toUpperCase()})`
            : ' '}
      </div>
    </div>
  );
};
