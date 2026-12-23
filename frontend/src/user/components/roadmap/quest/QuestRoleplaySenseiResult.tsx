import React from 'react';
import { CheckCircle2, ShieldAlert, Sparkles, Volume2 } from 'lucide-react';
import { AiSenseiEvaluationResult } from '../../../services/aiSenseiService';

interface QuestRoleplaySenseiResultProps {
  senseiResult: AiSenseiEvaluationResult;
  dialoguePassed: boolean;
  appealSubmittedId: string | null;
  showAppealForm: boolean;
  appealReason: string;
  submittingAppeal: boolean;
  onSpeakJapanese: (text: string) => void;
  onShowAppealForm: (show: boolean) => void;
  onChangeAppealReason: (reason: string) => void;
  onSubmitAppeal: () => void;
}

export const QuestRoleplaySenseiResult: React.FC<QuestRoleplaySenseiResultProps> = ({
  senseiResult,
  dialoguePassed,
  appealSubmittedId,
  showAppealForm,
  appealReason,
  submittingAppeal,
  onSpeakJapanese,
  onShowAppealForm,
  onChangeAppealReason,
  onSubmitAppeal
}) => (
  <div
    className={dialoguePassed ? 'roadmap-sensei-result-pass' : 'roadmap-sensei-result-warn'}
    style={{
      padding: '14px 18px',
      borderRadius: 12,
      backgroundColor: dialoguePassed ? '#ecfdf5' : '#fffbeb',
      border: dialoguePassed ? '1.5px solid #86efac' : '1.5px solid #fde68a',
      color: dialoguePassed ? '#14532d' : '#92400e',
      fontSize: 13.5,
      marginBottom: 16
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 900, flexWrap: 'wrap' }}>
        <Sparkles size={15} style={{ color: dialoguePassed ? '#059669' : '#d97706' }} />
        <span>AI Sensei chấm: {senseiResult.evaluatedScore}/10 điểm</span>
        <span
          style={{
            fontSize: 11,
            padding: '2px 8px',
            borderRadius: 999,
            backgroundColor: dialoguePassed ? '#d1fae5' : '#fef3c7',
            color: dialoguePassed ? '#065f46' : '#92400e',
            fontWeight: 800
          }}
        >
          {dialoguePassed ? 'Đạt chuẩn' : 'Cần cải thiện'}
        </span>
        <span
          style={{
            fontSize: 10.5,
            padding: '2px 8px',
            borderRadius: 999,
            backgroundColor: senseiResult.source === 'GEMINI_LIVE' ? '#dbeafe' : '#e2e8f0',
            color: senseiResult.source === 'GEMINI_LIVE' ? '#1e40af' : '#334155',
            fontWeight: 800
          }}
        >
          {senseiResult.source === 'GEMINI_LIVE' ? 'Gemini Live API'
            : senseiResult.source === 'OLLAMA_QWEN' ? 'Qwen · Ollama'
              : senseiResult.source === 'LOCAL_CLIENT' ? 'Chấm dự phòng trên trình duyệt'
                : 'Kiểm tra Whitelist (Fallback)'}
        </span>
      </div>
      <span style={{ fontSize: 11, opacity: 0.75, fontFamily: 'monospace' }}>
        {senseiResult.model} • {senseiResult.latencyMs}ms
      </span>
    </div>

    <div style={{ fontWeight: 700, lineHeight: 1.5, marginBottom: 8 }}>{senseiResult.pedagogicalFeedback}</div>

    {senseiResult.particleErrors.length > 0 && (
      <div
        className="roadmap-sensei-particles"
        style={{
          padding: '8px 12px',
          borderRadius: 8,
          backgroundColor: 'rgba(254, 226, 226, 0.75)',
          border: '1px solid #fca5a5',
          color: '#991b1b',
          fontSize: 12.5,
          marginBottom: 8
        }}
      >
        <strong>Phát hiện lỗi trợ từ / cấu trúc:</strong>
        <ul style={{ margin: '4px 0 0 18px', padding: 0 }}>
          {senseiResult.particleErrors.map((err, idx) => (
            <li key={idx}>{err}</li>
          ))}
        </ul>
      </div>
    )}

    {senseiResult.naturalExpressionSuggestion && (
      <div
        className="roadmap-sensei-suggestion"
        style={{
          padding: '8px 12px',
          borderRadius: 8,
          backgroundColor: 'rgba(255, 255, 255, 0.85)',
          border: '1px solid rgba(15, 23, 42, 0.1)',
          color: '#0f172a',
          fontSize: 13,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          marginBottom: 10
        }}
      >
        <div>
          <span style={{ fontSize: 11, fontWeight: 800, color: '#0284c7', display: 'block' }}>
            Gợi ý diễn đạt tự nhiên bản xứ:
          </span>
          <strong>{senseiResult.naturalExpressionSuggestion}</strong>
        </div>
        <button
          type="button"
          onClick={() => onSpeakJapanese(senseiResult.naturalExpressionSuggestion)}
          style={{
            background: '#e0f2fe',
            border: 'none',
            borderRadius: 8,
            padding: '6px 10px',
            color: '#0369a1',
            fontSize: 12,
            fontWeight: 700,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            flexShrink: 0
          }}
        >
          <Volume2 size={13} /> Nghe
        </button>
      </div>
    )}

    {appealSubmittedId ? (
      <div
        className="roadmap-sensei-appeal-submitted"
        style={{
          padding: '8px 12px',
          borderRadius: 8,
          backgroundColor: '#eff6ff',
          border: '1px solid #bfdbfe',
          color: '#1d4ed8',
          fontSize: 12.5,
          fontWeight: 700,
          display: 'flex',
          alignItems: 'center',
          gap: 6
        }}
      >
        <CheckCircle2 size={14} />
        <span>
          Đã gửi khiếu nại phúc khảo (#{appealSubmittedId}) lên Admin. Nếu được phê duyệt, bạn sẽ được hoàn +25 AP!
        </span>
      </div>
    ) : !showAppealForm ? (
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button
          type="button"
          onClick={() => onShowAppealForm(true)}
          style={{
            background: 'none',
            border: '1px solid rgba(217, 119, 6, 0.45)',
            borderRadius: 8,
            padding: '5px 10px',
            color: '#d97706',
            fontSize: 12,
            fontWeight: 700,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 5
          }}
        >
          <ShieldAlert size={13} />
          <span>Khiếu nại AI chấm sai (Gửi Admin phúc khảo)</span>
        </button>
      </div>
    ) : (
      <div
        className="roadmap-sensei-appeal-form"
        style={{
          marginTop: 8,
          padding: 12,
          borderRadius: 10,
          backgroundColor: '#ffffff',
          border: '1px solid #fcd34d',
          color: '#0f172a'
        }}
      >
        <div style={{ fontSize: 12, fontWeight: 800, color: '#d97706', marginBottom: 6 }}>
          Gửi phiếu phúc khảo điểm AI cho Giáo viên / Admin:
        </div>
        <textarea
          value={appealReason}
          onChange={e => onChangeAppealReason(e.target.value)}
          rows={2}
          placeholder="Giải thích lý do bạn cho rằng câu của mình đúng ngữ cảnh hoặc tự nhiên..."
          style={{
            width: '100%',
            padding: '8px 10px',
            borderRadius: 8,
            border: '1px solid #cbd5e1',
            fontSize: 13,
            boxSizing: 'border-box',
            marginBottom: 8
          }}
        />
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button
            type="button"
            onClick={() => onShowAppealForm(false)}
            style={{
              padding: '6px 12px',
              borderRadius: 8,
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              color: '#475569',
              fontSize: 12,
              fontWeight: 700,
              cursor: 'pointer'
            }}
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={!appealReason.trim() || submittingAppeal}
            onClick={onSubmitAppeal}
            style={{
              padding: '6px 14px',
              borderRadius: 8,
              border: 'none',
              backgroundColor: appealReason.trim() ? '#d97706' : '#94a3b8',
              color: '#ffffff',
              fontSize: 12,
              fontWeight: 800,
              cursor: appealReason.trim() ? 'pointer' : 'not-allowed'
            }}
          >
            {submittingAppeal ? 'Đang gửi...' : 'Gửi khiếu nại phúc khảo'}
          </button>
        </div>
      </div>
    )}
  </div>
);
