import React from 'react';
import { Minimize2, RotateCcw } from 'lucide-react';

interface KanjiFlipSummaryProps {
  masteredCount: number;
  learningCount: number;
  totalPoolCount: number;
  isFullscreen: boolean;
  onRestartUnlearned: () => void;
  onRestartAll: () => void;
  onToggleFullscreen: () => void;
}

export const KanjiFlipSummary: React.FC<KanjiFlipSummaryProps> = ({
  masteredCount,
  learningCount,
  totalPoolCount,
  isFullscreen,
  onRestartUnlearned,
  onRestartAll,
  onToggleFullscreen
}) => {
  return (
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
        Hoàn thành đợt ôn tập chữ Hán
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
            onClick={onRestartUnlearned}
            style={{
              padding: '11px 0',
              background: '#c53d32',
              color: '#ffffff',
              border: 'none',
              borderRadius: 8,
              fontWeight: 700,
              fontSize: 14,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6
            }}
          >
            <RotateCcw style={{ width: 15, height: 15 }} />
            <span>Làm lại các thẻ chưa thuộc ({learningCount} chữ)</span>
          </button>
        )}

        <button
          onClick={onRestartAll}
          style={{
            padding: '11px 0',
            background: '#1c2536',
            color: '#ffffff',
            border: 'none',
            borderRadius: 8,
            fontWeight: 700,
            fontSize: 14,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6
          }}
        >
          <RotateCcw style={{ width: 15, height: 15 }} />
          <span>Làm lại tất cả ({totalPoolCount} chữ)</span>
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
  );
};
