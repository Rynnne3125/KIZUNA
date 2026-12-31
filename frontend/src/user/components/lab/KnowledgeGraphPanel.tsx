import React, { useEffect, useState } from 'react';
import { BookmarkPlus, Check, Network, RefreshCw, Sparkles, Volume2 } from 'lucide-react';
import { fetchWithBackendJwt, formatBackendErrorMessage } from '../../services/backendFetch';
import { useSavedCards } from '../../hooks/useSavedCards';
import { soundService } from '../../services/soundService';

interface RelatedVocabDetail {
  id: string;
  term: string;
  reading: string;
  sinoVietnamese: string;
  meaningVi: string;
  level: string;
  exampleJp: string;
  exampleVi: string;
}

interface GraphPriorityNode {
  itemId: string;
  kanji: string;
  sinoVietnamese: string;
  meaningVi: string;
  onyomi?: string;
  kunyomi?: string;
  level: string;
  vocabCount: number;
  milestoneCount: number;
  sampleVocab: string[];
  relatedVocabDetails: RelatedVocabDetail[];
  milestoneTitles: string[];
  retrievabilityPct: number;
  memoryState: string;
  impactScore: number;
  reasonVi: string;
}

interface GraphPayload {
  totalGraphKanjiNodes: number;
  totalCurriculumVocab: number;
  trackedSrsCount: number;
  recommendedMinutes: number;
  totalVocabCoveredByTop: number;
  priorityNodes: GraphPriorityNode[];
}

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export const KnowledgeGraphPanel: React.FC = () => {
  const savedCards = useSavedCards();
  const [data, setData] = useState<GraphPayload | null>(null);
  const [selected, setSelected] = useState<GraphPriorityNode | null>(null);
  const [activeVocab, setActiveVocab] = useState<RelatedVocabDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadGraph = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetchWithBackendJwt(`${API_BASE_URL}/api/v1/knowledge-graph/priority?limit=8`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const env = await res.json();
      setData(env?.data || null);
      if (env?.data?.priorityNodes?.length > 0) {
        const first = env.data.priorityNodes[0] as GraphPriorityNode;
        setSelected(first);
        setActiveVocab(first.relatedVocabDetails?.[0] || null);
      }
    } catch (err) {
      setErrorMsg(
        formatBackendErrorMessage(
          err,
          'Phiên xác thực máy chủ (Backend JWT) đã hết hạn hoặc chưa được tạo. Vui lòng đăng xuất và đăng nhập lại để xem gợi ý học chữ Hán.',
          'gợi ý học chữ Hán'
        )
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadGraph();
  }, []);

  const handleSaveVocab = async (v: RelatedVocabDetail) => {
    setErrorMsg(null);
    const ok = await savedCards.toggleSave({
      itemId: v.id,
      itemType: 'VOCABULARY',
      source: 'KNOWLEDGE_GRAPH',
      title: v.term,
      subtitle: v.reading || v.sinoVietnamese || '',
      meaningVi: v.meaningVi || '',
      exampleJp: v.exampleJp || '',
      exampleVi: v.exampleVi || '',
      level: v.level || ''
    });
    if (!ok && savedCards.error) {
      setErrorMsg(savedCards.error);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2 font-jp-serif">
              <Network className="w-5 h-5 text-rose-600" />
              Sơ đồ Kanji liên quan ("Học 10 phút hiệu quả nhất")
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Chọn 1 chữ Hán trọng tâm để xem ngay âm đọc, nghĩa, các từ vựng ghép kèm cách đọc và bài học liên quan. Dữ liệu lấy trực tiếp từ giáo trình thật.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadGraph()}
            className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Gợi ý lại
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">{errorMsg}</div>
        )}

        {loading ? (
          <div className="py-10 text-center text-xs text-slate-500">Đang tổng hợp các chữ Hán nên ưu tiên nhất...</div>
        ) : data && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center text-xs">
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800">
                <div className="text-xl font-black text-rose-700 dark:text-rose-400">{data.recommendedMinutes} phút</div>
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Thời gian gợi ý</div>
              </div>
              <div className="p-3 rounded-xl bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800">
                <div className="text-xl font-black text-teal-700 dark:text-teal-400">{data.totalVocabCoveredByTop}</div>
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Từ vựng mở rộng</div>
              </div>
              <div className="p-3 rounded-xl bg-stone-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <div className="text-xl font-black text-slate-900 dark:text-white">{data.totalGraphKanjiNodes.toLocaleString()}</div>
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Chữ Hán trong kho</div>
              </div>
              <div className="p-3 rounded-xl bg-stone-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                <div className="text-xl font-black text-slate-900 dark:text-white">{data.trackedSrsCount}</div>
                <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">Thẻ bạn đang ôn</div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Interactive Kanji -> Vocab map */}
              <div className="lg:col-span-5 rounded-2xl bg-stone-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 flex flex-col gap-3">
                {selected && (
                  <>
                    <div className="flex items-start justify-between gap-2 text-xs">
                      <div>
                        <div className="font-black text-base text-slate-900 dark:text-white font-jp-serif">
                          {selected.kanji} · {selected.sinoVietnamese || selected.meaningVi} ({selected.level})
                        </div>
                        <div className="text-slate-600 dark:text-slate-400">
                          Nghĩa: <b>{selected.meaningVi}</b>
                        </div>
                        {(selected.onyomi || selected.kunyomi) && (
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {selected.onyomi ? `Âm On: ${selected.onyomi}` : ''}{selected.onyomi && selected.kunyomi ? ' • ' : ''}{selected.kunyomi ? `Âm Kun: ${selected.kunyomi}` : ''}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void soundService.speakJapanese(selected.kanji)}
                        aria-label="Nghe chữ Hán"
                        className="p-2 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 cursor-pointer shrink-0"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>

                    <svg viewBox="0 0 320 210" className="w-full h-[195px]">
                      {(selected.relatedVocabDetails || []).slice(0, 4).map((v, idx) => {
                        const y = 32 + idx * 48;
                        const isPicked = activeVocab?.id === v.id;
                        return (
                          <g
                            key={v.id || v.term}
                            className="cursor-pointer"
                            onClick={() => setActiveVocab(v)}
                          >
                            <line x1="86" y1="105" x2="176" y2={y} stroke={isPicked ? '#e11d48' : '#94a3b8'} strokeWidth={isPicked ? '2.5' : '1.5'} strokeDasharray="4 3" />
                            <rect x="176" y={y - 18} width="136" height="36" rx="10" fill={isPicked ? '#e11d48' : '#0f766e'} fillOpacity={isPicked ? '0.16' : '0.10'} stroke={isPicked ? '#e11d48' : '#0d9488'} />
                            <text x="244" y={y - 1} textAnchor="middle" fontSize="13" fontWeight="800" fill={isPicked ? '#be123c' : '#0f766e'}>{v.term}</text>
                            <text x="244" y={y + 12} textAnchor="middle" fontSize="9.5" fill="#64748b">{v.reading || v.meaningVi}</text>
                          </g>
                        );
                      })}
                      <circle cx="54" cy="105" r="34" fill="#e11d48" />
                      <text x="54" y="114" textAnchor="middle" fontSize="29" fontWeight="900" fill="#fff">{selected.kanji}</text>
                      <text x="54" y="158" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#e11d48">
                        Mức nhớ: {selected.retrievabilityPct}%
                      </text>
                    </svg>
                    <p className="text-[11px] text-slate-500 text-center">
                      Bấm vào từng nhánh từ vựng bên phải để xem nghĩa và cách đọc chi tiết.
                    </p>
                  </>
                )}
              </div>

              {/* Priority Kanji List */}
              <div className="lg:col-span-7 space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {data.priorityNodes.map((n, idx) => {
                  const active = selected?.itemId === n.itemId;
                  return (
                    <button
                      key={n.itemId}
                      type="button"
                      onClick={() => {
                        setSelected(n);
                        setActiveVocab(n.relatedVocabDetails?.[0] || null);
                      }}
                      className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                        active
                          ? 'bg-rose-50/70 dark:bg-rose-950/30 border-rose-400 dark:border-rose-700'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-rose-300'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="w-10 h-10 rounded-xl bg-rose-600 text-white font-black text-xl flex items-center justify-center shrink-0 font-jp-serif">
                          {n.kanji}
                        </span>
                        <div className="min-w-0">
                          <div className="font-extrabold text-xs text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                            <span>#{idx + 1} · {n.sinoVietnamese || n.meaningVi}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">{n.level}</span>
                            {n.memoryState === 'URGENT_LAPSE' && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-600 text-white">Cần ôn ngay</span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">{n.reasonVi}</div>
                        </div>
                      </div>
                      <span className="text-[11px] font-black text-rose-700 dark:text-rose-400 shrink-0 flex items-center gap-1" title="Độ ưu tiên ôn tập">
                        <Sparkles className="w-3 h-3" /> {n.impactScore}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Rich Related Vocabulary Explorer */}
            {selected && selected.relatedVocabDetails && selected.relatedVocabDetails.length > 0 && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-stone-50/70 dark:bg-slate-950/60 p-4 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div className="text-xs font-extrabold text-slate-800 dark:text-slate-200">
                    Từ vựng ghép phổ biến với chữ 「{selected.kanji}」 ({selected.relatedVocabDetails.length} từ tiêu biểu / tổng {selected.vocabCount} từ)
                  </div>
                  {selected.milestoneTitles && selected.milestoneTitles.length > 0 && (
                    <div className="text-[11px] text-slate-500">
                      Xuất hiện trong: {selected.milestoneTitles.slice(0, 2).join(' • ')}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {selected.relatedVocabDetails.map(v => {
                    const isSaved = savedCards.isSaved(v.id);
                    const isBusy = savedCards.busyIds.has(v.id);
                    const isFocus = activeVocab?.id === v.id;
                    return (
                      <div
                        key={v.id || v.term}
                        onClick={() => setActiveVocab(v)}
                        className={`p-3 rounded-xl border text-xs space-y-1.5 cursor-pointer transition-colors ${
                          isFocus
                            ? 'bg-white dark:bg-slate-900 border-rose-400 dark:border-rose-600 shadow-2xs'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-teal-400'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-black text-base text-slate-900 dark:text-white font-jp-serif">
                              {v.term}
                            </div>
                            <div className="text-[11px] text-teal-700 dark:text-teal-400 font-semibold">
                              {v.reading}{v.sinoVietnamese ? ` · ${v.sinoVietnamese}` : ''}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-bold">{v.level}</span>
                            <button
                              type="button"
                              onClick={e => {
                                e.stopPropagation();
                                void soundService.speakJapanese(v.term);
                              }}
                              aria-label={`Nghe ${v.term}`}
                              className="p-1.5 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 cursor-pointer"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        <div className="text-slate-700 dark:text-slate-300 font-medium">{v.meaningVi}</div>
                        {v.exampleJp && (
                          <div className="text-[11px] text-slate-500 border-t border-slate-100 dark:border-slate-800 pt-1">
                            <div className="font-jp-sans">{v.exampleJp}</div>
                            {v.exampleVi && <div className="italic">{v.exampleVi}</div>}
                          </div>
                        )}
                        <div className="pt-1 flex justify-end">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={e => {
                              e.stopPropagation();
                              void handleSaveVocab(v);
                            }}
                            title={isSaved ? 'Đã lưu vào mục Ôn tập trên Trang chủ — bấm để bỏ lưu' : 'Lưu vào mục Ôn tập trên Trang chủ'}
                            className={`px-2.5 py-1 rounded-lg text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer disabled:opacity-60 ${
                              isSaved ? 'bg-emerald-700 hover:bg-emerald-800' : 'bg-teal-600 hover:bg-teal-700'
                            }`}
                          >
                            {isSaved ? <><Check className="w-3 h-3" /> Đã lưu ôn sau</> : <><BookmarkPlus className="w-3 h-3" /> Lưu để ôn sau</>}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
