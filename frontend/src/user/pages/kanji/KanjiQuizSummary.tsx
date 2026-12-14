import React from 'react';
import { RotateCcw } from 'lucide-react';

interface KanjiQuizSummaryProps {
  correctCount: number;
  totalQuestions: number;
  wrongOrSkippedCount: number;
  onRestartWrongOrSkipped: () => void;
  onRestartAll: () => void;
}

export const KanjiQuizSummary: React.FC<KanjiQuizSummaryProps> = ({
  correctCount,
  totalQuestions,
  wrongOrSkippedCount,
  onRestartWrongOrSkipped,
  onRestartAll
}) => {
  return (
    <div style={{
      maxWidth: 480,
      margin: '0 auto',
      background: '#ffffff',
      borderRadius: 14,
      border: '1px solid #ebe7df',
      padding: 32,
      textAlign: 'center',
      boxShadow: '0 4px 12px rgba(0,0,0,0.04)'
    }}>
      <div style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 44,
        height: 44,
        borderRadius: 22,
        background: '#eff6ff',
        color: '#2563eb',
        fontSize: 22,
        marginBottom: 10
      }}>
        達
      </div>
      <h3 style={{ fontSize: 20, fontWeight: 800, color: '#1c2536', marginBottom: 6 }}>
        Hoàn thành bài luyện ghi nhớ
      </h3>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, margin: '20px 0' }}>
        <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, padding: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#166534' }}>正解 · ĐÚNG</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: '#15803d', marginTop: 4 }}>
            {correctCount} / {totalQuestions}
          </div>
        </div>

        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#991b1b' }}>不正解 · SAI / BỎ QUA</div>
          <div style={{ fontSize: 26, fontWeight: 900, color: '#dc2626', marginTop: 4 }}>
            {wrongOrSkippedCount}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {wrongOrSkippedCount > 0 && (
          <button
            onClick={onRestartWrongOrSkipped}
            style={{
              padding: '11px 0',
              background: '#2563eb',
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
            <span>Ôn lại các câu chưa đúng ({wrongOrSkippedCount} câu)</span>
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
          <span>Luyện tập lại từ đầu ({totalQuestions} câu)</span>
        </button>
      </div>
    </div>
  );
};
