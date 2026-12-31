import React, { useEffect, useState } from 'react';
import { CheckCircle2, GraduationCap, RefreshCw, Send, XCircle } from 'lucide-react';
import { fetchWithBackendJwt, formatBackendErrorMessage } from '../../services/backendFetch';

interface ProtegeChallenge {
  id: string;
  level: string;
  peerName: string;
  contextVi: string;
  buggySentenceJp: string;
  errorTypeOptions: Array<{ id: string; label: string }>;
}

interface ProtegeAuditResult {
  auditScore: number;
  passed: boolean;
  typeCorrect: boolean;
  sentenceFixed: boolean;
  explanationOk: boolean;
  expectedErrorTypeLabel: string;
  expectedSentenceJp: string;
  ruleSummaryVi: string;
  auditorFeedbackVi: string;
  auditorEngine: string;
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export const ProtegeEffectPanel: React.FC = () => {
  const [challenge, setChallenge] = useState<ProtegeChallenge | null>(null);
  const [selectedType, setSelectedType] = useState('');
  const [corrected, setCorrected] = useState('');
  const [explanation, setExplanation] = useState('');
  const [result, setResult] = useState<ProtegeAuditResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchChallenge = async (excludeId?: string) => {
    setLoading(true);
    setErrorMsg(null);
    setResult(null);
    setSelectedType('');
    setCorrected('');
    setExplanation('');
    try {
      const res = await fetchWithBackendJwt(`${API_BASE_URL}/api/v1/ai/protege/challenge`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(excludeId ? { excludeId } : {})
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const env = await res.json();
      setChallenge(env?.data || null);
    } catch (err) {
      setErrorMsg(
        formatBackendErrorMessage(
          err,
          'Phiên xác thực máy chủ (Backend JWT) đã hết hạn hoặc chưa được tạo. Vui lòng đăng xuất và đăng nhập lại để mở bài tập phát hiện lỗi sai.',
          'bài tập phát hiện lỗi sai'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchChallenge();
  }, []);

  const handleAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge || !corrected.trim()) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetchWithBackendJwt(`${API_BASE_URL}/api/v1/ai/protege/audit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId: challenge.id,
          selectedErrorType: selectedType,
          correctedSentenceJp: corrected.trim(),
          explanationVi: explanation.trim()
        })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const env = await res.json();
      setResult(env?.data || null);
    } catch (err) {
      setErrorMsg(
        formatBackendErrorMessage(
          err,
          'Phiên xác thực máy chủ (Backend JWT) đã hết hạn. Vui lòng đăng xuất và đăng nhập lại để gửi bài sửa.',
          'kiểm tra bài sửa'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-5">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2 font-jp-serif">
            <GraduationCap className="w-5 h-5 text-rose-600" />
            Phát hiện lỗi sai trong câu tiếng Nhật
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Đọc câu bạn cùng học viết sai, chỉ ra lỗi, viết lại câu đúng và giải thích ngắn gọn bằng tiếng Việt để nhớ bài lâu hơn.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetchChallenge(challenge?.id)}
          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Đổi câu khác
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">{errorMsg}</div>
      )}

      {challenge && (
        <>
          <div className="rounded-2xl bg-stone-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-300">
              <span>{challenge.peerName} vừa viết:</span>
              <span className="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                {challenge.level}
              </span>
            </div>
            <div className="text-2xl font-black text-slate-900 dark:text-white font-jp-serif">
              「{challenge.buggySentenceJp}」
            </div>
            <div className="text-xs text-slate-500">{challenge.contextVi}</div>
          </div>

          <form onSubmit={handleAudit} className="space-y-3.5 text-xs">
            <div className="space-y-1">
              <label className="font-bold text-slate-700 dark:text-slate-300">1. Chọn loại lỗi bạn phát hiện</label>
              <select
                value={selectedType}
                onChange={e => setSelectedType(e.target.value)}
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="">-- Chọn loại lỗi --</option>
                {challenge.errorTypeOptions.map(opt => (
                  <option key={opt.id} value={opt.id}>{opt.label}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700 dark:text-slate-300">2. Viết lại câu tiếng Nhật đúng</label>
              <input
                value={corrected}
                onChange={e => setCorrected(e.target.value)}
                placeholder="Nhập câu đã sửa..."
                className="w-full h-10 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-jp-sans"
              />
            </div>
            <div className="space-y-1">
              <label className="font-bold text-slate-700 dark:text-slate-300">3. Giải thích quy tắc cho bạn học (bằng tiếng Việt)</label>
              <textarea
                rows={2}
                value={explanation}
                onChange={e => setExplanation(e.target.value)}
                placeholder="VD: Vì đi sau động từ di chuyển nên phải dùng trợ từ へ hoặc に thay vì を..."
                className="w-full p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting || !corrected.trim()}
                className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-slate-400 text-white font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {submitting ? 'Đang kiểm tra...' : 'Kiểm tra bài sửa'}
              </button>
            </div>
          </form>

          {result && (
            <div className={`p-4 rounded-2xl border space-y-2 text-xs ${
              result.passed
                ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
                : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
            }`}>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="font-black text-sm flex items-center gap-1.5">
                  {result.passed ? <CheckCircle2 className="w-5 h-5 text-emerald-600" /> : <XCircle className="w-5 h-5 text-amber-600" />}
                  Điểm chữa bài: {result.auditScore}/10
                </div>
                <span className="text-[11px] font-bold text-slate-500">
                  {result.passed ? 'Đạt yêu cầu' : 'Thử chỉnh lại nhé'}
                </span>
              </div>
              <p className="font-semibold text-slate-800 dark:text-slate-200">{result.auditorFeedbackVi}</p>
              <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
                <span className={result.typeCorrect ? 'text-emerald-700 font-bold' : 'text-rose-700'}>
                  {result.typeCorrect ? '✓ Bắt đúng loại lỗi' : '✗ Sai loại lỗi'}
                </span>
                <span className={result.sentenceFixed ? 'text-emerald-700 font-bold' : 'text-rose-700'}>
                  {result.sentenceFixed ? '✓ Câu sửa chuẩn' : '✗ Câu chưa chuẩn'}
                </span>
                <span className={result.explanationOk ? 'text-emerald-700 font-bold' : 'text-rose-700'}>
                  {result.explanationOk ? '✓ Giải thích rõ' : '✗ Giải thích ngắn/thiếu ý'}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700 text-slate-700 dark:text-slate-300 space-y-1">
                <div><b>Câu chuẩn:</b> <span className="font-jp-serif">{result.expectedSentenceJp}</span></div>
                <div><b>Quy tắc:</b> {result.ruleSummaryVi}</div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
