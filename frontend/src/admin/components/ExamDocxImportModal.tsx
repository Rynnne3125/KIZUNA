import React, { useRef, useState } from 'react';
import {
  X,
  Upload,
  FileText,
  Headphones,
  Download,
  CheckCircle2,
  AlertCircle,
  Loader2,
  CloudUpload,
  Sparkles,
  BookOpen
} from 'lucide-react';
import type { JlptExam } from '../types/adminTypes';
import type { Exam } from '../../user/types/kizuna';
import { parseJlptExamDocxFile } from '../utils/examDocxParser';
import { adminService } from '../services/adminService';
import { Button } from '@/admin/components/ui/button';
import { Input } from '@/admin/components/ui/input';
import { Badge } from '@/admin/components/ui/badge';

interface ExamDocxImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExamCreated: (created: JlptExam, openDetailImmediately?: boolean) => void;
}

export const ExamDocxImportModal: React.FC<ExamDocxImportModalProps> = ({
  isOpen,
  onClose,
  onExamCreated
}) => {
  const [docxFileName, setDocxFileName] = useState<string>('');
  const [parsing, setParsing] = useState(false);
  const [parsedExam, setParsedExam] = useState<Exam | null>(null);
  const [parseWarnings, setParseWarnings] = useState<string[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);

  // Optional MP3 upload to Catbox.moe
  const [mp3File, setMp3File] = useState<File | null>(null);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [audioStatus, setAudioStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Save state
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const docxInputRef = useRef<HTMLInputElement | null>(null);
  const mp3InputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const resetAll = () => {
    setDocxFileName('');
    setParsedExam(null);
    setParseWarnings([]);
    setParseError(null);
    setMp3File(null);
    setAudioStatus(null);
    setSaveError(null);
  };

  const handleClose = () => {
    if (saving || uploadingAudio) return;
    resetAll();
    onClose();
  };

  const handleDocxSelected = async (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.docx')) {
      setParseError('Vui lòng chọn file Word định dạng .docx (Microsoft Word / Google Docs xuất .docx).');
      return;
    }
    setParsing(true);
    setParseError(null);
    setSaveError(null);
    setDocxFileName(file.name);
    try {
      const res = await parseJlptExamDocxFile(file);
      setParsedExam(res.exam);
      setParseWarnings(res.warnings);
    } catch (err: any) {
      setParsedExam(null);
      setParseWarnings([]);
      setParseError(err?.message || 'Không thể đọc file .docx này.');
    } finally {
      setParsing(false);
    }
  };

  const handleUploadMp3ToCatbox = async () => {
    if (!mp3File) return;
    setUploadingAudio(true);
    setAudioStatus(null);
    try {
      const res = await adminService.uploadExamAudioToCatbox(mp3File);
      if (res.ok) {
        setAudioStatus({
          type: 'success',
          text: 'Đã tải file nghe (.mp3) lên thành công và tự động gắn vào phần Nghe hiểu.'
        });
        setParsedExam(prev => {
          if (!prev) return prev;
          const updatedSets = (prev.questionSets || []).map(qs =>
            qs.part === 2 && !qs.audioUrl ? { ...qs, audioUrl: res.url } : qs
          );
          return { ...prev, audioUrl: res.url, questionSets: updatedSets };
        });
      } else {
        setAudioStatus({
          type: 'error',
          text: ('error' in res && res.error) || 'Không thể tải file nghe lên lúc này.'
        });
      }
    } catch (err: any) {
      setAudioStatus({
        type: 'error',
        text: err?.message || 'Lỗi kết nối khi tải file nghe lên.'
      });
    } finally {
      setUploadingAudio(false);
    }
  };

  const handleCreateExam = async (openAfterCreate = false) => {
    if (!parsedExam) return;
    if (!parsedExam.label?.trim()) {
      setSaveError('Vui lòng nhập tên đề thi.');
      return;
    }
    const sets = parsedExam.questionSets || [];
    const totalQ = sets.reduce((sum, s) => sum + (s.questions?.length || 0), 0);
    if (totalQ === 0) {
      setSaveError('File .docx chưa trích xuất được câu hỏi nào. Hãy kiểm tra lại định dạng theo template.');
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      let examToSave: Exam = { ...parsedExam };
      // Nếu người dùng đã chọn sẵn file .mp3 mà chưa bấm nút upload riêng, tự động upload lên Catbox.moe luôn
      if (mp3File && !examToSave.audioUrl) {
        setUploadingAudio(true);
        const uploadRes = await adminService.uploadExamAudioToCatbox(mp3File);
        setUploadingAudio(false);
        if (uploadRes.ok) {
          examToSave = {
            ...examToSave,
            audioUrl: uploadRes.url,
            questionSets: (examToSave.questionSets || []).map(qs =>
              qs.part === 2 && !qs.audioUrl ? { ...qs, audioUrl: uploadRes.url } : qs
            )
          };
        } else {
          const uploadErr = 'error' in uploadRes ? uploadRes.error : 'Không rõ nguyên nhân';
          setSaveError(`Tải file nghe (.mp3) thất bại: ${uploadErr}. Bạn có thể bỏ chọn file MP3 để lưu đề trước rồi bổ sung audio sau.`);
          setSaving(false);
          return;
        }
      }

      const saved = await adminService.saveExamDetail(examToSave.id, examToSave);
      onExamCreated(saved.exam, openAfterCreate);
      resetAll();
      onClose();
    } catch (err: any) {
      setSaveError(err?.message || 'Không thể lưu đề thi mới.');
    } finally {
      setSaving(false);
      setUploadingAudio(false);
    }
  };

  const totalQuestions = (parsedExam?.questionSets || []).reduce(
    (sum, s) => sum + (s.questions?.length || 0),
    0
  );
  const hasListeningSet = (parsedExam?.questionSets || []).some(s => s.part === 2);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-0 sm:p-4"
      onClick={handleClose}
    >
      <div
        className="relative w-full h-full sm:h-auto sm:max-h-[92vh] sm:max-w-3xl bg-white dark:bg-slate-900 sm:rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
      >
        {/* HEADER */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900 flex items-center justify-between gap-3 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <Badge className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold">
                NHẬP ĐỀ WORD (.DOCX)
              </Badge>
              <span className="text-[11px] text-slate-400">Hỗ trợ Furigana &amp; gạch chân trực tiếp từ Word</span>
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white mt-0.5">
              Tải lên đề thi JLPT (.docx)
            </h2>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleClose}
            className="rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* BODY */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* TẢI FILE TEMPLATE */}
          <div className="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/25 border border-indigo-200/80 dark:border-indigo-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-indigo-950 dark:text-indigo-200 space-y-0.5">
              <div className="font-extrabold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                File Word Template chuẩn KIZUNA
              </div>
              <div className="text-[11px] text-indigo-800/80 dark:text-indigo-300/80">
                Tải file template mẫu để soạn thảo đề thi đúng cấu trúc 4 phần (Từ vựng · Ngữ pháp · Đọc hiểu · Nghe hiểu).
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <a
                href="/templates/template_jlpt_exam.docx"
                download="template_jlpt_exam.docx"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors"
              >
                <Download className="w-3.5 h-3.5" /> Tải Template (.docx)
              </a>
            </div>
          </div>

          {/* BƯỚC 1: CHỌN FILE .DOCX */}
          <div className="space-y-2">
            <div className="text-xs font-extrabold text-slate-800 dark:text-white flex items-center gap-1.5">
              <span className="w-5 h-5 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center text-[11px]">
                1
              </span>
              Chọn file đề thi Word (.docx) *
            </div>

            <div
              onDragOver={e => e.preventDefault()}
              onDrop={e => {
                e.preventDefault();
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) void handleDocxSelected(dropped);
              }}
              onClick={() => docxInputRef.current?.click()}
              className="p-5 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-emerald-500 bg-slate-50/70 dark:bg-slate-800/40 text-center cursor-pointer transition-colors space-y-2"
            >
              <input
                ref={docxInputRef}
                type="file"
                accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                onChange={e => {
                  const f = e.target.files?.[0];
                  if (f) void handleDocxSelected(f);
                  e.target.value = '';
                }}
                className="hidden"
              />
              {parsing ? (
                <div className="flex items-center justify-center gap-2 text-emerald-600 text-xs font-bold">
                  <Loader2 className="w-4 h-4 animate-spin" /> Đang đọc &amp; phân tích cấu trúc file .docx...
                </div>
              ) : (
                <>
                  <Upload className="w-7 h-7 mx-auto text-emerald-600" />
                  <div className="text-xs sm:text-sm font-bold text-slate-800 dark:text-white">
                    {docxFileName
                      ? `Đã chọn: ${docxFileName} (nhấn để chọn file khác)`
                      : 'Kéo thả file .docx vào đây hoặc nhấn để chọn file'}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    Tự động nhận diện phần thi (Mondai), đoạn văn đọc hiểu, gạch chân trong Word, Furigana 漢字[かな], đáp án &amp; giải thích.
                  </div>
                </>
              )}
            </div>

            {parseError && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{parseError}</span>
              </div>
            )}
          </div>

          {/* BƯỚC 2: UPLOAD AUDIO MP3 (TÙY CHỌN) */}
          <div className="space-y-2.5 p-4 rounded-2xl border border-teal-200/80 dark:border-teal-800/60 bg-teal-50/40 dark:bg-teal-950/20">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="text-xs font-extrabold text-teal-900 dark:text-teal-200 flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-teal-600 text-white inline-flex items-center justify-center text-[11px]">
                  2
                </span>
                <Headphones className="w-3.5 h-3.5" />
                Tải file nghe (.mp3) cho phần Choukai
                <Badge className="bg-white/90 dark:bg-slate-900 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-700 text-[10px]">
                  Tùy chọn — bổ sung sau cũng được
                </Badge>
              </div>
            </div>

            <p className="text-[11px] text-slate-600 dark:text-slate-300">
              Chọn file <code className="font-mono">.mp3</code> để tải lên và gắn tự động vào phần nghe hiểu (Choukai), dán sẵn đường dẫn audio, hoặc bỏ trống để lưu đề trước rồi bổ sung sau.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                ref={mp3InputRef}
                type="file"
                accept=".mp3,.m4a,.wav,.ogg,audio/*"
                onChange={e => {
                  const f = e.target.files?.[0] || null;
                  setMp3File(f);
                  setAudioStatus(null);
                }}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => mp3InputRef.current?.click()}
                className="rounded-xl text-xs cursor-pointer h-9 bg-white dark:bg-slate-900"
              >
                <FileText className="w-3.5 h-3.5 mr-1.5 text-teal-600" />
                {mp3File ? `${mp3File.name} (${(mp3File.size / (1024 * 1024)).toFixed(2)} MB)` : 'Chọn file MP3 từ máy...'}
              </Button>

              {mp3File && (
                <Button
                  type="button"
                  size="sm"
                  disabled={uploadingAudio}
                  onClick={handleUploadMp3ToCatbox}
                  className="bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs cursor-pointer h-9 font-bold"
                >
                  {uploadingAudio ? (
                    <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  ) : (
                    <CloudUpload className="w-3.5 h-3.5 mr-1.5" />
                  )}
                  Tải file nghe lên ngay
                </Button>
              )}

              {mp3File && !uploadingAudio && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setMp3File(null);
                    setAudioStatus(null);
                  }}
                  className="text-slate-500 hover:text-rose-600 rounded-xl text-xs cursor-pointer h-9"
                >
                  Bỏ chọn
                </Button>
              )}
            </div>

            {audioStatus && (
              <div
                className={`p-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
                  audioStatus.type === 'success'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                    : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                }`}
              >
                {audioStatus.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" />
                )}
                <span className="break-all">{audioStatus.text}</span>
              </div>
            )}

            {parsedExam && (
              <div className="space-y-1.5">
                <Input
                  placeholder="Hoặc dán trực tiếp link Audio (.mp3) — có thể để trống"
                  value={parsedExam.audioUrl || ''}
                  onChange={e => {
                    const url = e.target.value;
                    setParsedExam(prev =>
                      prev
                        ? {
                            ...prev,
                            audioUrl: url,
                            questionSets: (prev.questionSets || []).map(qs =>
                              qs.part === 2 ? { ...qs, audioUrl: url || null } : qs
                            )
                          }
                        : prev
                    );
                  }}
                  className="rounded-xl bg-white dark:bg-slate-900 text-xs h-9"
                />
                {parsedExam.audioUrl && /^https?:\/\//i.test(parsedExam.audioUrl) && (
                  <audio src={parsedExam.audioUrl} controls preload="none" className="w-full h-9 outline-none" />
                )}
              </div>
            )}
          </div>

          {/* BƯỚC 3: XEM TRƯỚC KẾT QUẢ PHÂN TÍCH */}
          {parsedExam && (
            <div className="space-y-3 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="text-xs font-extrabold text-slate-800 dark:text-white flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center text-[11px]">
                    3
                  </span>
                  Kiểm tra thông tin &amp; câu hỏi đã trích xuất
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px]">
                    {(parsedExam.questionSets || []).length} phần thi
                  </Badge>
                  <Badge className="bg-indigo-50 text-indigo-700 border border-indigo-200 text-[10px]">
                    {totalQuestions} câu hỏi
                  </Badge>
                  {hasListeningSet && (
                    <Badge className="bg-teal-50 text-teal-700 border border-teal-200 text-[10px]">
                      Có phần Nghe hiểu
                    </Badge>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                <div className="sm:col-span-6 space-y-1">
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Tên đề thi *</label>
                  <Input
                    value={parsedExam.label || ''}
                    onChange={e => setParsedExam(prev => (prev ? { ...prev, label: e.target.value } : prev))}
                    className="rounded-xl text-xs h-9"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Cấp độ</label>
                  <select
                    value={parsedExam.level || 'N4'}
                    onChange={e => setParsedExam(prev => (prev ? { ...prev, level: e.target.value } : prev))}
                    className="h-9 w-full px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold"
                  >
                    <option value="N5">N5</option>
                    <option value="N4">N4</option>
                    <option value="N3">N3</option>
                    <option value="N2">N2</option>
                    <option value="N1">N1</option>
                  </select>
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Phút</label>
                  <Input
                    type="number"
                    min={5}
                    max={240}
                    value={parsedExam.durationMinutes || 105}
                    onChange={e =>
                      setParsedExam(prev => (prev ? { ...prev, durationMinutes: Number(e.target.value) || 60 } : prev))
                    }
                    className="rounded-xl text-xs h-9"
                  />
                </div>
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300">Năm</label>
                  <Input
                    type="number"
                    min={2010}
                    max={2035}
                    value={parsedExam.year ?? new Date().getFullYear()}
                    onChange={e =>
                      setParsedExam(prev => (prev ? { ...prev, year: Number(e.target.value) || 2025 } : prev))
                    }
                    className="rounded-xl text-xs h-9"
                  />
                </div>
              </div>

              {parseWarnings.length > 0 && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5" /> Lưu ý khi phân tích file:
                  </div>
                  <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
                    {parseWarnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Danh sách tóm tắt các phần thi trích xuất được */}
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {(parsedExam.questionSets || []).map((qs, idx) => (
                  <div
                    key={qs.id || idx}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="font-bold text-slate-800 dark:text-white flex items-center gap-1.5 min-w-0">
                        {qs.part === 2 ? (
                          <Headphones className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                        ) : (
                          <BookOpen className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                        )}
                        <span
                          className="kizuna-passage-html truncate"
                          dangerouslySetInnerHTML={{ __html: qs.title || `Phần ${idx + 1}` }}
                        />
                      </div>
                      <Badge className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] shrink-0">
                        {qs.questions.length} câu
                      </Badge>
                    </div>
                    {qs.questions.slice(0, 2).map((q, qIdx) => (
                      <div
                        key={q.id || qIdx}
                        className="text-[11px] text-slate-600 dark:text-slate-300 pl-5 flex items-center justify-between gap-2"
                      >
                        <span
                          className="kizuna-passage-html truncate"
                          dangerouslySetInnerHTML={{ __html: `Câu ${q.index}: ${q.question}` }}
                        />
                        <span className="text-emerald-700 dark:text-emerald-400 font-bold shrink-0">
                          Đáp án {q.correctAnswer}
                        </span>
                      </div>
                    ))}
                    {qs.questions.length > 2 && (
                      <div className="text-[10px] text-slate-400 pl-5">
                        + {qs.questions.length - 2} câu hỏi khác trong phần này...
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {saveError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{saveError}</span>
            </div>
          )}
        </div>

        {/* FOOTER */}
        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <Button type="button" variant="outline" size="sm" onClick={handleClose} className="rounded-xl text-xs cursor-pointer">
            Hủy
          </Button>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!parsedExam || totalQuestions === 0 || saving || uploadingAudio}
              onClick={() => handleCreateExam(false)}
              className="rounded-xl text-xs cursor-pointer"
            >
              Lưu vào kho đề
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={!parsedExam || totalQuestions === 0 || saving || uploadingAudio}
              onClick={() => handleCreateExam(true)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs cursor-pointer font-bold"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
              )}
              Tạo đề &amp; Mở xem bài làm ngay
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
