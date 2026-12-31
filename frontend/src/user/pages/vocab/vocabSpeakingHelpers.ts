import { estimateFrameF0, normalizeF0Contour, computePitchDtwScore } from '../../services/acousticCoach';
import { normalizeJapaneseTextForSpeech } from '../../services/soundService';

export function katakanaToHiragana(input: string): string {
  return input.replace(/[\u30a1-\u30f6]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60));
}

export function normalizeJpForCompare(raw: string): string {
  return katakanaToHiragana(raw || '')
    .replace(/[\s、。！？「」『』（）()・.,!?〜~ー\-]/g, '')
    .trim();
}

function levenshtein(a: string, b: string): number {
  const n = a.length;
  const m = b.length;
  if (n === 0) return m;
  if (m === 0) return n;
  const dp: number[] = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= m; j++) {
      const tmp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = tmp;
    }
  }
  return dp[m];
}

export function computeTranscriptSimilarity(spoken: string, targetTerm: string, targetReading: string): number {
  const normSpoken = normalizeJpForCompare(spoken);
  if (!normSpoken) return 0;

  const candidates = [normalizeJpForCompare(targetTerm), normalizeJpForCompare(targetReading)].filter(Boolean);
  if (candidates.length === 0) return 0;

  let best = 0;
  for (const target of candidates) {
    if (normSpoken === target) return 100;
    const maxLen = Math.max(normSpoken.length, target.length);
    const dist = levenshtein(normSpoken, target);
    const score = Math.round(Math.max(0, 1 - dist / maxLen) * 100);
    if (score > best) best = score;
  }
  return best;
}

/**
 * Extract normalized F0 contour directly from the saved backend TTS audio (/api/v1/tts/ja)
 * so learners compare their live microphone pitch curve against the actual VOICEVOX reference voice.
 */
export async function extractReferencePitchFromTts(
  rawText: string,
  speaker: 'female' | 'male' = 'female'
): Promise<number[]> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return [];
  const clean = normalizeJapaneseTextForSpeech(rawText).slice(0, 120);
  if (!clean) return [];

  try {
    const apiBase = ((import.meta as any).env?.VITE_API_BASE_URL || '').replace(/\/+$/, '');
    const res = await fetch(`${apiBase}/api/v1/tts/ja?text=${encodeURIComponent(clean)}&speaker=${speaker}`, {
      signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) return [];
    const buf = await res.arrayBuffer();
    if (!buf || buf.byteLength < 200) return [];

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return [];
    const ctx = new AudioCtx();
    try {
      const decoded = await ctx.decodeAudioData(buf);
      const data = decoded.getChannelData(0);
      const frameSize = 1024;
      const hop = 512;
      const f0s: number[] = [];
      for (let i = 0; i + frameSize <= data.length; i += hop) {
        const frame = data.subarray(i, i + frameSize);
        const f0 = estimateFrameF0(frame, decoded.sampleRate);
        if (f0 !== null) f0s.push(f0);
      }
      return normalizeF0Contour(f0s, 32);
    } finally {
      void ctx.close();
    }
  } catch {
    return [];
  }
}

export interface SpeakingEvaluation {
  finalScore: number;
  passed: boolean;
  transcript: string;
  textScore: number | null;
  pitchScore: number | null;
  methodLabel: string;
  feedbackVi: string;
}

export function evaluatePronunciation(params: {
  transcript: string;
  targetTerm: string;
  targetReading: string;
  referenceCurve: number[];
  learnerCurve: number[];
}): SpeakingEvaluation {
  const { transcript, targetTerm, targetReading, referenceCurve, learnerCurve } = params;
  const hasTranscript = Boolean(transcript.trim());
  const hasPitch = referenceCurve.length >= 2 && learnerCurve.length >= 2;

  const textScore = hasTranscript ? computeTranscriptSimilarity(transcript, targetTerm, targetReading) : null;
  const pitchEval = hasPitch ? computePitchDtwScore(referenceCurve, learnerCurve) : null;
  const pitchScore = pitchEval ? pitchEval.score : null;

  let finalScore = 0;
  let methodLabel = 'Micro';
  if (textScore !== null && pitchScore !== null) {
    finalScore = Math.round(textScore * 0.7 + pitchScore * 0.3);
    methodLabel = 'Nhận diện tiếng Nhật (70%) + Cao độ giọng mẫu VOICEVOX (30%)';
  } else if (textScore !== null) {
    finalScore = textScore;
    methodLabel = 'Nhận diện tiếng Nhật (Web Speech ja-JP)';
  } else if (pitchScore !== null) {
    finalScore = pitchScore;
    methodLabel = 'So khớp cao độ F0 với giọng mẫu (DTW)';
  }

  const passed = finalScore >= 80;
  let feedbackVi: string;
  if (!hasTranscript && !hasPitch) {
    feedbackVi = 'Chưa thu được đủ âm thanh rõ ràng. Hãy nói gần micro hơn rồi thử lại.';
  } else if (passed) {
    feedbackVi = `Phát âm chuẩn (${finalScore}%)! Chuẩn bị chuyển sang thẻ tiếp theo.`;
  } else if (textScore !== null && textScore < 70) {
    feedbackVi = `Máy nghe thành 「${transcript.trim()}」, chưa khớp 「${targetReading || targetTerm}」. Hãy nghe lại giọng mẫu và đọc rõ từng mora.`;
  } else if (pitchScore !== null && pitchScore < 70) {
    feedbackVi = `Chữ đọc khá đúng nhưng cao độ còn lệch so với giọng mẫu (${pitchScore}%). Nhấn nhẹ đúng nhịp cao–thấp rồi thử lại.`;
  } else {
    feedbackVi = `Gần đạt rồi (${finalScore}% / cần 80%). Hãy nghe lại mẫu một lần rồi phát âm rõ ràng hơn.`;
  }

  return {
    finalScore,
    passed,
    transcript: transcript.trim(),
    textScore,
    pitchScore,
    methodLabel,
    feedbackVi
  };
}
