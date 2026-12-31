import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Grid3X3, Pause, Play, RotateCcw } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';
import { StrokeData, StrokeNumberData } from './kanjiConstants';

interface LocalKanjiVgEntry {
  s: string[];
  n: [string, string][];
}

let localKanjiVgPromise: Promise<Record<string, LocalKanjiVgEntry> | null> | null = null;

function loadLocalKanjiVg(): Promise<Record<string, LocalKanjiVgEntry> | null> {
  if (!localKanjiVgPromise) {
    localKanjiVgPromise = fetch('/kanjivg/n5-n3.json')
      .then(res => (res.ok ? (res.json() as Promise<Record<string, LocalKanjiVgEntry>>) : null))
      .catch(() => null);
  }
  return localKanjiVgPromise;
}

const SPEEDS = [
  { label: 'Chậm', ms: 900 },
  { label: 'Vừa', ms: 550 },
  { label: 'Nhanh', ms: 320 }
] as const;

/**
 * Stroke-order observation viewer strictly for displaying animated KanjiVG stroke order.
 * Interactive handwritten drawing lives in the dedicated `3 Luyện viết` tab (`KanjiWritingView`).
 */
export const KanjiStrokeBox: React.FC<{ kanji: string; strokeCount: number }> = ({ kanji, strokeCount }) => {
  const { isDark } = useTheme();
  const [loadingSvg, setLoadingSvg] = useState<boolean>(true);
  const [strokes, setStrokes] = useState<StrokeData[]>([]);
  const [numbers, setNumbers] = useState<StrokeNumberData[]>([]);
  const [currentStrokeIndex, setCurrentStrokeIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [drawDuration, setDrawDuration] = useState<number>(550);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [loopCount, setLoopCount] = useState<number>(0);

  const hex = useMemo(() => {
    if (!kanji) return '';
    return kanji.charCodeAt(0).toString(16).padStart(5, '0');
  }, [kanji]);

  useEffect(() => {
    if (!hex) return;
    let cancelled = false;
    setCurrentStrokeIndex(0);
    setLoopCount(0);
    setIsPlaying(true);
    setLoadingSvg(true);

    const applyEntry = (entry: LocalKanjiVgEntry) => {
      const parsedStrokes: StrokeData[] = entry.s.map((d, idx) => ({
        id: `kvg_${hex}-s${idx + 1}`,
        num: idx + 1,
        d
      }));
      const parsedNumbers: StrokeNumberData[] = entry.n.map(([text, transform], idx) => ({
        num: parseInt(text, 10) || idx + 1,
        transform,
        text
      }));
      if (!cancelled) {
        setStrokes(parsedStrokes);
        setNumbers(parsedNumbers);
      }
    };

    const fetchFromCdn = () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        if (!cancelled) {
          setStrokes([]);
          setNumbers([]);
        }
        return Promise.resolve();
      }
      const url = `https://cdn.jsdelivr.net/gh/KanjiVG/kanjivg@master/kanji/${hex}.svg`;
      return fetch(url)
        .then(res => {
          if (res.ok) return res.text();
          throw new Error('SVG not found');
        })
        .then(svgText => {
          const parser = new DOMParser();
          const doc = parser.parseFromString(svgText, 'image/svg+xml');
          const pathEls = Array.from(doc.querySelectorAll('path[id*="-s"]'));
          const parsedStrokes: StrokeData[] = pathEls.map((el, idx) => {
            const id = el.getAttribute('id') || `s${idx + 1}`;
            const numMatch = id.match(/-s(\d+)$/);
            const num = numMatch ? parseInt(numMatch[1], 10) : idx + 1;
            return { id, num, d: el.getAttribute('d') || '' };
          });
          const textEls = Array.from(doc.querySelectorAll('g[id*="StrokeNumbers"] text'));
          const parsedNumbers: StrokeNumberData[] = textEls.map((el, idx) => {
            const text = el.textContent || `${idx + 1}`;
            return {
              num: parseInt(text, 10) || idx + 1,
              transform: el.getAttribute('transform') || '',
              text
            };
          });
          if (!cancelled) {
            setStrokes(parsedStrokes);
            setNumbers(parsedNumbers);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setStrokes([]);
            setNumbers([]);
          }
        });
    };

    loadLocalKanjiVg()
      .then(bundle => {
        const local = bundle?.[hex];
        if (local && Array.isArray(local.s) && local.s.length > 0) {
          applyEntry(local);
          return;
        }
        return fetchFromCdn();
      })
      .finally(() => {
        if (!cancelled) setLoadingSvg(false);
      });

    return () => {
      cancelled = true;
    };
  }, [hex]);

  useEffect(() => {
    if (!isPlaying || strokes.length === 0) return;
    let timer: ReturnType<typeof setTimeout>;
    if (currentStrokeIndex < strokes.length) {
      timer = setTimeout(() => setCurrentStrokeIndex(prev => prev + 1), drawDuration + 120);
    } else {
      timer = setTimeout(() => {
        setCurrentStrokeIndex(0);
        setLoopCount(c => c + 1);
      }, 1500);
    }
    return () => clearTimeout(timer);
  }, [isPlaying, strokes.length, currentStrokeIndex, loopCount, drawDuration]);

  const totalStrokes = strokes.length > 0 ? strokes.length : strokeCount;

  return (
    <div style={{
      background: isDark ? '#1e293b' : '#faf8f5',
      borderRadius: 14,
      border: isDark ? '1px solid #334155' : '1px solid #ebe7df',
      padding: '18px 20px',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 12
    }}>
      <div style={{ fontSize: 12.5, fontWeight: 800, color: isDark ? '#e2e8f0' : '#44403c' }}>
        Thứ tự từng nét vẽ ({strokes.length > 0 ? `${Math.min(currentStrokeIndex + 1, totalStrokes)}/${totalStrokes}` : totalStrokes} nét)
      </div>

      <div style={{
        position: 'relative',
        width: '100%',
        maxWidth: 260,
        aspectRatio: '1 / 1',
        background: isDark ? '#0f172a' : '#ffffff',
        borderRadius: 12,
        border: isDark ? '1.5px solid #334155' : '1.5px solid #e2e8f0',
        boxShadow: isDark ? '0 4px 16px rgba(0, 0, 0, 0.35)' : '0 4px 16px rgba(0, 0, 0, 0.04)',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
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

        {loadingSvg ? (
          <div style={{ fontSize: 13, color: '#94a3b8' }}>Đang tải nét vẽ...</div>
        ) : strokes.length > 0 ? (
          <svg
            key={`kanji-svg-${kanji}-${loopCount}-${isPlaying}`}
            viewBox="0 0 109 109"
            style={{ position: 'relative', zIndex: 1, width: '92%', height: '92%', overflow: 'visible' }}
          >
            {strokes.map(st => (
              <path
                key={`ghost-${st.id}`}
                d={st.d}
                fill="none"
                stroke={isDark ? '#334155' : '#e2e8f0'}
                strokeWidth={1.6}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
            {strokes.map((st, i) => {
              const isCompleted = i < currentStrokeIndex || currentStrokeIndex === strokes.length;
              const isDrawingNow = i === currentStrokeIndex;
              if (isCompleted) {
                return (
                  <path
                    key={`done-${st.id}`}
                    d={st.d}
                    pathLength="100"
                    fill="none"
                    stroke={isDark ? '#e2e8f0' : '#1e293b'}
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    style={{ strokeDasharray: 100, strokeDashoffset: 0 }}
                  />
                );
              }
              if (isDrawingNow) {
                return (
                  <path
                    key={`active-${st.id}-${loopCount}`}
                    d={st.d}
                    pathLength="100"
                    fill="none"
                    stroke={isDark ? '#f87171' : '#ef4444'}
                    strokeWidth={3}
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
              const strokeIdx = numItem.num - 1;
              const isCurrent = strokeIdx === currentStrokeIndex;
              const isDrawn = strokeIdx < currentStrokeIndex || currentStrokeIndex === strokes.length;
              return (
                <text
                  key={ni}
                  transform={numItem.transform}
                  style={{
                    fontSize: isCurrent ? '10px' : '7.5px',
                    fontWeight: isCurrent ? 900 : 700,
                    fill: isCurrent
                      ? (isDark ? '#f87171' : '#ef4444')
                      : isDrawn
                        ? (isDark ? '#cbd5e1' : '#94a3b8')
                        : (isDark ? '#64748b' : '#cbd5e1'),
                    opacity: isCurrent ? 1 : (isDrawn ? 0.85 : 0.5)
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
            fontSize: 120,
            fontFamily: "'Hiragino Mincho ProN', 'Yu Mincho', serif",
            color: isDark ? '#e2e8f0' : '#1c2536',
            fontWeight: 600
          }}>
            {kanji}
          </div>
        )}
      </div>

      {strokes.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button
              type="button"
              aria-label="Nét trước"
              onClick={() => {
                setIsPlaying(false);
                setCurrentStrokeIndex(prev => Math.max(0, prev - 1));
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
                background: '#c53d32',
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
                setCurrentStrokeIndex(prev => Math.min(strokes.length, prev + 1));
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
                setCurrentStrokeIndex(0);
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
                    border: active ? '1px solid #c53d32' : (isDark ? '1px solid #475569' : '1px solid #d6d3d1'),
                    background: active ? (isDark ? 'rgba(197, 61, 50, 0.25)' : '#fdf2f0') : (isDark ? '#0f172a' : '#fff'),
                    color: active ? (isDark ? '#fca5a5' : '#c53d32') : (isDark ? '#cbd5e1' : '#78716c'),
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
              onClick={() => setShowGrid(g => !g)}
              style={{
                padding: '3px 9px',
                borderRadius: 12,
                border: showGrid ? '1px solid #0284c7' : (isDark ? '1px solid #475569' : '1px solid #d6d3d1'),
                background: showGrid ? (isDark ? 'rgba(2, 132, 199, 0.22)' : '#e0f2fe') : (isDark ? '#0f172a' : '#fff'),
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
          <div style={{ fontSize: 10, color: isDark ? '#64748b' : '#94a3b8' }}>
            Dữ liệu nét vẽ: KanjiVG (U+{hex.toUpperCase()})
          </div>
        </div>
      )}
    </div>
  );
};
