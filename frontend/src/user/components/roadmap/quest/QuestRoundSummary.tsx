import React from 'react';
import { RefreshCw, RotateCcw } from 'lucide-react';

interface QuestRoundSummaryProps {
  fullPass: boolean;
  questSaved: boolean;
  passTitle: string;
  reviewTitle: string;
  passSubtitle: string;
  reviewSubtitle: string;
  correctLabel: string;
  correctCount: number;
  wrongLabel: string;
  wrongCount: number;
  retryWrongLabel: string;
  retryAllLabel: string;
  retryAllIcon?: 'rotate' | 'refresh';
  onRetryWrong: () => void;
  onRetryAll: () => void;
  onBack: () => void;
}

export const QuestRoundSummary: React.FC<QuestRoundSummaryProps> = ({
  fullPass,
  questSaved,
  passTitle,
  reviewTitle,
  passSubtitle,
  reviewSubtitle,
  correctLabel,
  correctCount,
  wrongLabel,
  wrongCount,
  retryWrongLabel,
  retryAllLabel,
  retryAllIcon = 'rotate',
  onRetryWrong,
  onRetryAll,
  onBack
}) => (
  <div style={{ maxWidth: 460, margin: '8px auto', textAlign: 'center', padding: '12px 8px' }}>
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 48,
        height: 48,
        borderRadius: 24,
        background: fullPass ? 'rgba(16, 185, 129, 0.12)' : 'rgba(245, 158, 11, 0.12)',
        color: fullPass ? '#10b981' : '#d97706',
        fontSize: 22,
        fontWeight: 900,
        marginBottom: 10
      }}
    >
      {fullPass ? '完' : '復'}
    </div>
    <h3 className="roadmap-runner-title" style={{ fontSize: 20, fontWeight: 900, color: '#0f172a', marginBottom: 6 }}>
      {fullPass ? passTitle : reviewTitle}
    </h3>
    <p className="roadmap-runner-muted" style={{ fontSize: 13, color: '#64748b', marginBottom: 16 }}>
      {fullPass || questSaved ? passSubtitle : reviewSubtitle}
    </p>

    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, margin: '18px 0' }}>
      <div
        style={{
          background: 'rgba(16, 185, 129, 0.1)',
          border: '1px solid rgba(16, 185, 129, 0.3)',
          borderRadius: 12,
          padding: 14
        }}
      >
        <div style={{ fontSize: 11, fontWeight: 800, color: '#10b981' }}>{correctLabel}</div>
        <div style={{ fontSize: 28, fontWeight: 900, color: '#10b981', marginTop: 4 }}>{correctCount}</div>
      </div>

      <div
        style={{
          background: 'rgba(239, 68, 68, 0.08)',
          border: '1px solid rgba(239, 68, 68, 0.25)',
          borderRadius: 12,
          padding: 14
        }}
      >
        <div style={{ fontSize: 11, fontWeight: 800, color: '#ef4444' }}>{wrongLabel}</div>
        <div style={{ fontSize: 28, fontWeight: 900, color: '#ef4444', marginTop: 4 }}>{wrongCount}</div>
      </div>
    </div>

    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      {wrongCount > 0 && (
        <button
          onClick={onRetryWrong}
          style={{
            padding: '11px 16px',
            background: '#c53d32',
            color: '#ffffff',
            border: 'none',
            borderRadius: 10,
            fontWeight: 800,
            fontSize: 14,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8
          }}
        >
          <RotateCcw size={16} /> {retryWrongLabel}
        </button>
      )}

      <button
        onClick={onRetryAll}
        className="roadmap-btn-back"
        style={{
          padding: '11px 16px',
          background: '#f1f5f9',
          color: '#0f172a',
          border: '1px solid #cbd5e1',
          borderRadius: 10,
          fontWeight: 800,
          fontSize: 14,
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8
        }}
      >
        {retryAllIcon === 'refresh' ? <RefreshCw size={16} /> : <RotateCcw size={16} />} {retryAllLabel}
      </button>

      {(fullPass || questSaved) && (
        <button
          onClick={onBack}
          style={{
            padding: '12px 16px',
            background: '#10b981',
            color: '#ffffff',
            border: 'none',
            borderRadius: 10,
            fontWeight: 800,
            fontSize: 14,
            cursor: 'pointer',
            marginTop: 4
          }}
        >
          Tiếp tục nhiệm vụ tiếp theo ➔
        </button>
      )}
    </div>
  </div>
);
