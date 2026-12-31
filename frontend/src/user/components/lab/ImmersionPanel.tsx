import React, { useEffect, useState } from 'react';
import { BookmarkPlus, Camera, Check, Sparkles } from 'lucide-react';
import { authService } from '../../services/authService';
import { fetchWithBackendJwt, formatBackendErrorMessage } from '../../services/backendFetch';

interface AnnotatedToken {
  surface: string;
  baseForm: string;
  pos: string;
  reading: string;
  bucket: 'KNOWN' | 'I_PLUS_ONE' | 'ADVANCED' | 'FUNCTIONAL';
  vocabId: string;
  level: string;
  meaningVi: string;
}

interface ImmersionResult {
  learnerLevel: string;
  tokens: AnnotatedToken[];
  knownCount: number;
  iPlusOneCount: number;
  advancedCount: number;
}

const SAMPLES = [
  { id: 'menu', label: 'Thực đơn quán ăn', text: '本日の定食は味噌汁とご飯が付きます。大盛りは無料です。お水はセルフサービスです。' },
  { id: 'station', label: 'Biển báo ga tàu', text: '次の電車は新宿行きです。黄色い線の内側でお待ちください。出口は右側です。' },
  { id: 'snack', label: 'Nhãn bao bì bánh', text: '賞味期限は箱の裏に書いてあります。冷蔵庫に保存してください。' },
  { id: 'office', label: 'Thông báo văn phòng', text: '明日の会議は三階の会議室で行います。資料を事前に確認してください。' }
];

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export const ImmersionPanel: React.FC = () => {
  const [samples, setSamples] = useState<Array<{ id: string; label: string; text: string }>>(SAMPLES);
  const [text, setText] = useState(SAMPLES[1].text);
  const [learnerLevel, setLearnerLevel] = useState('N5');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [ocrNote, setOcrNote] = useState<string | null>(null);
  const [result, setResult] = useState<ImmersionResult | null>(null);
  const [selectedToken, setSelectedToken] = useState<AnnotatedToken | null>(null);
  const [savedWords, setSavedWords] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!authService.getCurrentUser()) return;
    let active = true;
    fetchWithBackendJwt(`${API_BASE_URL}/api/v1/lab/content?kind=READING_SAMPLE`)
      .then(res => (res.ok ? res.json() : null))
      .then(env => {
        if (!active) return;
        if (Array.isArray(env?.data) && env.data.length > 0) {
          setSamples(
            env.data.map((d: any) => ({
              id: String(d.id),
              label: String(d.title || 'Mẫu đọc thực tế'),
              text: String(d.text || '')
            }))
          );
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImagePreview(URL.createObjectURL(file));
    setOcrNote(null);

    // Attempt browser-native TextDetector API when available; otherwise be transparent & let user paste text.
    const win = window as unknown as { TextDetector?: new () => { detect: (img: ImageBitmap) => Promise<Array<{ rawValue: string }>> } };
    if (win.TextDetector) {
      try {
        const bitmap = await createImageBitmap(file);
        const detector = new win.TextDetector();
        const detected = await detector.detect(bitmap);
        const joined = detected.map(d => d.rawValue).join(' ').trim();
        if (joined) {
          setText(joined);
          setOcrNote('Đã tự động đọc chữ tiếng Nhật từ ảnh!');
          return;
        }
      } catch {
        // Fall through to honest manual note
      }
    }
    setOcrNote('Ảnh đã tải lên để bạn xem đối chiếu. Nếu trình duyệt chưa tự đọc được chữ trên ảnh, bạn dán nhanh dòng chữ vào ô bên dưới rồi bấm "Tách từ & Xem nghĩa" (chữ viết dọc hiện chưa hỗ trợ).');
  };

  const handleAnalyze = async () => {
    if (!text.trim()) return;
    setBusy(true);
    setErrorMsg(null);
    setSelectedToken(null);
    try {
      const res = await fetchWithBackendJwt(`${API_BASE_URL}/api/v1/immersion/analyze`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text.trim(), learnerLevel })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const env = await res.json();
      setResult(env?.data || null);
    } catch (err) {
      setErrorMsg(
        formatBackendErrorMessage(
          err,
          'Phiên xác thực máy chủ (Backend JWT) đã hết hạn hoặc chưa được tạo. Vui lòng đăng xuất và đăng nhập lại để tách từ bằng Kuromoji.',
          'phân tích văn bản tiếng Nhật'
        )
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSaveWord = async (tok: AnnotatedToken) => {
    const key = tok.vocabId || tok.baseForm;
    setErrorMsg(null);
    try {
      const res = await fetchWithBackendJwt(`${API_BASE_URL}/api/v1/immersion/save-word`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vocabId: tok.vocabId, surface: tok.baseForm })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setSavedWords(prev => new Set(prev).add(key));
    } catch (err) {
      setErrorMsg(
        formatBackendErrorMessage(
          err,
          'Phiên xác thực máy chủ (Backend JWT) đã hết hạn. Vui lòng đăng xuất và đăng nhập lại để lưu từ vựng.',
          'lưu từ vựng'
        )
      );
    }
  };

  const bucketStyle = (b: AnnotatedToken['bucket']) => {
    if (b === 'KNOWN') return 'bg-emerald-100 text-emerald-900 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-700';
    if (b === 'I_PLUS_ONE') return 'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700';
    if (b === 'ADVANCED') return 'bg-slate-200 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600';
    return 'bg-transparent text-slate-500 border-transparent';
  };

  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4">
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2 font-jp-serif">
            <Camera className="w-5 h-5 text-rose-600" />
            Đọc chữ Nhật thực tế
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Chụp thực đơn, biển ga, bao bì Nhật hoặc dán đoạn văn ngắn — app tự tách từng từ và tô màu để bạn biết từ nào đã nhớ, từ nào vừa sức nên học trước.
          </p>
        </div>
        <select
          value={learnerLevel}
          onChange={e => setLearnerLevel(e.target.value)}
          className="h-9 py-1 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold leading-tight self-start shrink-0"
        >
          {['N5', 'N4', 'N3', 'N2', 'N1'].map(lvl => (
            <option key={lvl} value={lvl}>Trình độ: {lvl}</option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <label className="px-3.5 py-2 rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
          <Camera className="w-4 h-4" /> Tải ảnh thực đơn / biển báo
          <input type="file" accept="image/*" onChange={e => void handleImageUpload(e)} className="hidden" />
        </label>
        {samples.map(s => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              setText(s.text);
              setOcrNote(null);
            }}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:border-teal-400 cursor-pointer"
          >
            {s.label}
          </button>
        ))}
      </div>

      {imagePreview && (
        <div className="flex flex-col sm:flex-row gap-3 items-start p-3 rounded-xl bg-stone-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
          <img src={imagePreview} alt="Preview" className="w-32 h-24 object-cover rounded-lg border border-slate-200" />
          {ocrNote && <p className="text-xs text-slate-600 dark:text-slate-300">{ocrNote}</p>}
        </div>
      )}

      <textarea
        rows={3}
        value={text}
        onChange={e => setText(e.target.value)}
        placeholder="Nhập hoặc dán chữ Nhật (ngang)..."
        className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-jp-sans"
      />

      <div className="flex justify-end">
        <button
          type="button"
          disabled={busy || !text.trim()}
          onClick={() => void handleAnalyze()}
          className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-slate-400 text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
        >
          <Sparkles className="w-4 h-4" />
          {busy ? 'Đang tách từng từ...' : 'Tách từ & Xem nghĩa'}
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">{errorMsg}</div>
      )}

      {result && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 text-xs font-bold">
            <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">Đã nhớ: {result.knownCount}</span>
            <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">Vừa sức nên học: {result.iPlusOneCount}</span>
            <span className="px-2.5 py-1 rounded-full bg-slate-200 text-slate-700">Khó hơn / Chưa học: {result.advancedCount}</span>
          </div>

          <div className="p-4 rounded-2xl bg-stone-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-wrap gap-1.5 leading-loose">
            {result.tokens.map((t, i) => (
              <button
                key={`${t.surface}_${i}`}
                type="button"
                disabled={t.bucket === 'FUNCTIONAL'}
                onClick={() => setSelectedToken(t)}
                className={`px-2 py-0.5 rounded-lg border text-sm font-bold font-jp-serif transition-transform ${
                  t.bucket === 'FUNCTIONAL' ? 'cursor-default' : 'cursor-pointer hover:scale-105'
                } ${bucketStyle(t.bucket)}`}
              >
                {t.surface}
              </button>
            ))}
          </div>

          {selectedToken && (
            <div className="p-4 rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/25 flex items-center justify-between flex-wrap gap-3 text-xs">
              <div className="space-y-0.5">
                <div className="text-base font-black text-slate-900 dark:text-white font-jp-serif">
                  {selectedToken.surface} ({selectedToken.baseForm})
                  {selectedToken.reading && <span className="text-xs font-normal text-slate-600 ml-2">[{selectedToken.reading}]</span>}
                </div>
                <div className="text-slate-700 dark:text-slate-300">
                  {selectedToken.meaningVi || 'Chưa có nghĩa ngắn trong từ điển cơ bản.'}
                  {selectedToken.level && <span className="ml-2 px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 border font-bold text-[10px]">{selectedToken.level}</span>}
                </div>
              </div>
              <button
                type="button"
                disabled={savedWords.has(selectedToken.vocabId || selectedToken.baseForm)}
                onClick={() => void handleSaveWord(selectedToken)}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:bg-emerald-700 text-white font-bold flex items-center gap-1.5 cursor-pointer"
              >
                {savedWords.has(selectedToken.vocabId || selectedToken.baseForm) ? (
                  <><Check className="w-4 h-4" /> Đã lưu ôn sau</>
                ) : (
                  <><BookmarkPlus className="w-4 h-4" /> Lưu để ôn sau</>
                )}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
