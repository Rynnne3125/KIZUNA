import React, { useEffect, useRef } from 'react';
import { ArrowRight, CheckCircle2, Mic, MicOff, RotateCcw, Volume2 } from 'lucide-react';
import { SakuraFallingBackground } from '../../components/SakuraFallingBackground';
import { SaveToSrsButton } from '../../components/SaveToSrsButton';
import { VocabularyItem } from '../../types/kizuna';
import { isCardFailed, type SavedSrsCard } from '../../services/savedCardsService';
import { VocabShuffleToggle } from './VocabShuffleToggle';
import type { SpeakingEvaluation } from './vocabSpeakingHelpers';

interface VocabSpeakingViewProps {
  isShuffle: boolean;
  slideDirection: 'next' | 'prev';
  unitWordCount: number;
  studyList: VocabularyItem[];
  activeIndex: number;
  currentItem?: VocabularyItem;
  speaker: 'female' | 'male';
  playingSample: boolean;
  recording: boolean;
  liveTranscript: string;
  referenceCurve: number[];
  learnerCurve: number[] | null;
  evaluation: SpeakingEvaluation | null;
  micError: string | null;
  passedCount: number;
  skippedCount: number;
  finished: boolean;
  savedMap: Map<string, SavedSrsCard>;
  busyIds: Set<string>;
  onToggleSave: (item: VocabularyItem) => void;
  onSetSpeaker: (s: 'female' | 'male') => void;
  onPlaySample: (overrideSpeaker?: 'female' | 'male', rate?: number) => void;
  onStartRecording: () => void;
  onStopRecording: () => void;
  onNext: (markSkipped?: boolean) => void;
  onSetShuffle: (shuffle: boolean) => void;
  onReshuffle: () => void;
  onRestartUnpassed: () => void;
  onRestartAll: () => void;
}

export const VocabSpeakingView: React.FC<VocabSpeakingViewProps> = ({
  isShuffle,
  slideDirection,
  unitWordCount,
  studyList,
  activeIndex,
  currentItem,
  speaker,
  playingSample,
  recording,
  liveTranscript,
  referenceCurve,
  learnerCurve,
  evaluation,
  micError,
  passedCount,
  skippedCount,
  finished,
  savedMap,
  busyIds,
  onToggleSave,
  onSetSpeaker,
  onPlaySample,
  onStartRecording,
  onStopRecording,
  onNext,
  onSetShuffle,
  onReshuffle,
  onRestartUnpassed,
  onRestartAll
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      const y = (h / 4) * i;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const toY = (st: number) => h / 2 - (st / 6) * (h * 0.42);
    const toX = (idx: number, len: number) => 20 + (idx / Math.max(1, len - 1)) * (w - 40);

    if (referenceCurve.length >= 2) {
      ctx.strokeStyle = '#0d9488';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      referenceCurve.forEach((v, i) => {
        const x = toX(i, referenceCurve.length);
        const y = toY(v);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }

    if (learnerCurve && learnerCurve.length >= 2) {
      ctx.strokeStyle = '#be123c';
      ctx.lineWidth = 2.8;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      learnerCurve.forEach((v, i) => {
        const x = toX(i, learnerCurve.length);
        const y = toY(v);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }, [referenceCurve, learnerCurve, currentItem?.id]);

  const unpassedCount = Math.max(0, unitWordCount - passedCount);

  return (
    <div>
      {!finished && currentItem ? (
        <div style={{ maxWidth: 660, margin: '0 auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, fontSize: 13, color: '#78716c', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span style={{ fontWeight: 600 }}>Thẻ {activeIndex + 1} / {studyList.length}</span>
              <VocabShuffleToggle
                isShuffle={isShuffle}
                onSetShuffle={onSetShuffle}
                onReshuffle={onReshuffle}
                orderedTitle="Theo thứ tự bài học"
                shuffleTitle="Ngẫu nhiên"
                reshuffleTitle="Bấm để xáo trộn lại"
                paddingX={9}
              />
            </div>
            <div>
              Đạt ≥80%: <strong style={{ color: '#059669' }}>{passedCount}</strong> | Bỏ qua: <strong style={{ color: '#78716c' }}>{skippedCount}</strong>
            </div>
          </div>

          <div style={{ width: '100%', height: 4, background: '#e7e3da', borderRadius: 2, marginBottom: 16, overflow: 'hidden' }}>
            <div style={{
              width: `${((activeIndex + 1) / Math.max(1, studyList.length)) * 100}%`,
              height: '100%',
              background: '#be123c',
              transition: 'width 0.2s ease'
            }} />
          </div>

          <div
            key={currentItem.id}
            style={{
              background: 'linear-gradient(150deg, #ffffff 0%, #fdfbf7 100%)',
              borderRadius: 20,
              border: '1.5px solid #e7dfd5',
              padding: '32px 24px',
              textAlign: 'center',
              position: 'relative',
              boxShadow: '0 12px 30px -4px rgba(44, 30, 20, 0.06)',
              overflow: 'hidden',
              animation: `${slideDirection === 'next' ? 'cardSlideInNext' : 'cardSlideInPrev'} 0.32s cubic-bezier(0.22, 1, 0.36, 1) both`
            }}
          >
            <SakuraFallingBackground />

            <span style={{
              position: 'absolute',
              top: 16,
              left: 16,
              fontSize: 11,
              fontWeight: 900,
              color: '#be123c',
              background: 'rgba(255, 241, 242, 0.95)',
              border: '1px solid #fecdd3',
              padding: '2px 8px',
              borderRadius: 4,
              fontFamily: 'serif',
              zIndex: 2
            }}>
              5 · 発音 (LUYỆN PHÁT ÂM)
            </span>

            <div style={{ position: 'absolute', top: 16, right: 16, zIndex: 2 }}>
              <SaveToSrsButton
                saved={savedMap.has(currentItem.id)}
                isUnlearned={savedMap.get(currentItem.id) ? isCardFailed(savedMap.get(currentItem.id)!) : false}
                busy={busyIds.has(currentItem.id)}
                onClick={() => onToggleSave(currentItem)}
              />
            </div>

            <div style={{ position: 'relative', zIndex: 2, marginTop: 16 }}>
              <div style={{
                fontSize: 42,
                fontWeight: 900,
                color: '#1c2536',
                fontFamily: "'Hiragino Mincho ProN', 'Yu Mincho', serif",
                lineHeight: 1.2
              }}>
                {currentItem.term}
              </div>
              <div style={{ fontSize: 19, fontWeight: 700, color: '#0f766e', marginTop: 4 }}>
                {currentItem.reading}
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#9c2a2a', marginTop: 4 }}>
                {currentItem.vietnameseMeaning}
              </div>

              {/* Controls: sample voice & gender */}
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, marginTop: 16, flexWrap: 'wrap' }}>
                <div style={{ display: 'inline-flex', background: '#f1ede6', borderRadius: 16, padding: 2, border: '1px solid #e2ddd5' }}>
                  {(['female', 'male'] as const).map(s => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        onSetSpeaker(s);
                        onPlaySample(s);
                      }}
                      style={{
                        padding: '3px 10px',
                        borderRadius: 14,
                        border: 'none',
                        fontSize: 11,
                        fontWeight: 700,
                        cursor: 'pointer',
                        background: speaker === s ? '#be123c' : 'transparent',
                        color: speaker === s ? '#ffffff' : '#78716c'
                      }}
                    >
                      {s === 'female' ? 'Nữ' : 'Nam'}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => onPlaySample()}
                  disabled={playingSample}
                  style={{
                    padding: '6px 14px',
                    borderRadius: 18,
                    border: '1px solid #99f6e4',
                    background: '#f0fdfa',
                    color: '#0f766e',
                    fontSize: 12,
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5
                  }}
                >
                  <Volume2 size={14} />
                  <span>{playingSample ? 'Đang phát...' : 'Nghe giọng mẫu'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onPlaySample(undefined, 0.7)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: 18,
                    border: '1px solid #d6d3d1',
                    background: '#ffffff',
                    color: '#57534e',
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  Nghe chậm (0.7×)
                </button>
              </div>

              {/* Pitch comparison canvas */}
              <div style={{
                marginTop: 16,
                background: '#fafaf9',
                border: '1px solid #e7e5e4',
                borderRadius: 14,
                padding: '10px 12px'
              }}>
                <canvas ref={canvasRef} width={560} height={130} style={{ width: '100%', height: 120, display: 'block' }} />
                <div style={{ display: 'flex', justifyContent: 'center', gap: 16, fontSize: 11, fontWeight: 700, color: '#64748b', marginTop: 4 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <span style={{ width: 16, height: 3, background: '#0d9488', borderRadius: 2, display: 'inline-block' }} />
                    {referenceCurve.length >= 2 ? 'Cao độ giọng mẫu VOICEVOX' : 'Đang nạp giọng mẫu...'}
                  </span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <span style={{ width: 16, height: 0, borderBottom: '2px dashed #be123c', display: 'inline-block' }} />
                    Giọng đọc của bạn
                  </span>
                </div>
              </div>

              {/* Record CTA */}
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  onClick={() => (recording ? onStopRecording() : onStartRecording())}
                  style={{
                    padding: '11px 24px',
                    borderRadius: 999,
                    border: 'none',
                    background: recording ? '#dc2626' : '#be123c',
                    color: '#ffffff',
                    fontSize: 14,
                    fontWeight: 800,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    boxShadow: '0 6px 18px rgba(190, 18, 60, 0.25)'
                  }}
                >
                  {recording ? <MicOff size={17} /> : <Mic size={17} />}
                  <span>{recording ? 'Dừng & Chấm điểm' : 'Bắt đầu đọc lại'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => onNext(true)}
                  style={{
                    padding: '10px 16px',
                    borderRadius: 10,
                    border: '1px solid #d6d3d1',
                    background: '#ffffff',
                    color: '#57534e',
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5
                  }}
                >
                  <span>Bỏ qua</span>
                  <ArrowRight size={14} />
                </button>
              </div>

              {recording && (
                <div style={{ marginTop: 10, fontSize: 12.5, color: '#be123c', fontWeight: 700 }}>
                  Đang nghe... {liveTranscript ? `「${liveTranscript}」` : 'hãy đọc rõ từ vựng rồi bấm "Dừng & Chấm điểm".'}
                </div>
              )}

              {micError && (
                <div style={{
                  marginTop: 12,
                  padding: '10px 12px',
                  borderRadius: 10,
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  color: '#b91c1c',
                  fontSize: 12.5,
                  fontWeight: 700
                }}>
                  {micError}
                </div>
              )}

              {evaluation && (
                <div style={{
                  marginTop: 14,
                  padding: '14px 16px',
                  borderRadius: 14,
                  textAlign: 'left',
                  background: evaluation.passed ? '#f0fdf4' : '#fffbeb',
                  border: `1.5px solid ${evaluation.passed ? '#86efac' : '#fde68a'}`
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <div style={{ fontSize: 16, fontWeight: 900, color: evaluation.passed ? '#047857' : '#92400e', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      {evaluation.passed && <CheckCircle2 size={18} />}
                      <span>Độ chuẩn: {evaluation.finalScore}% / Mục tiêu 80%</span>
                    </div>
                    {evaluation.passed && (
                      <button
                        type="button"
                        onClick={() => onNext(false)}
                        style={{
                          padding: '5px 12px',
                          borderRadius: 8,
                          background: '#059669',
                          color: '#ffffff',
                          border: 'none',
                          fontSize: 12,
                          fontWeight: 800,
                          cursor: 'pointer'
                        }}
                      >
                        Sang thẻ tiếp ngay →
                      </button>
                    )}
                  </div>

                  {/* Meter with 80% threshold line */}
                  <div style={{ position: 'relative', height: 8, background: '#e5e7eb', borderRadius: 4, marginTop: 10, overflow: 'visible' }}>
                    <div style={{
                      width: `${evaluation.finalScore}%`,
                      height: '100%',
                      borderRadius: 4,
                      background: evaluation.passed ? '#059669' : '#d97706',
                      transition: 'width 0.3s ease'
                    }} />
                    <div
                      title="Mốc đạt 80%"
                      style={{
                        position: 'absolute',
                        left: '80%',
                        top: -3,
                        bottom: -3,
                        width: 2,
                        background: '#1c2536'
                      }}
                    />
                  </div>

                  <p style={{ fontSize: 12.5, color: '#334155', fontWeight: 600, margin: '10px 0 4px 0' }}>
                    {evaluation.feedbackVi}
                  </p>
                  <div style={{ fontSize: 11, color: '#64748b', display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                    <span>Cách chấm: {evaluation.methodLabel}</span>
                    {evaluation.textScore !== null && <span>Khớp âm chữ: {evaluation.textScore}%</span>}
                    {evaluation.pitchScore !== null && <span>Khớp cao độ: {evaluation.pitchScore}%</span>}
                    {evaluation.transcript && <span>Máy nghe: 「{evaluation.transcript}」</span>}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div style={{
          maxWidth: 480,
          margin: '0 auto',
          background: '#ffffff',
          borderRadius: 14,
          border: '1px solid #ebe7df',
          padding: 32,
          textAlign: 'center',
          boxShadow: '0 4px 12px rgba(0,0,0,0.04)'
        }}>
          <div style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 44,
            height: 44,
            borderRadius: 22,
            background: '#fff1f2',
            color: '#be123c',
            fontSize: 22,
            marginBottom: 10
          }}>
            音
          </div>
          <h3 style={{ fontSize: 20, fontWeight: 800, color: '#1c2536', marginBottom: 6 }}>
            Hoàn thành bài luyện phát âm
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, margin: '20px 0' }}>
            <div style={{ background: '#f1f8f3', border: '1px solid #c6e2ce', borderRadius: 8, padding: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#2d6d4b' }}>ĐẠT ≥80%</div>
              <div style={{ fontSize: 26, fontWeight: 900, color: '#2d6d4b', marginTop: 4 }}>{passedCount}</div>
            </div>
            <div style={{ background: '#fdf2f0', border: '1px solid #f3d5d2', borderRadius: 8, padding: 14 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#c53d32' }}>CHƯA ĐẠT / BỎ QUA</div>
              <div style={{ fontSize: 26, fontWeight: 900, color: '#c53d32', marginTop: 4 }}>{unpassedCount}</div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {unpassedCount > 0 && (
              <button
                onClick={onRestartUnpassed}
                style={{
                  padding: '11px 0',
                  background: '#be123c',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: 8,
                  fontWeight: 700,
                  fontSize: 14,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8
                }}
              >
                <RotateCcw size={16} /> Luyện lại các từ chưa đạt ({unpassedCount} từ)
              </button>
            )}
            <button
              onClick={onRestartAll}
              style={{
                padding: '11px 0',
                background: '#1c2536',
                color: '#ffffff',
                border: 'none',
                borderRadius: 8,
                fontWeight: 700,
                fontSize: 14,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8
              }}
            >
              <RotateCcw size={16} /> Luyện lại tất cả ({unitWordCount} từ)
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
