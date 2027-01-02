import React, { useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, Sparkles, XCircle } from 'lucide-react';
import {
  adminLabService,
  type LabEvaluatePreviewResult,
  type LabEvaluationsPayload,
  type LabItemRecord
} from '../../services/adminLabService';

interface LabEvaluationsTabProps {
  preselectedChallenge?: LabItemRecord | null;
}

export const LabEvaluationsTab: React.FC<LabEvaluationsTabProps> = ({ preselectedChallenge }) => {
  const [data, setData] = useState<LabEvaluationsPayload | null>(null);
  const [challenges, setChallenges] = useState<LabItemRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const [challengeId, setChallengeId] = useState('');
  const [selectedErrorType, setSelectedErrorType] = useState('PARTICLE_MOTION_WO');
  const [correctedSentenceJp, setCorrectedSentenceJp] = useState('');
  const [explanationVi, setExplanationVi] = useState('');
  const [useAi, setUseAi] = useState(false);
  const [running, setRunning] = useState(false);
  const [previewResult, setPreviewResult] = useState<LabEvaluatePreviewResult | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const [evalPayload, errItems] = await Promise.all([
        adminLabService.getEvaluations('ALL', 40),
        adminLabService.listByKind('ERROR_DETECT')
      ]);
      setData(evalPayload);
      setChallenges(errItems);
      if (!challengeId && errItems.length > 0) {
        const seed = preselectedChallenge || errItems[0];
        setChallengeId(seed.id);
        setSelectedErrorType(seed.errorType || 'PARTICLE_MOTION_WO');
        setCorrectedSentenceJp(seed.expectedSentenceJp || '');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (preselectedChallenge) {
      setChallengeId(preselectedChallenge.id);
      setSelectedErrorType(preselectedChallenge.errorType || 'PARTICLE_MOTION_WO');
      setCorrectedSentenceJp(preselectedChallenge.expectedSentenceJp || '');
      setExplanationVi('');
      setPreviewResult(null);
    }
  }, [preselectedChallenge]);

  const handlePreview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challengeId || !correctedSentenceJp.trim()) return;
    setRunning(true);
    setPreviewError(null);
    try {
      const res = await adminLabService.evaluatePreview({
        challengeId,
        selectedErrorType,
        correctedSentenceJp: correctedSentenceJp.trim(),
        explanationVi: explanationVi.trim(),
        useAi
      });
      setPreviewResult(res);
      await load();
    } catch (err: any) {
      setPreviewError(err?.message || 'Chạy kiểm thử thất bại.');
    } finally {
      setRunning(false);
    }
  };

  const summary = data?.summary;

  return (
    <div className="space-y-5 text-xs">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <p className="text-slate-500 dark:text-slate-400">
          Theo dõi kết quả chấm thực tế từ bộ phân tích Kuromoji/AI trong Góc luyện tập và kiểm thử trực tiếp câu hỏi trước khi xuất bản.
        </p>
        <button type="button" onClick={() => void load()} className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 inline-flex items-center gap-1 font-bold cursor-pointer">
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Làm mới
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <div className="text-[11px] font-bold text-slate-400">Lượt chấm lỗi sai</div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">{summary?.totalEvaluations ?? 0}</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <div className="text-[11px] font-bold text-slate-400">Tỷ lệ đạt chuẩn</div>
          <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-0.5">{summary?.passRatePct ?? 0}%</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <div className="text-[11px] font-bold text-slate-400">Điểm trung bình</div>
          <div className="text-2xl font-black text-slate-900 dark:text-white mt-0.5">{summary?.avgScore ?? 0}/10</div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5">
          <div className="text-[11px] font-bold text-slate-400">Điểm luyện phát âm TB</div>
          <div className="text-2xl font-black text-teal-600 dark:text-teal-400 mt-0.5">
            {data?.practiceOverview?.avgScoreBySkill?.SPEAKING ?? 0}%
          </div>
        </div>
      </div>

      {/* Live Preview Evaluator */}
      <form onSubmit={handlePreview} className="rounded-2xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50/40 dark:bg-slate-900 p-4 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h4 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-indigo-600" /> Chạy thử bộ đánh giá AI / Kuromoji
          </h4>
          <label className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-300 cursor-pointer">
            <input type="checkbox" checked={useAi} onChange={e => setUseAi(e.target.checked)} />
            Kèm nhận xét Gemini API (tốn 1 lượt quota)
          </label>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <select
            value={challengeId}
            onChange={e => {
              const id = e.target.value;
              setChallengeId(id);
              const found = challenges.find(c => c.id === id);
              if (found) {
                setSelectedErrorType(found.errorType || 'PARTICLE_MOTION_WO');
                setCorrectedSentenceJp(found.expectedSentenceJp || '');
              }
            }}
            className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-jp-sans"
          >
            {challenges.map(c => (
              <option key={c.id} value={c.id}>
                [{c.level}] {c.buggySentenceJp}
              </option>
            ))}
          </select>
          <input
            value={correctedSentenceJp}
            onChange={e => setCorrectedSentenceJp(e.target.value)}
            placeholder="Nhập câu sửa thử nghiệm (JP)..."
            required
            className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-jp-sans"
          />
          <input
            value={explanationVi}
            onChange={e => setExplanationVi(e.target.value)}
            placeholder="Nhập lời giải thích thử nghiệm (VI)..."
            className="sm:col-span-2 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
          />
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={running} className="h-9 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold cursor-pointer">
            {running ? 'Đang chấm thử...' : 'Chấm thử ngay'}
          </button>
        </div>

        {previewError && <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 font-semibold">{previewError}</div>}

        {previewResult && (
          <div className={`p-3.5 rounded-xl border space-y-1.5 ${
            previewResult.passed
              ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800'
              : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
          }`}>
            <div className="font-black text-sm flex items-center gap-1.5">
              {previewResult.passed ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <XCircle className="w-4 h-4 text-amber-600" />}
              Điểm: {previewResult.auditScore}/10 · {previewResult.auditorEngine}
            </div>
            <p className="text-slate-800 dark:text-slate-200">{previewResult.auditorFeedbackVi}</p>
            {previewResult.aiReviewVi && (
              <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                <b>Phản biện AI ({previewResult.aiModel}):</b> {previewResult.aiReviewVi}
              </div>
            )}
            {previewResult.aiReviewNotice && (
              <div className="text-[11px] text-amber-700 dark:text-amber-300 italic">{previewResult.aiReviewNotice}</div>
            )}
          </div>
        )}
      </form>

      {/* Evaluation History */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
        <h4 className="font-extrabold text-sm text-slate-900 dark:text-white">Lịch sử kết quả đánh giá gần đây</h4>
        {!data || data.items.length === 0 ? (
          <p className="text-slate-500 py-4 text-center">Chưa có lượt chấm nào. Học viên nộp bài hoặc Admin chạy chấm thử sẽ hiện tại đây.</p>
        ) : (
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {data.items.map(ev => (
              <div key={ev.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      ev.passed ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' : 'bg-amber-100 text-amber-800'
                    }`}>
                      {ev.score}/{ev.maxScore} · {ev.passed ? 'ĐẠT' : 'CHƯA ĐẠT'}
                    </span>
                    <span className="font-bold text-slate-800 dark:text-slate-100">{ev.username}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 font-semibold">{ev.source}</span>
                  </div>
                  <div className="font-jp-sans text-slate-700 dark:text-slate-300 truncate">
                    Đề: {ev.itemLabel} → Sửa: <b>{ev.userInput}</b>
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">{ev.feedbackVi}</div>
                </div>
                <span className="text-[10px] text-slate-400 shrink-0">{ev.engine}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
