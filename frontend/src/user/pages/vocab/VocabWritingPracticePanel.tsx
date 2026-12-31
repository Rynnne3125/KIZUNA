import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, Lightbulb, Trash2, Undo2 } from 'lucide-react';
import { useTheme } from '../../hooks/useTheme';
import { gradeStroke, recordStrokeHabit, type Point2D, type StrokeGradeResult } from '../kanji/strokeGrader';
import type { CharStrokeBundle } from './vocabWritingHelpers';

interface VocabWritingPracticePanelProps {
  char: string;
  bundle: CharStrokeBundle | null;
  showGrid: boolean;
  onCharCompleted: () => void;
}

export const VocabWritingPracticePanel: React.FC<VocabWritingPracticePanelProps> = ({
  char,
  bundle,
  showGrid,
  onCharCompleted
}) => {
  const { isDark } = useTheme();
  const [showGhost, setShowGhost] = useState(true);
  const [gradeMode, setGradeMode] = useState(true);
  const [gradedStrokeIdx, setGradedStrokeIdx] = useState(0);
  const [lastGrade, setLastGrade] = useState<StrokeGradeResult | null>(null);
  const [hintStrokeVisible, setHintStrokeVisible] = useState(false);
  const [completedChar, setCompletedChar] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef(false);
  const strokesHistoryRef = useRef<Array<{ points: Point2D[]; color?: string }>>([]);
  const currentPathRef = useRef<Point2D[]>([]);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const strokes = bundle?.strokes || [];

  const clearTimers = useCallback(() => {
    if (flashTimerRef.current) {
      clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
    }
    if (hintTimerRef.current) {
      clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
  }, []);

  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const item of strokesHistoryRef.current) {
      const path = item.points;
      if (path.length === 0) continue;
      ctx.strokeStyle = item.color || (isDark ? '#f8fafc' : '#1c2536');
      ctx.beginPath();
      ctx.moveTo(path[0].x, path[0].y);
      if (path.length === 1) {
        ctx.lineTo(path[0].x + 0.01, path[0].y);
      } else {
        for (let i = 1; i < path.length; i++) ctx.lineTo(path[i].x, path[i].y);
      }
      ctx.stroke();
    }
  }, [isDark]);

  useEffect(() => {
    clearTimers();
    setGradedStrokeIdx(0);
    setLastGrade(null);
    setCompletedChar(false);
    setHintStrokeVisible(false);
    strokesHistoryRef.current = [];
    currentPathRef.current = [];
    redrawCanvas();
    return clearTimers;
  }, [char, redrawCanvas, clearTimers]);

  const getCanvasPoint = (
    canvas: HTMLCanvasElement,
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    const rect = canvas.getBoundingClientRect();
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    return {
      x: (clientX - rect.left) * (canvas.width / rect.width),
      y: (clientY - rect.top) * (canvas.height / rect.height)
    };
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;

    if (flashTimerRef.current) {
      clearTimeout(flashTimerRef.current);
      flashTimerRef.current = null;
      redrawCanvas();
    }

    const pt = getCanvasPoint(canvas, e);
    isDrawingRef.current = true;
    currentPathRef.current = [pt];
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = isDark ? '#f8fafc' : '#1c2536';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
  };

  const drawStroke = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const pt = getCanvasPoint(canvas, e);
    currentPathRef.current.push(pt);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    if (isDrawingRef.current && currentPathRef.current.length > 0) {
      const drawn = currentPathRef.current;
      if (gradeMode && strokes.length > 0 && !completedChar) {
        const result = gradeStroke(drawn, strokes.map(s => s.d), gradedStrokeIdx, 260);
        setLastGrade(result);
        recordStrokeHabit(char, result);
        if (result.passed) {
          strokesHistoryRef.current.push({ points: drawn, color: '#059669' });
          setHintStrokeVisible(false);
          const nextIdx = gradedStrokeIdx + 1;
          setGradedStrokeIdx(nextIdx);
          if (nextIdx >= strokes.length) {
            setCompletedChar(true);
            onCharCompleted();
          }
          redrawCanvas();
        } else {
          redrawCanvas();
          const ctx = canvasRef.current?.getContext('2d');
          if (ctx) {
            ctx.strokeStyle = '#ef4444';
            ctx.lineWidth = 5;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(drawn[0].x, drawn[0].y);
            if (drawn.length === 1) {
              ctx.lineTo(drawn[0].x + 0.01, drawn[0].y);
            } else {
              for (let i = 1; i < drawn.length; i++) ctx.lineTo(drawn[i].x, drawn[i].y);
            }
            ctx.stroke();
            flashTimerRef.current = setTimeout(() => {
              flashTimerRef.current = null;
              redrawCanvas();
            }, 360);
          }
        }
      } else {
        strokesHistoryRef.current.push({ points: drawn });
        if (drawn.length === 1) redrawCanvas();
      }
    }
    currentPathRef.current = [];
    isDrawingRef.current = false;
  };

  const handleClear = () => {
    clearTimers();
    strokesHistoryRef.current = [];
    currentPathRef.current = [];
    setGradedStrokeIdx(0);
    setLastGrade(null);
    setCompletedChar(false);
    setHintStrokeVisible(false);
    redrawCanvas();
  };

  const handleUndo = () => {
    if (strokesHistoryRef.current.length === 0) return;
    strokesHistoryRef.current.pop();
    if (gradeMode && gradedStrokeIdx > 0) {
      setGradedStrokeIdx(prev => Math.max(0, prev - 1));
      setCompletedChar(false);
      setLastGrade(null);
    }
    redrawCanvas();
  };

  const handleShowHintStroke = () => {
    if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    setHintStrokeVisible(true);
    hintTimerRef.current = setTimeout(() => {
      hintTimerRef.current = null;
      setHintStrokeVisible(false);
    }, 1800);
  };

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
      <div style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, fontWeight: 800, color: isDark ? '#e2e8f0' : '#44403c', gap: 6, flexWrap: 'wrap' }}>
        <span>Tự tập viết tay</span>
        {strokes.length > 0 && (
          <span style={{ fontSize: 11, fontWeight: 800, color: completedChar ? (isDark ? '#6ee7b7' : '#047857') : (isDark ? '#cbd5e1' : '#334155') }}>
            {gradeMode
              ? completedChar
                ? `Hoàn thành ${strokes.length}/${strokes.length}!`
                : `Cần vẽ nét ${Math.min(gradedStrokeIdx + 1, strokes.length)}/${strokes.length}`
              : 'Viết tự do'}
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
        border: completedChar ? '2px solid #10b981' : (isDark ? '1.5px solid #334155' : '1.5px solid #e2e8f0'),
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
        {showGhost && (
          <div style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 152,
            fontFamily: "'Hiragino Mincho ProN', 'Yu Mincho', 'Noto Serif JP', serif",
            color: isDark ? '#94a3b8' : '#334155',
            opacity: isDark ? 0.16 : 0.09,
            background: 'transparent',
            pointerEvents: 'none',
            userSelect: 'none'
          }}>
            {char}
          </div>
        )}
        {hintStrokeVisible && strokes[gradedStrokeIdx] && (
          <svg
            viewBox="0 0 109 109"
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
          >
            <path
              d={strokes[gradedStrokeIdx].d}
              fill="none"
              stroke="#0284c7"
              strokeWidth={4}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.75}
            />
          </svg>
        )}
        <canvas
          ref={canvasRef}
          width={260}
          height={260}
          aria-label={`Bảng luyện viết ký tự ${char}`}
          onMouseDown={startDrawing}
          onMouseMove={drawStroke}
          onMouseUp={stopDrawing}
          onMouseLeave={stopDrawing}
          onTouchStart={startDrawing}
          onTouchMove={drawStroke}
          onTouchEnd={stopDrawing}
          style={{ position: 'relative', zIndex: 1, width: '100%', height: '100%', cursor: 'crosshair', touchAction: 'none' }}
        />
      </div>

      {gradeMode && lastGrade && (
        <div style={{
          width: '100%',
          padding: '7px 10px',
          borderRadius: 8,
          fontSize: 11.5,
          fontWeight: 700,
          textAlign: 'center',
          background: lastGrade.passed ? (isDark ? 'rgba(5, 150, 105, 0.2)' : '#ecfdf5') : (isDark ? 'rgba(185, 28, 28, 0.2)' : '#fef2f2'),
          color: lastGrade.passed ? (isDark ? '#6ee7b7' : '#047857') : (isDark ? '#fca5a5' : '#b91c1c'),
          border: lastGrade.passed ? '1px solid #10b981' : '1px solid #ef4444'
        }}>
          {lastGrade.hintVi}
        </div>
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
        {strokes.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setGradeMode(g => !g);
              handleClear();
            }}
            style={{
              padding: '4px 10px',
              borderRadius: 7,
              fontSize: 11.5,
              fontWeight: 700,
              border: gradeMode ? '1px solid #10b981' : (isDark ? '1px solid #475569' : '1px solid #cbd5e1'),
              background: gradeMode ? (isDark ? 'rgba(5, 150, 105, 0.2)' : '#ecfdf5') : (isDark ? '#0f172a' : '#ffffff'),
              color: gradeMode ? (isDark ? '#6ee7b7' : '#047857') : (isDark ? '#cbd5e1' : '#78716c'),
              cursor: 'pointer'
            }}
          >
            {gradeMode ? 'Chấm nét: Bật' : 'Chấm nét: Tắt'}
          </button>
        )}
        {strokes.length > 0 && gradeMode && !completedChar && (
          <button
            type="button"
            onClick={handleShowHintStroke}
            style={{
              padding: '4px 10px',
              borderRadius: 7,
              fontSize: 11.5,
              fontWeight: 700,
              border: '1px solid #7dd3fc',
              background: isDark ? 'rgba(2, 132, 199, 0.22)' : '#e0f2fe',
              color: isDark ? '#7dd3fc' : '#0369a1',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4
            }}
          >
            <Lightbulb size={12} />
            <span>Gợi ý nét tiếp</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => setShowGhost(g => !g)}
          style={{
            padding: '4px 10px',
            borderRadius: 7,
            fontSize: 11.5,
            fontWeight: 700,
            border: isDark ? '1px solid #475569' : '1px solid #d6d3d1',
            background: isDark ? '#0f172a' : '#ffffff',
            color: isDark ? '#cbd5e1' : '#57534e',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4
          }}
        >
          <Eye size={12} />
          <span>{showGhost ? 'Ẩn mẫu mờ' : 'Hiện mẫu mờ'}</span>
        </button>
        <button
          type="button"
          onClick={handleUndo}
          style={{
            padding: '4px 9px',
            borderRadius: 7,
            fontSize: 11.5,
            fontWeight: 700,
            border: isDark ? '1px solid #475569' : '1px solid #d6d3d1',
            background: isDark ? '#0f172a' : '#ffffff',
            color: isDark ? '#cbd5e1' : '#57534e',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 3
          }}
        >
          <Undo2 size={12} />
          <span>Hoàn tác</span>
        </button>
        <button
          type="button"
          onClick={handleClear}
          style={{
            padding: '4px 10px',
            borderRadius: 7,
            fontSize: 11.5,
            fontWeight: 700,
            border: isDark ? '1px solid #7f1d1d' : '1px solid #fecaca',
            background: isDark ? 'rgba(185, 28, 28, 0.2)' : '#fdf2f0',
            color: isDark ? '#fca5a5' : '#c53d32',
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 3
          }}
        >
          <Trash2 size={12} />
          <span>Xóa</span>
        </button>
      </div>
    </div>
  );
};
