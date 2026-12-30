import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTheme } from '../../hooks/useTheme';
import { StrokeData, StrokeNumberData } from './kanjiConstants';
import { gradeStroke, recordStrokeHabit, type Point2D, type StrokeGradeResult } from './strokeGrader';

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

// Component Tập viết nét & Xem thứ tự nét chữ Hán:
// - Phóng to khung hiển thị (260px x 260px), nét chữ thanh mảnh (slender) tinh tế
// - XÓA BỎ HOÀN TOÀN các đường kẻ giữa gây chướng mắt
// - Vẽ ĐƯỜNG ĐỎ CHẠY TỪ ĐIỂM ĐẦU ĐẾN ĐIỂM KẾT của từng nét theo đúng quỹ đạo viết
// - TỰ ĐỘNG CHẠY LIÊN TỤC LẶP LẠI (Continuous Loop) không cần người dùng phải bấm nút
export const KanjiStrokeBox: React.FC<{ kanji: string; strokeCount: number }> = ({ kanji, strokeCount }) => {
  const { isDark } = useTheme();
  const [tab, setTab] = useState<'diagram' | 'canvas'>('diagram');
  const [loadingSvg, setLoadingSvg] = useState<boolean>(true);
  const [strokes, setStrokes] = useState<StrokeData[]>([]);
  const [numbers, setNumbers] = useState<StrokeNumberData[]>([]);
  const [currentStrokeIndex, setCurrentStrokeIndex] = useState<number>(0);
  const [loopCount, setLoopCount] = useState<number>(0);
  const [showGhost, setShowGhost] = useState<boolean>(true);
  const [gradeMode, setGradeMode] = useState<boolean>(true);
  const [gradedStrokeIdx, setGradedStrokeIdx] = useState<number>(0);
  const [lastGrade, setLastGrade] = useState<StrokeGradeResult | null>(null);
  const [completedKanji, setCompletedKanji] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef<boolean>(false);
  const strokesHistoryRef = useRef<Array<{ points: Point2D[]; color?: string }>>([]);
  const currentPathRef = useRef<Point2D[]>([]);

  // Lấy mã hex unicode của chữ Hán (ví dụ: 休 -> 04f11)
  const hex = useMemo(() => {
    if (!kanji) return '';
    return kanji.charCodeAt(0).toString(16).padStart(5, '0');
  }, [kanji]);

  // Đọc dữ liệu nét vẽ từ gói cục bộ KanjiVG N5-N3 trước (offline 100%), chỉ fallback CDN khi có mạng
  useEffect(() => {
    if (!hex) return;
    let cancelled = false;
    setCurrentStrokeIndex(0);
    setLoopCount(0);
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
            const d = el.getAttribute('d') || '';
            return { id, num, d };
          });
          const textEls = Array.from(doc.querySelectorAll('g[id*="StrokeNumbers"] text'));
          const parsedNumbers: StrokeNumberData[] = textEls.map((el, idx) => {
            const text = el.textContent || `${idx + 1}`;
            const num = parseInt(text, 10) || idx + 1;
            const transform = el.getAttribute('transform') || '';
            return { num, transform, text };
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

  // Thời gian vẽ nét mượt mà
  const drawDuration = 550; // ms để vẽ 1 nét từ đầu đến cuối
  const pauseBetween = 100; // ms nghỉ giữa 2 nét
  const pauseEnd = 1600;    // ms ngắm chữ hoàn thiện trước khi lặp lại

  // Bộ lặp tự động liên tục (Continuous Loop): Tự động vẽ từng nét từ điểm đầu đến điểm kết
  useEffect(() => {
    if (tab !== 'diagram' || strokes.length === 0) return;

    let timer: NodeJS.Timeout;

    if (currentStrokeIndex < strokes.length) {
      // Đang vẽ nét thứ currentStrokeIndex: đợi vẽ xong + nghỉ giữa nét
      timer = setTimeout(() => {
        setCurrentStrokeIndex(prev => prev + 1);
      }, drawDuration + pauseBetween);
    } else {
      // Đã vẽ xong toàn bộ các nét: ngắm chữ hoàn chỉnh rồi tự động lặp lại từ nét 1
      timer = setTimeout(() => {
        setCurrentStrokeIndex(0);
        setLoopCount(c => c + 1);
      }, pauseEnd);
    }

    return () => clearTimeout(timer);
  }, [tab, strokes.length, currentStrokeIndex, loopCount, drawDuration, pauseBetween, pauseEnd]);

  const totalStrokes = strokes.length > 0 ? strokes.length : strokeCount;

  // Vẽ lại toàn bộ các nét đã lưu trên canvas theo màu mực của giao diện Sáng / Tối
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = isDark ? '#f8fafc' : '#1c2536';

    for (const item of strokesHistoryRef.current) {
      const path = item.points;
      if (path.length === 0) continue;
      ctx.strokeStyle = item.color || (isDark ? '#f8fafc' : '#1c2536');
      ctx.beginPath();
      ctx.moveTo(path[0].x, path[0].y);
      if (path.length === 1) {
        ctx.lineTo(path[0].x + 0.01, path[0].y);
      } else {
        for (let i = 1; i < path.length; i++) {
          ctx.lineTo(path[i].x, path[i].y);
        }
      }
      ctx.stroke();
    }
  }, [isDark]);

  useEffect(() => {
    strokesHistoryRef.current = [];
    currentPathRef.current = [];
    setGradedStrokeIdx(0);
    setLastGrade(null);
    setCompletedKanji(false);
  }, [kanji]);

  useEffect(() => {
    if (tab === 'canvas') {
      redrawCanvas();
    }
  }, [kanji, tab, redrawCanvas]);

  // Canvas vẽ nét cọ tay
  const clearCanvas = () => {
    strokesHistoryRef.current = [];
    currentPathRef.current = [];
    setGradedStrokeIdx(0);
    setLastGrade(null);
    setCompletedKanji(false);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const getCanvasPoint = (
    canvas: HTMLCanvasElement,
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY
    };
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pt = getCanvasPoint(canvas, e);
    isDrawingRef.current = true;
    currentPathRef.current = [pt];

    ctx.lineWidth = 5.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = isDark ? '#f8fafc' : '#1c2536';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
  };

  const drawStroke = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pt = getCanvasPoint(canvas, e);
    currentPathRef.current.push(pt);
    ctx.lineWidth = 5.5; // Nét vẽ thanh mảnh thanh thoát
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = isDark ? '#f8fafc' : '#1c2536';
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (isDrawingRef.current && currentPathRef.current.length > 0) {
      const drawn = currentPathRef.current;
      if (gradeMode && strokes.length > 0 && !completedKanji) {
        const targetPaths = strokes.map(s => s.d);
        const result = gradeStroke(drawn, targetPaths, gradedStrokeIdx, 260);
        setLastGrade(result);
        recordStrokeHabit(kanji, result);
        if (result.passed) {
          strokesHistoryRef.current.push({ points: drawn, color: '#10b981' });
          const nextIdx = gradedStrokeIdx + 1;
          setGradedStrokeIdx(nextIdx);
          if (nextIdx >= strokes.length) {
            setCompletedKanji(true);
          }
        } else {
          // Briefly show rejected stroke in red without keeping it on the board
          const canvas = canvasRef.current;
          const ctx = canvas?.getContext('2d');
          if (ctx) {
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(drawn[0].x, drawn[0].y);
            for (let i = 1; i < drawn.length; i++) ctx.lineTo(drawn[i].x, drawn[i].y);
            ctx.stroke();
            setTimeout(() => redrawCanvas(), 380);
          }
        }
        redrawCanvas();
      } else {
        strokesHistoryRef.current.push({ points: drawn });
        if (drawn.length === 1) {
          redrawCanvas();
        }
      }
    }
    currentPathRef.current = [];
    isDrawingRef.current = false;
  };

  return (
    <div style={{
      background: isDark ? '#1e293b' : '#faf8f5',
      borderRadius: 14,
      border: isDark ? '1px solid #334155' : '1px solid #ebe7df',
      padding: '18px 20px',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center'
    }}>
      {/* Nút chuyển đổi Tab: Thứ tự nét vs Tự luyện viết */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
        <button
          onClick={() => setTab('diagram')}
          style={{
            padding: '6px 14px',
            borderRadius: 7,
            fontSize: 12,
            fontWeight: 800,
            border: 'none',
            cursor: 'pointer',
            background: tab === 'diagram' ? '#c53d32' : (isDark ? '#0f172a' : '#ffffff'),
            color: tab === 'diagram' ? '#ffffff' : (isDark ? '#cbd5e1' : '#78716c'),
            borderBottom: tab === 'diagram' ? '2px solid #a82e24' : (isDark ? '1px solid #334155' : '1px solid #d6d3d1'),
            transition: 'all 0.15s ease'
          }}
        >
          Thứ tự từng nét vẽ ({totalStrokes} nét)
        </button>

        <button
          onClick={() => setTab('canvas')}
          style={{
            padding: '6px 14px',
            borderRadius: 7,
            fontSize: 12,
            fontWeight: 800,
            border: 'none',
            cursor: 'pointer',
            background: tab === 'canvas' ? (isDark ? '#059669' : '#1c2536') : (isDark ? '#0f172a' : '#ffffff'),
            color: tab === 'canvas' ? '#ffffff' : (isDark ? '#cbd5e1' : '#78716c'),
            borderBottom: tab === 'canvas' ? (isDark ? '2px solid #047857' : '2px solid #0f172a') : (isDark ? '1px solid #334155' : '1px solid #d6d3d1'),
            transition: 'all 0.15s ease'
          }}
        >
          Luyện viết tay
        </button>
      </div>

      {/* Khung vẽ nét responsive - HOÀN TOÀN KHÔNG CÓ ĐƯỜNG KẺ GIỮA - NÉT MẢNH KHẢNH */}
      <div style={{
        position: 'relative',
        width: '100%',
        maxWidth: 260,
        height: 260,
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
        {tab === 'diagram' ? (
          loadingSvg ? (
            <div style={{ fontSize: 13, color: '#94a3b8', display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>Đang tải nét vẽ...</span>
            </div>
          ) : strokes.length > 0 ? (
            <svg
              key={`kanji-svg-${kanji}-${loopCount}`}
              viewBox="0 0 109 109"
              width="100%"
              height="100%"
              style={{ overflow: 'visible', maxWidth: 240, maxHeight: 240 }}
            >
              {/* 1. Lớp nét mờ dẫn đường phía dưới (Faint ghost guide) - Nét mảnh khảnh 1.6px */}
              {strokes.map((st) => (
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

              {/* 2. Lớp nét foreground: Nét đã vẽ (đen mực / trắng sáng trong dark mode), Nét đang vẽ (đỏ chạy từ đầu đến kết) */}
              {strokes.map((st, i) => {
                const isCompleted = i < currentStrokeIndex || currentStrokeIndex === strokes.length;
                const isDrawingNow = i === currentStrokeIndex;

                if (isCompleted) {
                  // Nét đã hoàn thành: Nét thanh mảnh 2.4px đồng bộ sáng/tối
                  return (
                    <path
                      key={`done-${st.id}`}
                      d={st.d}
                      pathLength="100"
                      fill="none"
                      stroke={isDark ? '#f8fafc' : '#1e293b'}
                      strokeWidth={2.4}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{
                        strokeDasharray: 100,
                        strokeDashoffset: 0
                      }}
                    />
                  );
                }

                if (isDrawingNow) {
                  // NÉT ĐANG VẼ: Đường ĐỎ thanh mảnh 2.8px vẽ từ điểm đầu đến điểm kết
                  return (
                    <path
                      key={`active-${st.id}-${loopCount}`}
                      d={st.d}
                      pathLength="100"
                      fill="none"
                      stroke={isDark ? '#f87171' : '#ef4444'}
                      strokeWidth={2.8}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      style={{
                        strokeDasharray: 100,
                        strokeDashoffset: 100,
                        animation: `drawKvgStroke ${drawDuration}ms cubic-bezier(0.25, 0.1, 0.25, 1) forwards`
                      }}
                    />
                  );
                }

                return null;
              })}

              {/* 3. Vị trí số thứ tự nét vẽ */}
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
                      opacity: isCurrent ? 1 : (isDrawn ? 0.85 : 0.45),
                      transition: 'all 0.15s ease'
                    }}
                  >
                    {numItem.text}
                  </text>
                );
              })}
            </svg>
          ) : (
            <div style={{
              fontSize: 120,
              fontFamily: "'Hiragino Mincho ProN', 'Yu Mincho', serif",
              color: isDark ? '#f8fafc' : '#1c2536',
              fontWeight: 600
            }}>
              {kanji}
            </div>
          )
        ) : (
          /* Bảng luyện viết tay không ô kẻ giữa responsive */
          <div style={{ position: 'relative', width: '100%', height: '100%', maxWidth: 260, maxHeight: 260 }}>
            {showGhost && (
              <div style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 140,
                fontFamily: "'Hiragino Mincho ProN', 'Yu Mincho', serif",
                color: isDark ? 'rgba(248, 250, 252, 0.14)' : 'rgba(0, 0, 0, 0.08)',
                pointerEvents: 'none',
                userSelect: 'none'
              }}>
                {kanji}
              </div>
            )}
            <canvas
              ref={canvasRef}
              width={260}
              height={260}
              onMouseDown={startDrawing}
              onMouseMove={drawStroke}
              onMouseUp={stopDrawing}
              onMouseLeave={stopDrawing}
              onTouchStart={startDrawing}
              onTouchMove={drawStroke}
              onTouchEnd={stopDrawing}
              style={{ width: '100%', height: '100%', cursor: 'crosshair', touchAction: 'none' }}
            />
          </div>
        )}
      </div>

      {/* Điều khiển bảng vẽ tay */}
      {tab === 'diagram' && strokes.length > 0 && (
        <div style={{ marginTop: 8, fontSize: 10, color: isDark ? '#64748b' : '#94a3b8' }}>
          Dữ liệu nét vẽ: KanjiVG (CC BY-SA 3.0)
        </div>
      )}
      {tab === 'canvas' && (
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, marginTop: 12 }}>
          {strokes.length > 0 && (
            <div style={{ fontSize: 11.5, fontWeight: 700, color: completedKanji ? '#059669' : (isDark ? '#cbd5e1' : '#334155'), textAlign: 'center' }}>
              {gradeMode
                ? (completedKanji
                    ? `Hoàn thành ${strokes.length}/${strokes.length} nét!`
                    : `Chấm nét DTW offline · Cần vẽ nét ${Math.min(gradedStrokeIdx + 1, strokes.length)} / ${strokes.length}`)
                : 'Chế độ vẽ tay tự do'}
            </div>
          )}

          {gradeMode && lastGrade && (
            <div style={{
              width: '100%',
              maxWidth: 260,
              padding: '6px 10px',
              borderRadius: 8,
              fontSize: 11.5,
              fontWeight: 700,
              textAlign: 'center',
              background: lastGrade.passed
                ? (isDark ? 'rgba(16, 185, 129, 0.16)' : '#ecfdf5')
                : (isDark ? 'rgba(239, 68, 68, 0.16)' : '#fef2f2'),
              color: lastGrade.passed
                ? (isDark ? '#6ee7b7' : '#047857')
                : (isDark ? '#fca5a5' : '#b91c1c'),
              border: lastGrade.passed
                ? '1px solid rgba(16, 185, 129, 0.35)'
                : '1px solid rgba(239, 68, 68, 0.35)'
            }}>
              {lastGrade.hintVi}
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
            {strokes.length > 0 && (
              <button
                onClick={() => {
                  setGradeMode(prev => !prev);
                  clearCanvas();
                }}
                style={{
                  padding: '4px 10px',
                  fontSize: 11.5,
                  fontWeight: 700,
                  borderRadius: 6,
                  background: gradeMode
                    ? (isDark ? 'rgba(16, 185, 129, 0.2)' : '#ecfdf5')
                    : (isDark ? '#0f172a' : '#ffffff'),
                  color: gradeMode
                    ? (isDark ? '#6ee7b7' : '#047857')
                    : (isDark ? '#94a3b8' : '#78716c'),
                  border: gradeMode ? '1px solid #10b981' : (isDark ? '1px solid #334155' : '1px solid #cbd5e1'),
                  cursor: 'pointer'
                }}
              >
                {gradeMode ? 'Chấm nét: Bật' : 'Chấm nét: Tắt'}
              </button>
            )}

            <button
              onClick={() => setShowGhost(!showGhost)}
              style={{
                padding: '4px 10px',
                fontSize: 11.5,
                fontWeight: 600,
                borderRadius: 6,
                background: showGhost
                  ? (isDark ? 'rgba(14, 165, 233, 0.2)' : '#e0f2fe')
                  : (isDark ? '#0f172a' : '#ffffff'),
                color: showGhost
                  ? (isDark ? '#38bdf8' : '#0284c7')
                  : (isDark ? '#94a3b8' : '#78716c'),
                border: isDark ? '1px solid #334155' : '1px solid #bae6fd',
                cursor: 'pointer'
              }}
            >
              {showGhost ? 'Ẩn chữ mờ' : 'Hiện chữ mờ'}
            </button>

            <button
              onClick={clearCanvas}
              style={{
                padding: '4px 10px',
                fontSize: 11.5,
                fontWeight: 600,
                borderRadius: 6,
                background: isDark ? 'rgba(220, 38, 38, 0.2)' : '#fdf2f0',
                color: isDark ? '#fca5a5' : '#c53d32',
                border: isDark ? '1px solid rgba(220, 38, 38, 0.45)' : '1px solid #fecaca',
                cursor: 'pointer'
              }}
            >
              Xóa viết lại
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
