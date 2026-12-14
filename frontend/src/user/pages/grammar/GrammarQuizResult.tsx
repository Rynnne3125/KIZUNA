import React from 'react';
import { RotateCcw } from 'lucide-react';
import { GrammarQuizQuestion } from './grammarTypes';

interface GrammarQuizFeedbackProps {
  currentQuestion: GrammarQuizQuestion;
  quizIsCorrect: boolean;
  quizIsSkipped: boolean;
  onNextQuestion: () => void;
}

export const GrammarQuizFeedback: React.FC<GrammarQuizFeedbackProps> = ({
  currentQuestion,
  quizIsCorrect,
  quizIsSkipped,
  onNextQuestion
}) => (
  <div style={{
    width: '100%',
    padding: '16px 20px',
    borderRadius: 12,
    background: quizIsCorrect ? '#f1f8f3' : quizIsSkipped ? '#fffbeb' : '#fdf2f0',
    border: `1.5px solid ${quizIsCorrect ? '#c6e2ce' : quizIsSkipped ? '#fde68a' : '#f3d5d2'}`,
    textAlign: 'center',
    boxShadow: '0 4px 14px rgba(0,0,0,0.03)',
    animation: 'resultSlideUp 0.28s cubic-bezier(0.16, 1, 0.3, 1) both'
  }}>
    {/* Badge trạng thái */}
    <div style={{
      display: 'inline-block',
      padding: '3px 12px',
      borderRadius: 12,
      fontWeight: 800,
      fontSize: 12,
      background: quizIsCorrect ? 'rgba(45, 109, 75, 0.12)' : quizIsSkipped ? 'rgba(217, 119, 6, 0.12)' : 'rgba(197, 61, 50, 0.12)',
      color: quizIsCorrect ? '#2d6d4b' : quizIsSkipped ? '#b45309' : '#c53d32',
      marginBottom: 6
    }}>
      {quizIsCorrect ? 'Chính xác' : quizIsSkipped ? 'Đã bỏ qua' : 'Chưa chính xác'}
    </div>

    <div style={{ fontSize: 18, fontWeight: 900, color: '#1c2536', fontFamily: "'Hiragino Mincho ProN', 'Yu Mincho', serif" }}>
      {currentQuestion.item.pattern} · <span style={{ color: '#9c2a2a' }}>{currentQuestion.item.titleVi}</span>
    </div>

    {currentQuestion.item.structure && (
      <div style={{
        fontSize: 13,
        fontWeight: 700,
        color: '#1e3a8a',
        background: 'rgba(239, 246, 255, 0.7)',
        padding: '4px 10px',
        borderRadius: 6,
        display: 'inline-block',
        margin: '6px 0',
        fontFamily: 'monospace'
      }}>
        {currentQuestion.item.structure}
      </div>
    )}

    <div style={{ fontSize: 13, color: '#334155', lineHeight: 1.5, textAlign: 'left', marginTop: 4 }}>
      {currentQuestion.item.explanation}
    </div>

    {/* Nút Tiếp theo và thanh đếm ngược 5 giây */}
    <div style={{ marginTop: 12 }}>
      <button
        type="button"
        onClick={onNextQuestion}
        style={{
          padding: '8px 26px',
          background: '#1c2536',
          color: '#ffffff',
          fontWeight: 700,
          fontSize: 13,
          borderRadius: 8,
          border: 'none',
          cursor: 'pointer'
        }}
      >
        Tiếp theo (Enter)
      </button>

      <div style={{
        height: 3,
        background: 'rgba(0,0,0,0.06)',
        borderRadius: 2,
        marginTop: 10,
        overflow: 'hidden'
      }}>
        <div style={{
          height: '100%',
          background: quizIsCorrect ? '#2d6d4b' : '#c53d32',
          animation: 'autoCountdown5s 5s linear forwards'
        }} />
      </div>
    </div>
  </div>
);

interface GrammarQuizSummaryProps {
  quizCorrectCount: number;
  wrongOrSkippedCount: number;
  unitGrammarCount: number;
  onRestartWrongOrSkipped: () => void;
  onRestartAll: () => void;
}

export const GrammarQuizSummary: React.FC<GrammarQuizSummaryProps> = ({
  quizCorrectCount,
  wrongOrSkippedCount,
  unitGrammarCount,
  onRestartWrongOrSkipped,
  onRestartAll
}) => (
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
      background: '#f1f8f3',
      color: '#2d6d4b',
      fontSize: 22,
      marginBottom: 10
    }}>
      完
    </div>
    <h3 style={{ fontSize: 20, fontWeight: 800, color: '#1c2536', marginBottom: 6 }}>
      Hoàn thành bài luyện ghi nhớ ngữ pháp
    </h3>

    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, margin: '20px 0' }}>
      <div style={{ background: '#f1f8f3', border: '1px solid #c6e2ce', borderRadius: 8, padding: 14 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: '#2d6d4b' }}>正解 · ĐÚNG</div>
        <div style={{ fontSize: 26, fontWeight: 900, color: '#2d6d4b', marginTop: 4 }}>
          {quizCorrectCount}
        </div>
      </div>

      <div style={{ background: '#fdf2f0', border: '1px solid #f3d5d2', borderRadius: 8, padding: 14 }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: '#c53d32' }}>要復習 · SAI & BỎ QUA</div>
        <div style={{ fontSize: 26, fontWeight: 900, color: '#c53d32', marginTop: 4 }}>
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
          <RotateCcw size={16} /> Làm lại các câu sai & bỏ qua ({wrongOrSkippedCount} câu)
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
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8
        }}
      >
        <RotateCcw size={16} /> Làm lại tất cả ({unitGrammarCount} câu)
      </button>
    </div>
  </div>
);
