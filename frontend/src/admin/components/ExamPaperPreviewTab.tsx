import React, { useMemo, useState } from 'react';
import {
  Headphones,
  Eye,
  EyeOff,
  CheckCircle2,
  Check,
  X,
  RotateCcw,
  Lightbulb,
  Edit3,
  Clock,
  FileText,
  Award,
  AlertCircle
} from 'lucide-react';
import type { Exam } from '../../user/types/kizuna';
import { Button } from '@/admin/components/ui/button';
import { Badge } from '@/admin/components/ui/badge';

interface ExamPaperPreviewTabProps {
  exam: Exam;
  onJumpToEditQuestion: (setIndex: number, questionIndex: number) => void;
}

export const ExamPaperPreviewTab: React.FC<ExamPaperPreviewTabProps> = ({
  exam,
  onJumpToEditQuestion
}) => {
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, string>>({});
  const [revealAnswers, setRevealAnswers] = useState<boolean>(true);
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);
  const [activeSetFilter, setActiveSetFilter] = useState<number | 'ALL'>('ALL');

  const questionSets = exam.questionSets || [];

  const stats = useMemo(() => {
    let total = 0;
    let answered = 0;
    let correct = 0;
    let withExplanation = 0;
    questionSets.forEach(qs => {
      (qs.questions || []).forEach(q => {
        total += 1;
        if (q.explanation && q.explanation.trim()) withExplanation += 1;
        const ans = selectedAnswers[q.id];
        if (ans) {
          answered += 1;
          if (ans === q.correctAnswer) correct += 1;
        }
      });
    });
    return {
      total,
      answered,
      correct,
      withExplanation,
      percentage: total > 0 ? Math.round((correct / total) * 100) : 0
    };
  }, [questionSets, selectedAnswers]);

  const handleSelectOption = (questionId: string, optionId: string) => {
    if (isSubmitted) return;
    setSelectedAnswers(prev => ({ ...prev, [questionId]: optionId }));
  };

  const handleReset = () => {
    setSelectedAnswers({});
    setIsSubmitted(false);
  };

  const visibleSets =
    activeSetFilter === 'ALL'
      ? questionSets.map((qs, idx) => ({ qs, originalIdx: idx }))
      : questionSets[activeSetFilter]
      ? [{ qs: questionSets[activeSetFilter], originalIdx: activeSetFilter }]
      : [];

  if (questionSets.length === 0) {
    return (
      <div className="p-8 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-3">
        <AlertCircle className="w-8 h-8 text-amber-500 mx-auto" />
        <div className="text-sm font-bold text-slate-800 dark:text-white">
          Đề thi này chưa có phần câu hỏi nào.
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Chuyển sang tab <strong>Chỉnh sửa đề thi</strong> để thêm phần thi (Mondai) và câu hỏi mới.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Thanh điều khiển Xem trước / Làm thử Sandbox */}
      <div className="p-3.5 sm:p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-800/40 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          <Badge className="bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300 border border-red-200 dark:border-red-800 font-bold">
            JLPT {exam.level || 'N5'}
          </Badge>
          <span className="inline-flex items-center gap-1 font-semibold">
            <Clock className="w-3.5 h-3.5 text-slate-400" /> {exam.durationMinutes || 105} phút
          </span>
          <span>•</span>
          <span className="inline-flex items-center gap-1 font-semibold">
            <FileText className="w-3.5 h-3.5 text-slate-400" /> {questionSets.length} phần · {stats.total} câu
          </span>
          <span>•</span>
          <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
            {stats.withExplanation} câu có giải thích
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setRevealAnswers(v => !v)}
            className="rounded-xl text-xs cursor-pointer h-8"
          >
            {revealAnswers ? <EyeOff className="w-3.5 h-3.5 mr-1.5" /> : <Eye className="w-3.5 h-3.5 mr-1.5" />}
            {revealAnswers ? 'Ẩn đáp án đúng' : 'Hiện đáp án & giải thích'}
          </Button>
          {!isSubmitted ? (
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setIsSubmitted(true);
                setRevealAnswers(true);
              }}
              className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs cursor-pointer h-8"
            >
              <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" /> Chấm thử ({stats.answered}/{stats.total})
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleReset}
              className="rounded-xl text-xs cursor-pointer h-8"
            >
              <RotateCcw className="w-3.5 h-3.5 mr-1.5" /> Làm lại bản xem thử
            </Button>
          )}
        </div>
      </div>

      {/* Bảng kết quả chấm thử Sandbox */}
      {isSubmitted && (
        <div className="p-4 rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/20 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Award className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div>
              <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                Kết quả làm thử (Sandbox): {stats.correct}/{stats.total} câu đúng ({stats.percentage}%)
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400">
                Chế độ xem trước Admin — không ghi vào bảng điểm hay lịch sử thi của học viên.
              </div>
            </div>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={handleReset} className="rounded-xl text-xs cursor-pointer">
            <RotateCcw className="w-3.5 h-3.5 mr-1" /> Xóa bài làm thử
          </Button>
        </div>
      )}

      {/* Bộ lọc nhanh theo phần thi (Mondai) */}
      {questionSets.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setActiveSetFilter('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 cursor-pointer border transition-colors ${
              activeSetFilter === 'ALL'
                ? 'bg-slate-900 text-white border-slate-900 dark:bg-emerald-600 dark:border-emerald-600'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
            }`}
          >
            Tất cả ({questionSets.length} phần)
          </button>
          {questionSets.map((qs, idx) => (
            <button
              key={qs.id || idx}
              type="button"
              onClick={() => setActiveSetFilter(idx)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 cursor-pointer border transition-colors ${
                activeSetFilter === idx
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-50'
              }`}
            >
              Phần {idx + 1} ({(qs.questions || []).length} câu)
            </button>
          ))}
        </div>
      )}

      {/* Audio chung của đề thi */}
      {exam.audioUrl && !questionSets.some(qs => Boolean(qs.audioUrl)) && (
        <div className="p-3.5 rounded-2xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800/70 border-l-4 border-l-teal-600">
          <div className="text-xs font-extrabold text-teal-800 dark:text-teal-300 mb-2 flex items-center gap-1.5">
            <Headphones className="w-4 h-4" />
            <span>File Nghe Audio Chung (Choukai):</span>
          </div>
          <audio src={exam.audioUrl} controls preload="none" className="w-full h-9 outline-none" />
        </div>
      )}

      {/* Nội dung các phần thi (Mondai) */}
      <div className="space-y-5">
        {visibleSets.map(({ qs, originalIdx }) => {
          const isListening = qs.part === 2;
          return (
            <div
              key={qs.id || originalIdx}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4 shadow-xs"
            >
              {/* Header Mondai */}
              <div
                className={`p-3 px-4 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 border-l-4 flex items-center justify-between gap-2 flex-wrap ${
                  isListening ? 'border-l-teal-600' : 'border-l-rose-600'
                }`}
              >
                <div className="flex items-center gap-2 flex-wrap text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  <span
                    className={`text-[10px] font-black px-2 py-0.5 rounded-md border ${
                      isListening
                        ? 'text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 border-teal-200 dark:border-teal-800'
                        : 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800'
                    }`}
                  >
                    {isListening ? 'CHOUKAI' : 'BUNPOU / DOKKAI'}
                  </span>
                  <span className="kizuna-passage-html" dangerouslySetInnerHTML={{ __html: qs.title || `Phần ${originalIdx + 1}` }} />
                </div>
                <span className="text-[11px] font-semibold text-slate-500">
                  {(qs.questions || []).length} câu hỏi
                </span>
              </div>

              {qs.audioUrl && (
                <div className="p-3 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800/70">
                  <div className="text-[11px] font-bold text-teal-800 dark:text-teal-300 mb-1.5 flex items-center gap-1.5">
                    <Headphones className="w-3.5 h-3.5" /> File nghe của phần này:
                  </div>
                  <audio src={qs.audioUrl} controls preload="none" className="w-full h-9 outline-none" />
                </div>
              )}

              {qs.imageUrl && (
                <div className="text-center">
                  <img
                    src={qs.imageUrl}
                    alt={qs.title || 'Minh họa Mondai'}
                    className="max-w-full max-h-[360px] mx-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white"
                  />
                </div>
              )}

              {qs.content && (
                <div
                  className="kizuna-passage-html bg-stone-50 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl p-4 text-sm leading-relaxed whitespace-pre-wrap text-slate-800 dark:text-slate-100 font-jp-serif"
                  dangerouslySetInnerHTML={{ __html: qs.content }}
                />
              )}

              {qs.script && (
                <details className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-xs">
                  <summary className="font-bold text-teal-700 dark:text-teal-400 cursor-pointer">
                    Xem kịch bản nghe (Script) của phần này
                  </summary>
                  <div
                    className="kizuna-passage-html mt-2 text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap"
                    dangerouslySetInnerHTML={{ __html: qs.script }}
                  />
                </details>
              )}

              {/* Danh sách câu hỏi */}
              <div className="space-y-4">
                {(qs.questions || []).map((q, qIdx) => {
                  const chosen = selectedAnswers[q.id];
                  const showGrading = revealAnswers || isSubmitted || Boolean(chosen);
                  const isCorrect = Boolean(chosen) && chosen === q.correctAnswer;
                  const isWrong = Boolean(chosen) && chosen !== q.correctAnswer;

                  return (
                    <div
                      key={q.id || qIdx}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/60 p-3.5 sm:p-4 space-y-3"
                    >
                      {q.content && (
                        <div
                          className="kizuna-passage-html bg-white dark:bg-slate-950/80 border border-slate-200 dark:border-slate-700 rounded-xl p-3 text-sm leading-relaxed whitespace-pre-wrap text-slate-800 dark:text-slate-100 font-jp-serif"
                          dangerouslySetInnerHTML={{ __html: q.content }}
                        />
                      )}

                      {q.imageUrl && (
                        <div className="text-center">
                          <img
                            src={q.imageUrl}
                            alt={`Câu ${q.index || qIdx + 1}`}
                            className="max-w-full max-h-80 mx-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-white"
                          />
                        </div>
                      )}

                      {q.audioUrl && (
                        <audio src={q.audioUrl} controls preload="none" className="w-full h-9 outline-none" />
                      )}

                      <div className="flex items-start justify-between gap-2">
                        <div className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-slate-100 leading-relaxed font-jp-serif flex-1 min-w-0">
                          <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md text-xs font-black mr-2 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800">
                            Câu {q.index || qIdx + 1}
                          </span>
                          <span className="kizuna-passage-html" dangerouslySetInnerHTML={{ __html: q.question || '(Chưa có nội dung câu hỏi)' }} />
                        </div>

                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => onJumpToEditQuestion(originalIdx, qIdx)}
                          className="shrink-0 h-7 px-2.5 text-[11px] font-semibold text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 rounded-lg cursor-pointer"
                          title="Chỉnh sửa trực tiếp câu hỏi này"
                        >
                          <Edit3 className="w-3 h-3 mr-1" /> Sửa câu
                        </Button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {(q.options || []).map((opt, optIdx) => {
                          const isSelected = chosen === opt.id;
                          const isOfficialCorrect = q.correctAnswer === opt.id;

                          let cls =
                            'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-emerald-400 text-slate-800 dark:text-slate-100';
                          if (showGrading && isOfficialCorrect && (revealAnswers || isSubmitted || Boolean(chosen))) {
                            cls =
                              'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 font-semibold';
                          } else if (isSelected && isWrong) {
                            cls =
                              'border-rose-500 bg-rose-50/80 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 font-semibold';
                          } else if (isSelected) {
                            cls =
                              'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200 font-semibold';
                          }

                          return (
                            <button
                              key={opt.id || optIdx}
                              type="button"
                              onClick={() => handleSelectOption(q.id, opt.id)}
                              className={`text-left px-3 py-2.5 rounded-xl border text-xs sm:text-sm flex items-center justify-between gap-2 transition-all cursor-pointer ${cls}`}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <span className="w-6 h-6 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-[11px] font-extrabold shrink-0">
                                  {opt.id || optIdx + 1}
                                </span>
                                <span
                                  className="break-words"
                                  dangerouslySetInnerHTML={{ __html: opt.value || '(Trống)' }}
                                />
                              </span>
                              {showGrading && isOfficialCorrect && (
                                <Check className="w-4 h-4 text-emerald-600 shrink-0" strokeWidth={3} />
                              )}
                              {isSelected && isWrong && (
                                <X className="w-4 h-4 text-rose-600 shrink-0" strokeWidth={3} />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {Boolean(chosen) && (
                        <div className="text-[11px] font-bold">
                          {isCorrect ? (
                            <span className="text-emerald-600 dark:text-emerald-400">✓ Chính xác!</span>
                          ) : (
                            <span className="text-rose-600 dark:text-rose-400">
                              ✕ Chưa đúng — Đáp án chuẩn là phương án {q.correctAnswer}
                            </span>
                          )}
                        </div>
                      )}

                      {revealAnswers && (q.explanation || q.script) && (
                        <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-800/60 text-xs text-slate-700 dark:text-slate-200 space-y-2">
                          {q.explanation && (
                            <div className="flex items-start gap-2">
                              <Lightbulb className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                              <div className="leading-relaxed kizuna-passage-html flex-1 min-w-0">
                                <span className="font-extrabold text-amber-800 dark:text-amber-300 mr-1">Giải thích:</span>
                                <span dangerouslySetInnerHTML={{ __html: q.explanation }} />
                              </div>
                            </div>
                          )}
                          {q.script && (
                            <div
                              className="kizuna-passage-html pt-2 border-t border-amber-200/70 dark:border-amber-800/50 text-slate-700 dark:text-slate-300 leading-relaxed"
                              dangerouslySetInnerHTML={{ __html: q.script }}
                            />
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
