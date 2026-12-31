import React from 'react';
import {
  ArrowLeft,
  Layers,
  Maximize2,
  MessageCircle,
  Minimize2,
  Puzzle,
  Shield,
  Trophy
} from 'lucide-react';
import { QuestMode } from './questTypes';

interface QuestRunnerHeaderProps {
  questIndex: number;
  questMode: QuestMode;
  questTitle?: string;
  backLabel?: string;
  isFullscreen: boolean;
  onBack: () => void;
  onToggleFullscreen: () => void;
}

export const QuestRunnerHeader: React.FC<QuestRunnerHeaderProps> = ({
  questIndex,
  questMode,
  questTitle,
  backLabel = 'Trở về chi tiết mốc',
  isFullscreen,
  onBack,
  onToggleFullscreen
}) => (
  <div
    className="roadmap-runner-header"
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 20,
      flexWrap: 'wrap',
      gap: 10
    }}
  >
    <button
      onClick={onBack}
      className="roadmap-btn-back"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        padding: '8px 16px',
        borderRadius: 8,
        backgroundColor: '#ffffff',
        border: '1px solid #e2e8f0',
        color: '#334155',
        fontSize: 13.5,
        fontWeight: 700,
        cursor: 'pointer',
        boxShadow: 'var(--shadow-sm)'
      }}
    >
      <ArrowLeft size={16} />
      <span>{backLabel}</span>
    </button>

    <div className="roadmap-runner-actions" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <span className="roadmap-runner-title" style={{ fontSize: 13, fontWeight: 800, color: '#0f172a' }}>
        Nhiệm vụ {questIndex}/4:
      </span>
      <span
        className="roadmap-quest-badge"
        style={{
          padding: '4px 10px',
          borderRadius: 6,
          fontSize: 12,
          fontWeight: 800,
          backgroundColor: '#ecfdf5',
          color: '#047857',
          border: '1px solid #a7f3d0',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5
        }}
      >
        {questMode === 'SRS' && (
          <>
            <Layers size={14} />
            <span>{questTitle || 'Thẻ Ghi Nhớ (SRS Flashcards)'}</span>
          </>
        )}
        {questMode === 'GATEKEEPER' && (
          <>
            <Shield size={14} />
            <span>{questTitle || 'Cổng Phản Xạ 100% (Gatekeeper)'}</span>
          </>
        )}
        {questMode === 'SCRAMBLE' && (
          <>
            <Puzzle size={14} />
            <span>{questTitle || 'Ngữ Pháp Ghép Câu Kéo Thả'}</span>
          </>
        )}
        {questMode === 'ROLEPLAY' && (
          <>
            <MessageCircle size={14} />
            <span>
              {(questTitle || 'Hội Thoại Tình Huống 1-1').replace(/Đối Thoại AI Sensei/gi, 'Hội Thoại Tình Huống 1-1')}
            </span>
          </>
        )}
      </span>

      <button
        onClick={onToggleFullscreen}
        className="roadmap-btn-fullscreen"
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          padding: '6px 12px',
          borderRadius: 8,
          backgroundColor: '#ffffff',
          border: '1px solid #cbd5e1',
          color: '#475569',
          fontSize: 12.5,
          fontWeight: 700,
          cursor: 'pointer'
        }}
        title="Toàn màn hình (F / Esc)"
      >
        {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
        <span>{isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}</span>
      </button>
    </div>
  </div>
);

interface QuestSuccessBannerProps {
  questIndex: number;
  onBack: () => void;
}

export const QuestSuccessBanner: React.FC<QuestSuccessBannerProps> = ({ questIndex, onBack }) => (
  <div
    className="roadmap-success-box"
    style={{
      backgroundColor: '#ffffff',
      borderRadius: 16,
      padding: 40,
      textAlign: 'center',
      border: '2px solid #10b981',
      boxShadow: '0 10px 25px -5px rgba(16, 185, 129, 0.15)'
    }}
  >
    <Trophy size={48} style={{ color: '#eab308', margin: '0 auto 16px', display: 'block' }} />
    <h2 className="roadmap-success-title" style={{ fontSize: 22, fontWeight: 900, color: '#065f46', marginBottom: 8 }}>
      HOÀN THÀNH NHIỆM VỤ {questIndex}!
    </h2>
    <p
      className="roadmap-success-desc"
      style={{ color: '#475569', fontSize: 14, maxWidth: 460, margin: '0 auto 24px auto', lineHeight: 1.5 }}
    >
      Tiến trình, XP và Streak đã được cập nhật.
    </p>

    <button
      onClick={onBack}
      style={{
        padding: '12px 28px',
        backgroundColor: '#10b981',
        color: '#ffffff',
        border: 'none',
        borderRadius: 10,
        fontSize: 14.5,
        fontWeight: 800,
        cursor: 'pointer',
        boxShadow: '0 4px 12px rgba(16, 185, 129, 0.3)'
      }}
    >
      Tiếp tục lộ trình học tập ➔
    </button>
  </div>
);
