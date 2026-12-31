import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, HelpCircle, RotateCcw, Volume2 } from 'lucide-react';
import { FALSE_FRIENDS_DATA, type FalseFriendItem } from '../../data/falseFriendsData';
import { authService } from '../../services/authService';
import { fetchWithBackendJwt } from '../../services/backendFetch';
import { soundService } from '../../services/soundService';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export const FalseFriendsRadarPanel: React.FC = () => {
  const [items, setItems] = useState<FalseFriendItem[]>(FALSE_FRIENDS_DATA);
  const [mode, setMode] = useState<'CARDS' | 'QUIZ'>('CARDS');
  const [levelFilter, setLevelFilter] = useState<'ALL' | 'N5' | 'N4' | 'N3'>('ALL');
  const [quizIdx, setQuizIdx] = useState(0);
  const [chosen, setChosen] = useState<'TRAP' | 'TRUE' | null>(null);
  const [score, setScore] = useState(0);

  useEffect(() => {
    if (!authService.getCurrentUser()) return;
    let active = true;
    fetchWithBackendJwt(`${API_BASE_URL}/api/v1/lab/content?kind=FALSE_FRIEND`)
      .then(res => (res.ok ? res.json() : null))
      .then(env => {
        if (!active) return;
        if (Array.isArray(env?.data) && env.data.length > 0) {
          setItems(env.data as FalseFriendItem[]);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(
    () => items.filter(f => levelFilter === 'ALL' || f.level === levelFilter),
    [items, levelFilter]
  );

  const quizItem = items[quizIdx % items.length] || FALSE_FRIENDS_DATA[0];
  const swapOrder = quizIdx % 2 === 1;

  const handlePick = (kind: 'TRAP' | 'TRUE') => {
    if (chosen) return;
    setChosen(kind);
    if (kind === 'TRUE') setScore(s => s + 1);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="inline-flex rounded-xl bg-white dark:bg-slate-900 p-1 border border-slate-200 dark:border-slate-700 gap-1">
          <button
            type="button"
            onClick={() => setMode('CARDS')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${mode === 'CARDS' ? 'bg-rose-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}
          >
            Xem {items.length} cặp từ dễ nhầm
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('QUIZ');
              setChosen(null);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${mode === 'QUIZ' ? 'bg-rose-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}
          >
            Thử thách né bẫy nhanh
          </button>
        </div>
        {mode === 'CARDS' && (
          <div className="flex gap-1.5">
            {(['ALL', 'N5', 'N4', 'N3'] as const).map(l => (
              <button
                key={l}
                type="button"
                onClick={() => setLevelFilter(l)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                  levelFilter === l ? 'bg-slate-900 dark:bg-rose-600 text-white border-transparent' : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {l === 'ALL' ? 'Tất cả' : l}
              </button>
            ))}
          </div>
        )}
      </div>

      {mode === 'CARDS' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map(item => (
            <div key={item.id} className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xl font-black text-slate-900 dark:text-white font-jp-serif">
                    {item.word} <span className="text-xs font-normal text-slate-500">({item.reading})</span>
                  </div>
                  <div className="text-[10px] font-black text-amber-700 dark:text-amber-400">Hán Việt: {item.sinoVi} · {item.level}</div>
                </div>
                <button
                  type="button"
                  onClick={() => void soundService.speakJapanese(item.word)}
                  aria-label={`Nghe ${item.word}`}
                  className="p-2 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900">
                  <div className="text-[10px] font-extrabold text-rose-700 dark:text-rose-400 flex items-center gap-1">
                    <AlertTriangle className="w-3 h-3" /> Hiểu nhầm
                  </div>
                  <div className="mt-0.5 text-slate-800 dark:text-slate-200">{item.vietnameseTrap}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
                  <div className="text-[10px] font-extrabold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Nghĩa đúng
                  </div>
                  <div className="mt-0.5 font-semibold text-slate-900 dark:text-white">{item.trueMeaningVi}</div>
                </div>
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400 bg-stone-50 dark:bg-slate-800/50 rounded-xl p-2.5">
                <b className="font-jp-serif text-slate-800 dark:text-slate-200">{item.exampleJp}</b> — {item.exampleVi}
                <div className="mt-1 italic">Mẹo: {item.tipVi}</div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5 text-center">
          <div className="text-xs font-bold text-slate-500 flex items-center justify-center gap-2">
            <HelpCircle className="w-4 h-4 text-rose-600" />
            <span>Câu {quizIdx + 1} · Điểm né bẫy: <b className="text-rose-600">{score}</b></span>
          </div>
          <div>
            <div className="text-3xl font-black text-slate-900 dark:text-white font-jp-serif">{quizItem.word}</div>
            <div className="text-xs text-slate-500 mt-1">{quizItem.reading} · Hán Việt: {quizItem.sinoVi}</div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl mx-auto">
            {(swapOrder ? ['TRUE', 'TRAP'] : ['TRAP', 'TRUE']).map(kind => {
              const label = kind === 'TRUE' ? quizItem.trueMeaningVi : quizItem.vietnameseTrap;
              const isPicked = chosen === kind;
              const stateCls = !chosen
                ? 'border-slate-200 dark:border-slate-700 hover:border-rose-400'
                : kind === 'TRUE'
                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30'
                  : isPicked
                    ? 'border-rose-500 bg-rose-50 dark:bg-rose-950/30'
                    : 'border-slate-200 opacity-50';
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => handlePick(kind as 'TRAP' | 'TRUE')}
                  className={`p-4 rounded-2xl border-2 text-sm font-bold cursor-pointer transition-colors ${stateCls}`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          {chosen && (
            <div className="space-y-3 text-xs">
              <div className={`font-bold ${chosen === 'TRUE' ? 'text-emerald-700' : 'text-rose-700'}`}>
                {chosen === 'TRUE' ? 'Né bẫy chuẩn xác!' : `Dính bẫy Hán–Việt rồi! Nghĩa đúng là: ${quizItem.trueMeaningVi}`}
              </div>
              <div className="text-slate-600 dark:text-slate-400">{quizItem.tipVi}</div>
              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setQuizIdx(i => i + 1);
                    setChosen(null);
                  }}
                  className="px-5 py-2 rounded-xl bg-rose-600 text-white font-bold cursor-pointer"
                >
                  Câu tiếp theo
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQuizIdx(0);
                    setScore(0);
                    setChosen(null);
                  }}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 font-bold flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Chơi lại
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
