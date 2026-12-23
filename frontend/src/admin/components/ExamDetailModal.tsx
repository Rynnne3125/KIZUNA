import React, { useEffect, useState } from 'react';
import {
  X,
  Eye,
  Edit3,
  Save,
  Plus,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Headphones,
  BookOpen,
  FileText,
  CloudUpload
} from 'lucide-react';
import type { JlptExam } from '../types/adminTypes';
import type { Exam, QuestionSet, ExamQuestion } from '../../user/types/kizuna';
import { adminService } from '../services/adminService';
import { ExamPaperPreviewTab } from './ExamPaperPreviewTab';
import { JapaneseFuriganaEditor } from './JapaneseFuriganaEditor';
import {
  htmlToFriendlyJapanese,
  friendlyJapaneseToHtml,
  stripFuriganaFromHtml,
  hasRichJapaneseHtml,
  explanationHtmlToPlainText
} from '../utils/jpRichText';
import { Button } from '@/admin/components/ui/button';
import { Input } from '@/admin/components/ui/input';
import { Badge } from '@/admin/components/ui/badge';

interface ExamDetailModalProps {
  isOpen: boolean;
  exam: JlptExam | null;
  onClose: () => void;
  onExamSaved: (updated: JlptExam) => void;
  onExamDeleted: (examId: string) => void;
}

type ModalTab = 'preview' | 'edit';

const SOURCE_LABELS: Record<'backend' | 'firestore' | 'local' | 'starter', { text: string; cls: string }> = {
  backend: { text: 'Backend API', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800' },
  firestore: { text: 'Firestore Live', cls: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800' },
  local: { text: 'Bản lưu cục bộ', cls: 'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800' },
  starter: { text: 'Khung mẫu JLPT (chưa có câu hỏi gốc)', cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800' }
};

export const ExamDetailModal: React.FC<ExamDetailModalProps> = ({
  isOpen,
  exam,
  onClose,
  onExamSaved,
  onExamDeleted
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>('preview');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [source, setSource] = useState<'backend' | 'firestore' | 'local' | 'starter'>('backend');
  const [draft, setDraft] = useState<Exam | null>(null);
  const [dirty, setDirty] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Editor focus states
  const [activeSetIdx, setActiveSetIdx] = useState(0);
  const [expandedQuestionId, setExpandedQuestionId] = useState<string | null>(null);
  const [showMetaSection, setShowMetaSection] = useState(true);
  const [uploadingAudioTarget, setUploadingAudioTarget] = useState<'exam' | number | null>(null);

  const handleUploadAudioToCatbox = async (file: File | undefined, target: 'exam' | number) => {
    if (!file) return;
    setUploadingAudioTarget(target);
    setStatusMsg(null);
    try {
      const res = await adminService.uploadExamAudioToCatbox(file);
      if (res.ok) {
        if (target === 'exam') {
          updateDraft(prev => ({
            ...prev,
            audioUrl: res.url,
            questionSets: (prev.questionSets || []).map(qs =>
              qs.part === 2 && !qs.audioUrl ? { ...qs, audioUrl: res.url } : qs
            )
          }));
        } else {
          updateQuestionSet(target, { audioUrl: res.url });
        }
        setStatusMsg({
          type: 'success',
          text: 'Đã tải file nghe (.mp3) lên thành công. Nhấn "Lưu đề thi" để ghi lại.'
        });
      } else {
        setStatusMsg({ type: 'error', text: ('error' in res && res.error) || 'Tải file nghe (.mp3) lên thất bại.' });
      }
    } finally {
      setUploadingAudioTarget(null);
    }
  };

  useEffect(() => {
    if (!isOpen || !exam) return;
    let cancelled = false;
    setLoading(true);
    setActiveTab('preview');
    setStatusMsg(null);
    setDirty(false);
    setActiveSetIdx(0);
    setExpandedQuestionId(null);

    adminService
      .getExamDetail(exam)
      .then(res => {
        if (cancelled) return;
        setDraft(res.exam);
        setSource(res.source);
        const firstQ = res.exam.questionSets?.[0]?.questions?.[0];
        if (firstQ) setExpandedQuestionId(firstQ.id);
      })
      .catch(err => {
        if (!cancelled) {
          setStatusMsg({ type: 'error', text: err?.message || 'Không thể tải chi tiết đề thi.' });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, exam]);

  if (!isOpen || !exam) return null;

  const questionSets = draft?.questionSets || [];
  const safeSetIdx = Math.min(activeSetIdx, Math.max(0, questionSets.length - 1));
  const currentSet = questionSets[safeSetIdx] || null;

  const updateDraft = (updater: (prev: Exam) => Exam) => {
    setDraft(prev => (prev ? updater(prev) : prev));
    setDirty(true);
    setStatusMsg(null);
  };

  const updateQuestionSet = (setIndex: number, patch: Partial<QuestionSet>) => {
    updateDraft(prev => {
      const sets = [...(prev.questionSets || [])];
      if (!sets[setIndex]) return prev;
      sets[setIndex] = { ...sets[setIndex], ...patch };
      return { ...prev, questionSets: sets };
    });
  };

  const updateQuestion = (setIndex: number, qIndex: number, patch: Partial<ExamQuestion>) => {
    updateDraft(prev => {
      const sets = [...(prev.questionSets || [])];
      const targetSet = sets[setIndex];
      if (!targetSet) return prev;
      const questions = [...(targetSet.questions || [])];
      if (!questions[qIndex]) return prev;
      questions[qIndex] = { ...questions[qIndex], ...patch };
      sets[setIndex] = { ...targetSet, questions, questionCount: questions.length };
      return { ...prev, questionSets: sets };
    });
  };

  const updateOptionValue = (setIndex: number, qIndex: number, optIndex: number, value: string) => {
    updateDraft(prev => {
      const sets = [...(prev.questionSets || [])];
      const targetSet = sets[setIndex];
      if (!targetSet) return prev;
      const questions = [...(targetSet.questions || [])];
      const targetQ = questions[qIndex];
      if (!targetQ) return prev;
      const options = [...(targetQ.options || [])];
      if (!options[optIndex]) return prev;
      options[optIndex] = { ...options[optIndex], value };
      questions[qIndex] = { ...targetQ, options };
      sets[setIndex] = { ...targetSet, questions };
      return { ...prev, questionSets: sets };
    });
  };

  const handleAddQuestionSet = () => {
    const nextNum = questionSets.length + 1;
    const newSetId = `${exam.id}_qs_${Date.now().toString(36)}`;
    const newQId = `${exam.id}_q_${Date.now().toString(36)}`;
    const newSet: QuestionSet = {
      id: newSetId,
      index: nextNum,
      part: 1,
      title: `問題 ${nextNum}：Phần thi mới`,
      content: '',
      audioUrl: null,
      imageUrl: null,
      script: '',
      questionCount: 1,
      questions: [
        {
          id: newQId,
          index: 1,
          question: 'Nhập nội dung câu hỏi tiếng Nhật tại đây...',
          content: '',
          options: [
            { id: '1', value: 'Phương án 1' },
            { id: '2', value: 'Phương án 2' },
            { id: '3', value: 'Phương án 3' },
            { id: '4', value: 'Phương án 4' }
          ],
          correctAnswer: '1',
          explanation: ''
        }
      ]
    };
    updateDraft(prev => ({
      ...prev,
      questionSets: [...(prev.questionSets || []), newSet]
    }));
    setActiveSetIdx(questionSets.length);
    setExpandedQuestionId(newQId);
  };

  const handleDeleteQuestionSet = (setIndex: number) => {
    if (questionSets.length <= 1) {
      setStatusMsg({ type: 'error', text: 'Đề thi cần giữ lại ít nhất 1 phần thi (Mondai).' });
      return;
    }
    if (!window.confirm(`Xóa phần thi "${questionSets[setIndex]?.title || `Phần ${setIndex + 1}`}" và toàn bộ câu hỏi trong phần này?`)) {
      return;
    }
    updateDraft(prev => ({
      ...prev,
      questionSets: (prev.questionSets || []).filter((_, idx) => idx !== setIndex)
    }));
    setActiveSetIdx(Math.max(0, setIndex - 1));
  };

  const handleAddQuestion = (setIndex: number) => {
    const targetSet = questionSets[setIndex];
    if (!targetSet) return;
    const newQId = `${exam.id}_q_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const newQ: ExamQuestion = {
      id: newQId,
      index: (targetSet.questions || []).length + 1,
      question: '',
      content: '',
      options: [
        { id: '1', value: '' },
        { id: '2', value: '' },
        { id: '3', value: '' },
        { id: '4', value: '' }
      ],
      correctAnswer: '1',
      explanation: ''
    };
    updateDraft(prev => {
      const sets = [...(prev.questionSets || [])];
      const nextQuestions = [...(sets[setIndex].questions || []), newQ];
      sets[setIndex] = { ...sets[setIndex], questions: nextQuestions, questionCount: nextQuestions.length };
      return { ...prev, questionSets: sets };
    });
    setExpandedQuestionId(newQId);
  };

  const handleDeleteQuestion = (setIndex: number, qIndex: number) => {
    updateDraft(prev => {
      const sets = [...(prev.questionSets || [])];
      const nextQuestions = (sets[setIndex].questions || []).filter((_, idx) => idx !== qIndex);
      sets[setIndex] = { ...sets[setIndex], questions: nextQuestions, questionCount: nextQuestions.length };
      return { ...prev, questionSets: sets };
    });
  };

  const handleSave = async () => {
    if (!draft) return;
    if (!draft.label?.trim()) {
      setStatusMsg({ type: 'error', text: 'Tên đề thi không được để trống.' });
      return;
    }
    setSaving(true);
    setStatusMsg(null);
    try {
      const res = await adminService.saveExamDetail(exam.id, draft);
      setDraft(res.exam as Exam);
      setDirty(false);
      setSource(res.persistedTo.includes('Firestore') ? 'firestore' : res.persistedTo.includes('Backend') ? 'backend' : 'local');
      onExamSaved(res.exam);
      setStatusMsg({
        type: 'success',
        text: `Đã lưu đề thi thành công (${res.exam.totalQuestions} câu hỏi · đồng bộ: ${res.persistedTo.join(', ')}).`
      });
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err?.message || 'Lỗi khi lưu đề thi.' });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteExam = async () => {
    if (!window.confirm(`Bạn có chắc chắn muốn xóa toàn bộ đề thi "${draft?.label || exam.id}"?`)) return;
    setDeleting(true);
    try {
      const ok = await adminService.deleteExam(exam.id);
      if (ok) {
        onExamDeleted(exam.id);
        onClose();
      } else {
        setStatusMsg({ type: 'error', text: 'Không thể xóa đề thi lúc này.' });
      }
    } finally {
      setDeleting(false);
    }
  };

  const handleJumpToEditQuestion = (setIndex: number, qIndex: number) => {
    setActiveSetIdx(setIndex);
    const targetQ = questionSets[setIndex]?.questions?.[qIndex];
    if (targetQ) setExpandedQuestionId(targetQ.id);
    setShowMetaSection(false);
    setActiveTab('edit');
  };

  const totalQuestionsCount = questionSets.reduce((sum, qs) => sum + (qs.questions?.length || 0), 0);
  const sourceBadge = SOURCE_LABELS[source];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full h-full sm:h-[92vh] sm:max-w-5xl bg-white dark:bg-slate-900 sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* TOP HEADER */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/90 flex flex-col gap-3 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge className="bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300 border border-red-200 dark:border-red-800 font-bold text-[11px]">
                  JLPT {draft?.level || exam.level || 'N5'}
                </Badge>
                <Badge className={`border text-[10px] font-semibold ${sourceBadge.cls}`}>
                  {sourceBadge.text}
                </Badge>
                {dirty && (
                  <Badge className="bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold">
                    Chưa lưu thay đổi
                  </Badge>
                )}
              </div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate mt-1">
                {draft?.label || exam.label || exam.title || exam.id}
              </h2>
              <div className="text-[11px] font-mono text-slate-400">
                ID: {exam.id} · {questionSets.length} phần thi · {totalQuestionsCount} câu hỏi
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                type="button"
                size="sm"
                disabled={saving || loading || !draft}
                onClick={handleSave}
                className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl cursor-pointer h-9 px-3.5 text-xs font-bold shadow-xs"
              >
                {saving ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Save className="w-3.5 h-3.5 mr-1.5" />}
                Lưu đề thi
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={onClose}
                className="rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer h-9 w-9"
                title="Đóng"
              >
                <X className="w-5 h-5" />
              </Button>
            </div>
          </div>

          {/* MODE SWITCHER TABS */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="inline-flex p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setActiveTab('preview')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'preview'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <Eye className="w-3.5 h-3.5 text-emerald-600" />
                Xem bài làm (Như học viên)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('edit')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  activeTab === 'edit'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5 text-rose-600" />
                Chỉnh sửa đề thi ({totalQuestionsCount} câu)
              </button>
            </div>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={deleting}
              onClick={handleDeleteExam}
              className="text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-xl text-xs cursor-pointer h-8"
            >
              {deleting ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Trash2 className="w-3.5 h-3.5 mr-1" />}
              Xóa đề thi
            </Button>
          </div>

          {source === 'starter' && !loading && (
            <div className="px-3 py-2 rounded-xl text-xs font-medium flex items-start gap-2 border bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 border-amber-200 dark:border-amber-800">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
              <span>
                Đang hiển thị khung mẫu 3 câu vì đề <strong>{exam.id}</strong> là đề dự phòng hoặc Backend chưa tải lại kho 105 đề gốc (<code className="font-mono">docs/exams/</code>). Hãy khởi động lại Backend Spring Boot và tải lại trang để mở đầy đủ 85–105 câu hỏi thật cho từng đề JLPT.
              </span>
            </div>
          )}

          {statusMsg && (
            <div
              className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
                statusMsg.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
              }`}
            >
              {statusMsg.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{statusMsg.text}</span>
            </div>
          )}
        </div>

        {/* BODY */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {loading || !draft ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
              <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
              <div className="text-xs font-semibold">Đang tải chi tiết đề thi JLPT...</div>
            </div>
          ) : activeTab === 'preview' ? (
            <ExamPaperPreviewTab exam={draft} onJumpToEditQuestion={handleJumpToEditQuestion} />
          ) : (
            <div className="space-y-5">
              {/* 1. THÔNG TIN CHUNG ĐỀ THI */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowMetaSection(v => !v)}
                  className="w-full px-4 py-3 flex items-center justify-between text-left cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/60"
                >
                  <span className="text-xs font-extrabold text-slate-800 dark:text-white flex items-center gap-2">
                    <FileText className="w-4 h-4 text-emerald-600" />
                    Thông tin chung đề thi (Tên, Cấp độ, Thời gian, Audio tổng)
                  </span>
                  {showMetaSection ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                </button>

                {showMetaSection && (
                  <div className="p-4 pt-1 border-t border-slate-200/70 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-6 space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Tên đề thi *</label>
                      <Input
                        value={draft.label || ''}
                        onChange={e => updateDraft(prev => ({ ...prev, label: e.target.value }))}
                        className="rounded-xl bg-white dark:bg-slate-900 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-2 space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Cấp độ JLPT</label>
                      <select
                        value={draft.level || 'N5'}
                        onChange={e => updateDraft(prev => ({ ...prev, level: e.target.value }))}
                        className="h-10 w-full px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                      >
                        <option value="N5">N5</option>
                        <option value="N4">N4</option>
                        <option value="N3">N3</option>
                        <option value="N2">N2</option>
                        <option value="N1">N1</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2 space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Thời lượng (phút)</label>
                      <Input
                        type="number"
                        min={5}
                        max={240}
                        value={draft.durationMinutes || 105}
                        onChange={e => updateDraft(prev => ({ ...prev, durationMinutes: Number(e.target.value) || 60 }))}
                        className="rounded-xl bg-white dark:bg-slate-900 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-1 space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Tháng</label>
                      <Input
                        type="number"
                        min={1}
                        max={12}
                        value={draft.month ?? 7}
                        onChange={e => updateDraft(prev => ({ ...prev, month: Number(e.target.value) || 7 }))}
                        className="rounded-xl bg-white dark:bg-slate-900 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-1 space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Năm</label>
                      <Input
                        type="number"
                        min={2010}
                        max={2035}
                        value={draft.year ?? 2024}
                        onChange={e => updateDraft(prev => ({ ...prev, year: Number(e.target.value) || 2024 }))}
                        className="rounded-xl bg-white dark:bg-slate-900 text-xs"
                      />
                    </div>
                    <div className="sm:col-span-12 space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        Link Audio Nghe hiểu chung (URL .mp3 hoặc tải trực tiếp từ máy)
                      </label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <Input
                          placeholder="https://.../audio.mp3"
                          value={draft.audioUrl || ''}
                          onChange={e => updateDraft(prev => ({ ...prev, audioUrl: e.target.value }))}
                          className="rounded-xl bg-white dark:bg-slate-900 text-xs flex-1"
                        />
                        <label className="inline-flex items-center justify-center gap-1.5 px-3 h-10 rounded-xl border border-teal-300 dark:border-teal-700 bg-teal-50/70 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 hover:bg-teal-100 text-xs font-bold cursor-pointer shrink-0 transition-colors">
                          {uploadingAudioTarget === 'exam' ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <CloudUpload className="w-3.5 h-3.5" />
                          )}
                          <span>Tải MP3 lên</span>
                          <input
                            type="file"
                            accept=".mp3,.m4a,.wav,.ogg,audio/*"
                            disabled={uploadingAudioTarget !== null}
                            onChange={e => {
                              const f = e.target.files?.[0];
                              if (f) void handleUploadAudioToCatbox(f, 'exam');
                              e.target.value = '';
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 2. THANH CHỌN PHẦN THI (MONDAI) */}
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {questionSets.map((qs, idx) => (
                    <button
                      key={qs.id || idx}
                      type="button"
                      onClick={() => setActiveSetIdx(idx)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 cursor-pointer border transition-colors flex items-center gap-1.5 ${
                        safeSetIdx === idx
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {qs.part === 2 ? <Headphones className="w-3 h-3" /> : <BookOpen className="w-3 h-3" />}
                      Phần {idx + 1} ({(qs.questions || []).length})
                    </button>
                  ))}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={handleAddQuestionSet}
                  className="rounded-xl text-xs cursor-pointer h-8 border-emerald-300 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" /> Thêm phần thi (Mondai)
                </Button>
              </div>

              {/* 3. TRÌNH CHỈNH SỬA PHẦN THI ĐANG CHỌN */}
              {currentSet && (
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                    <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                      Cấu hình Phần {safeSetIdx + 1} (Mondai)
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteQuestionSet(safeSetIdx)}
                      className="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg text-xs cursor-pointer h-7"
                    >
                      <Trash2 className="w-3.5 h-3.5 mr-1" /> Xóa phần này
                    </Button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-8 space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Tiêu đề Mondai</label>
                      <Input
                        value={currentSet.title || ''}
                        onChange={e => updateQuestionSet(safeSetIdx, { title: e.target.value })}
                        placeholder="VD: 問題 1：Chọn cách đọc Kanji đúng"
                        className="rounded-xl text-xs"
                      />
                    </div>
                    <div className="sm:col-span-4 space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Kỹ năng phần thi</label>
                      <select
                        value={currentSet.part === 2 ? 2 : 1}
                        onChange={e => updateQuestionSet(safeSetIdx, { part: Number(e.target.value) })}
                        className="h-10 w-full px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
                      >
                        <option value={1}>Phần 1: Từ vựng / Ngữ pháp / Đọc hiểu</option>
                        <option value={2}>Phần 2: Nghe hiểu (Choukai)</option>
                      </select>
                    </div>
                    <div className="sm:col-span-6 space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Audio URL riêng của phần này (tùy chọn)</label>
                      <div className="flex gap-1.5">
                        <Input
                          value={currentSet.audioUrl || ''}
                          onChange={e => updateQuestionSet(safeSetIdx, { audioUrl: e.target.value || null })}
                          placeholder="https://.../audio.mp3"
                          className="rounded-xl text-xs flex-1"
                        />
                        <label
                          title="Tải file .mp3 lên cho riêng phần thi này"
                          className="inline-flex items-center justify-center px-2.5 h-10 rounded-xl border border-teal-300 dark:border-teal-700 bg-teal-50/70 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 hover:bg-teal-100 text-xs font-bold cursor-pointer shrink-0"
                        >
                          {uploadingAudioTarget === safeSetIdx ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <CloudUpload className="w-3.5 h-3.5" />
                          )}
                          <input
                            type="file"
                            accept=".mp3,.m4a,.wav,.ogg,audio/*"
                            disabled={uploadingAudioTarget !== null}
                            onChange={e => {
                              const f = e.target.files?.[0];
                              if (f) void handleUploadAudioToCatbox(f, safeSetIdx);
                              e.target.value = '';
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                    <div className="sm:col-span-6 space-y-1">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Ảnh minh họa URL (tùy chọn)</label>
                      <Input
                        value={currentSet.imageUrl || ''}
                        onChange={e => updateQuestionSet(safeSetIdx, { imageUrl: e.target.value || null })}
                        placeholder="https://...png"
                        className="rounded-xl text-xs"
                      />
                    </div>
                    <div className="sm:col-span-12">
                      <JapaneseFuriganaEditor
                        label="Đoạn văn đọc hiểu (Dokkai passage — tùy chọn)"
                        rows={3}
                        value={currentSet.content || ''}
                        onChange={nextHtml => updateQuestionSet(safeSetIdx, { content: nextHtml })}
                        placeholder="Nhập đoạn văn đọc hiểu chung cho các câu hỏi trong phần này (nếu có)..."
                      />
                    </div>
                  </div>

                  {/* DANH SÁCH CÂU HỎI TRONG PHẦN */}
                  <div className="space-y-2.5 pt-2">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                        Danh sách câu hỏi ({(currentSet.questions || []).length} câu)
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => handleAddQuestion(safeSetIdx)}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs cursor-pointer h-8"
                      >
                        <Plus className="w-3.5 h-3.5 mr-1" /> Thêm câu hỏi
                      </Button>
                    </div>

                    {(currentSet.questions || []).map((q, qIdx) => {
                      const isExpanded = expandedQuestionId === q.id;
                      const plainPreview = stripFuriganaFromHtml(q.question || '')
                        .replace(/<[^>]+>/g, '')
                        .trim()
                        .slice(0, 80);
                      const expHasComplexHtml = /<(div|span|b|strong)\b/i.test(q.explanation || '');

                      return (
                        <div
                          key={q.id || qIdx}
                          className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/30 overflow-hidden"
                        >
                          <div
                            onClick={() => setExpandedQuestionId(isExpanded ? null : q.id)}
                            className="px-3.5 py-2.5 flex items-center justify-between gap-2 cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/70"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="px-2 py-0.5 rounded-md text-[11px] font-black bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 shrink-0">
                                Câu {qIdx + 1}
                              </span>
                              <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 truncate">
                                {plainPreview || '(Chưa nhập đề câu hỏi)'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <Badge className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px]">
                                Đáp án: {q.correctAnswer}
                              </Badge>
                              {isExpanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                            </div>
                          </div>

                          {isExpanded && (
                            <div className="p-3.5 pt-3 border-t border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 space-y-4">
                              <JapaneseFuriganaEditor
                                label="Nội dung câu hỏi"
                                rows={2}
                                value={q.question || ''}
                                onChange={nextHtml => updateQuestion(safeSetIdx, qIdx, { question: nextHtml })}
                              />

                              <div className="space-y-1.5">
                                <label className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                                  4 phương án trả lời (nhấn vào số để chọn làm đáp án đúng · hỗ trợ gõ <code className="px-1 rounded bg-slate-100 dark:bg-slate-800">今週[こんしゅう]</code>)
                                </label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  {(q.options || []).map((opt, optIdx) => {
                                    const isCorrect = q.correctAnswer === opt.id;
                                    const friendlyOpt = htmlToFriendlyJapanese(opt.value || '');
                                    const showOptPreview = hasRichJapaneseHtml(opt.value || '');
                                    return (
                                      <div key={opt.id || optIdx} className="space-y-1">
                                        <div className="flex items-center gap-1.5">
                                          <button
                                            type="button"
                                            onClick={() => updateQuestion(safeSetIdx, qIdx, { correctAnswer: opt.id })}
                                            title={isCorrect ? 'Đáp án đúng' : 'Chọn làm đáp án đúng'}
                                            className={`w-8 h-9 rounded-xl border text-xs font-extrabold shrink-0 cursor-pointer transition-colors ${
                                              isCorrect
                                                ? 'bg-emerald-600 text-white border-emerald-600'
                                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
                                            }`}
                                          >
                                            {opt.id}
                                          </button>
                                          <Input
                                            value={friendlyOpt}
                                            onChange={e =>
                                              updateOptionValue(
                                                safeSetIdx,
                                                qIdx,
                                                optIdx,
                                                friendlyJapaneseToHtml(e.target.value)
                                              )
                                            }
                                            placeholder={`Nội dung đáp án ${opt.id}`}
                                            className="rounded-xl text-xs h-9"
                                          />
                                        </div>
                                        {showOptPreview && (
                                          <div className="pl-10 text-xs text-slate-600 dark:text-slate-300 font-jp-serif">
                                            <span className="text-[10px] text-slate-400 mr-1">Hiển thị:</span>
                                            <span
                                              className="kizuna-passage-html"
                                              dangerouslySetInnerHTML={{ __html: opt.value || '' }}
                                            />
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>

                              <div className="space-y-2">
                                <div className="flex items-center justify-between gap-2 flex-wrap">
                                  <label className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                                    Giải thích đáp án (hiển thị sau khi học viên nộp bài)
                                  </label>
                                  {expHasComplexHtml && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateQuestion(safeSetIdx, qIdx, {
                                          explanation: explanationHtmlToPlainText(q.explanation || '')
                                        })
                                      }
                                      className="text-[11px] font-bold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer"
                                    >
                                      Chuyển giải thích sang chữ thường cho dễ sửa
                                    </button>
                                  )}
                                </div>
                                {expHasComplexHtml && (
                                  <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/60 text-xs text-slate-700 dark:text-slate-200">
                                    <div className="text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-400 mb-1">
                                      Xem trước giải thích hiện tại
                                    </div>
                                    <div
                                      className="kizuna-passage-html leading-relaxed"
                                      dangerouslySetInnerHTML={{ __html: q.explanation || '' }}
                                    />
                                  </div>
                                )}
                                <textarea
                                  rows={expHasComplexHtml ? 3 : 2}
                                  value={q.explanation || ''}
                                  onChange={e => updateQuestion(safeSetIdx, qIdx, { explanation: e.target.value })}
                                  placeholder="Giải thích ngữ pháp, từ vựng hoặc lý do chọn đáp án đúng..."
                                  className="w-full p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs leading-relaxed"
                                />
                              </div>

                              <div className="flex justify-end pt-1">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleDeleteQuestion(safeSetIdx, qIdx)}
                                  className="text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 rounded-lg text-xs cursor-pointer h-7"
                                >
                                  <Trash2 className="w-3.5 h-3.5 mr-1" /> Xóa câu hỏi này
                                </Button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
