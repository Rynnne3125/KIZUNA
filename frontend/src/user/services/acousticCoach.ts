/**
 * Offline Vietnamese-L1 Pitch-Accent & F0 Acoustic Coach (#22).
 * Extracts pitch contour (F0 in Hz) directly in the browser via autocorrelation / YIN-style
 * difference function over Web Audio API AudioContext frames, normalizes into semitones
 * relative to speaker median, and scores alignment via DTW against canonical Japanese pitch curves.
 */

export interface PitchPairItem {
  id: string;
  word: string;
  reading: string;
  meaningVi: string;
  contrastWord: string;
  contrastMeaningVi: string;
  morae: string[];
  /** 0 = Low (L), 1 = High (H) per mora */
  pattern: number[];
  patternLabel: string;
  /** Target semitone offsets relative to baseline (normalized curve) */
  targetCurve: number[];
  vietnameseTrapVi: string;
}

export const PITCH_MINIMAL_PAIRS: PitchPairItem[] = [
  {
    id: 'obasan',
    word: 'おばさん',
    reading: 'o-ba-sa-n',
    meaningVi: 'Cô / bác gái',
    contrastWord: 'おばあさん',
    contrastMeaningVi: 'Bà (trường âm あ)',
    morae: ['お', 'ば', 'さ', 'ん'],
    pattern: [0, 1, 1, 1],
    patternLabel: 'L-H-H-H (Heiban)',
    targetCurve: [-2, 2.5, 2.3, 2.1],
    vietnameseTrapVi: 'Người Việt hay nhấn ngắn/dài giống nhau hoặc kéo dấu huyền ở âm cuối; chú ý giữ bằng cao từ mora thứ 2.'
  },
  {
    id: 'obaasan',
    word: 'おばあさん',
    reading: 'o-ba-a-sa-n',
    meaningVi: 'Bà cụ',
    contrastWord: 'おばさん',
    contrastMeaningVi: 'Cô / bác gái (âm ngắn)',
    morae: ['お', 'ば', 'あ', 'さ', 'ん'],
    pattern: [0, 1, 0, 0, 0],
    patternLabel: 'L-H-L-L-L (Nakadaka)',
    targetCurve: [-2.2, 3.2, -0.5, -1.8, -2.1],
    vietnameseTrapVi: 'Phải kéo trường âm 「ばあ」 gấp đôi độ dài của 「ば」 và hạ cao độ ngay sau 「ば」.'
  },
  {
    id: 'ame_rain',
    word: '雨 (あめ)',
    reading: 'a-me',
    meaningVi: 'Cơn mưa',
    contrastWord: '飴 (あめ)',
    contrastMeaningVi: 'Viên kẹo (L-H)',
    morae: ['あ', 'め'],
    pattern: [1, 0],
    patternLabel: 'H-L (Atamadaka)',
    targetCurve: [3.0, -2.2],
    vietnameseTrapVi: 'Đừng thêm thanh sắc/huyền gắt kiểu tiếng Việt; chỉ nâng nhẹ 「あ」 rồi thả rơi mượt xuống 「め」.'
  },
  {
    id: 'ame_candy',
    word: '飴 (あめ)',
    reading: 'a-me',
    meaningVi: 'Viên kẹo',
    contrastWord: '雨 (あめ)',
    contrastMeaningVi: 'Cơn mưa (H-L)',
    morae: ['あ', 'め'],
    pattern: [0, 1],
    patternLabel: 'L-H (Heiban)',
    targetCurve: [-2.0, 2.8],
    vietnameseTrapVi: 'Mở thấp ở 「あ」, nâng vừa ở 「め」 và không hạ xuống quá thấp ở trợ từ phía sau (あめが).'
  },
  {
    id: 'hashi_chop',
    word: '箸 (はし)',
    reading: 'ha-shi',
    meaningVi: 'Đôi đũa',
    contrastWord: '橋 (はし)',
    contrastMeaningVi: 'Cây cầu (L-H↓)',
    morae: ['は', 'し'],
    pattern: [1, 0],
    patternLabel: 'H-L (Atamadaka)',
    targetCurve: [3.1, -2.0],
    vietnameseTrapVi: 'Nhấn cao ngay từ 「は」 rồi hạ xuống ở 「し」. Tránh nhầm với cây cầu (L-H).'
  },
  {
    id: 'hashi_bridge',
    word: '橋 (はし)',
    reading: 'ha-shi',
    meaningVi: 'Cây cầu',
    contrastWord: '箸 (はし)',
    contrastMeaningVi: 'Đôi đũa (H-L)',
    morae: ['は', 'し'],
    pattern: [0, 1],
    patternLabel: 'L-H (Odaka)',
    targetCurve: [-2.1, 2.9],
    vietnameseTrapVi: 'Cao lên ở 「し」 nhưng khi đi kèm trợ từ 「が」 thì hạ xuống ngay (はし↑が↓).'
  },
  {
    id: 'kite',
    word: 'きて',
    reading: 'ki-te',
    meaningVi: 'Hãy đến (来て)',
    contrastWord: 'きって',
    contrastMeaningVi: 'Tem thư / cắt (âm ngắt っ)',
    morae: ['き', 'て'],
    pattern: [1, 0],
    patternLabel: 'H-L',
    targetCurve: [2.8, -1.8],
    vietnameseTrapVi: 'Nói liền mạch 2 nhịp đều nhau, không khựng nghỉ giữa 「き」 và 「て」.'
  },
  {
    id: 'kitte',
    word: 'きって',
    reading: 'ki-[っ]-te',
    meaningVi: 'Tem thư / hãy cắt (切手)',
    contrastWord: 'きて',
    contrastMeaningVi: 'Hãy đến',
    morae: ['き', 'っ', 'て'],
    pattern: [0, 0, 1],
    patternLabel: 'L-L-H (âm ngắt 1 nhịp)',
    targetCurve: [-2.0, -2.0, 2.6],
    vietnameseTrapVi: 'Âm ngắt 「っ」 bắt buộc chiếm đúng 1 phách im lặng trước khi bật 「て」.'
  },
  {
    id: 'byouin',
    word: '病院 (びょういん)',
    reading: 'byo-u-i-n',
    meaningVi: 'Bệnh viện',
    contrastWord: '美容院 (びよういん)',
    contrastMeaningVi: 'Tiệm làm tóc (5 mora)',
    morae: ['びょ', 'う', 'い', 'ん'],
    pattern: [0, 1, 1, 1],
    patternLabel: 'L-H-H-H (4 mora)',
    targetCurve: [-2.0, 2.4, 2.3, 2.0],
    vietnameseTrapVi: '「びょう」 là âm ghép + trường âm, đừng tách nhầm thành 「び・よ・う」 như 美容院.'
  },
  {
    id: 'biyouin',
    word: '美容院 (びよういん)',
    reading: 'bi-yo-u-i-n',
    meaningVi: 'Tiệm làm tóc',
    contrastWord: '病院 (びょういん)',
    contrastMeaningVi: 'Bệnh viện (4 mora)',
    morae: ['び', 'よ', 'う', 'い', 'ん'],
    pattern: [0, 1, 0, 0, 0],
    patternLabel: 'L-H-L-L-L (5 mora)',
    targetCurve: [-2.0, 3.0, -0.8, -1.6, -2.0],
    vietnameseTrapVi: 'Tách rõ 2 phách đầu 「び」「よ」, hạ cao độ ngay sau 「よ」 để người Nhật không nghe nhầm sang bệnh viện.'
  }
];

/**
 * Simplified YIN/autocorrelation F0 estimator on a single Float32 PCM frame.
 * Returns fundamental frequency in Hz (80..450 Hz) or null when unvoiced/silent.
 */
export function estimateFrameF0(frame: Float32Array, sampleRate: number): number | null {
  let rms = 0;
  for (let i = 0; i < frame.length; i++) rms += frame[i] * frame[i];
  rms = Math.sqrt(rms / frame.length);
  if (rms < 0.015) return null;

  const minLag = Math.floor(sampleRate / 450);
  const maxLag = Math.min(Math.floor(frame.length / 2), Math.floor(sampleRate / 80));
  if (maxLag <= minLag) return null;

  let bestLag = -1;
  let bestCorr = 0;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let corr = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < frame.length - lag; i++) {
      const a = frame[i];
      const b = frame[i + lag];
      corr += a * b;
      normA += a * a;
      normB += b * b;
    }
    const denom = Math.sqrt(normA * normB);
    const val = denom > 0 ? corr / denom : 0;
    if (val > bestCorr) {
      bestCorr = val;
      bestLag = lag;
    }
  }
  if (bestLag <= 0 || bestCorr < 0.55) return null;
  return sampleRate / bestLag;
}

/**
 * Converts a sequence of raw F0 frequencies (Hz) into normalized semitone offsets
 * around the median speaker pitch and resamples into `targetLen` evenly spaced points.
 */
export function normalizeF0Contour(f0HzValues: number[], targetLen = 32): number[] {
  const voiced = f0HzValues.filter(v => Number.isFinite(v) && v >= 75 && v <= 500);
  if (voiced.length < 3) return [];
  const sorted = [...voiced].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const semitones = voiced.map(hz => 12 * Math.log2(hz / median));

  const out: number[] = [];
  for (let i = 0; i < targetLen; i++) {
    const pos = (i / (targetLen - 1)) * (semitones.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.min(semitones.length - 1, lo + 1);
    const frac = pos - lo;
    const val = semitones[lo] * (1 - frac) + semitones[hi] * frac;
    out.push(Number(Math.max(-6, Math.min(6, val)).toFixed(2)));
  }
  return out;
}

export function resampleCurve(curve: number[], targetLen = 32): number[] {
  if (curve.length < 2) return Array(targetLen).fill(0);
  const out: number[] = [];
  for (let i = 0; i < targetLen; i++) {
    const pos = (i / (targetLen - 1)) * (curve.length - 1);
    const lo = Math.floor(pos);
    const hi = Math.min(curve.length - 1, lo + 1);
    const frac = pos - lo;
    out.push(Number((curve[lo] * (1 - frac) + curve[hi] * frac).toFixed(2)));
  }
  return out;
}

/**
 * Dynamic Time Warping distance mapped to a 0..100 pitch-alignment score.
 */
export function computePitchDtwScore(target: number[], learner: number[]): {
  score: number;
  meanAbsSemitoneError: number;
  feedbackVi: string;
} {
  if (target.length < 2 || learner.length < 2) {
    return { score: 0, meanAbsSemitoneError: 0, feedbackVi: 'Chưa thu được đủ âm hữu thanh. Hãy đọc to và rõ hơn gần micro.' };
  }
  const n = target.length;
  const m = learner.length;
  const dp: number[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill(Infinity));
  dp[0][0] = 0;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = Math.abs(target[i - 1] - learner[j - 1]);
      dp[i][j] = cost + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  const avgErr = dp[n][m] / Math.max(n, m);
  const score = Math.max(0, Math.min(100, Math.round(100 - avgErr * 18)));
  const feedbackVi = score >= 82
    ? 'Đường cong cao độ bám rất sát mẫu bản xứ! Không bị áp thanh điệu tiếng Việt.'
    : score >= 60
      ? 'Khá ổn! Chú ý giữ độ chênh cao–thấp (downstep) và độ dài mora ở phần giữa/cuối từ.'
      : 'Cao độ còn lệch rõ so với mẫu chuẩn. Hãy nghe lại 1–2 lần rồi giữ bằng cao trước khi thả rơi mượt.';
  return { score, meanAbsSemitoneError: Number(avgErr.toFixed(2)), feedbackVi };
}

/**
 * Generates realistic synthetic demo curves so judges/users without a microphone
 * can immediately inspect DTW overlay alignment vs Vietnamese-tone interference.
 */
export function buildSimulatedLearnerCurve(targetCurve: number[], variant: 'GOOD' | 'VN_TRAP'): number[] {
  const base = resampleCurve(targetCurve, 32);
  return base.map((val, idx) => {
    const t = idx / (base.length - 1);
    if (variant === 'GOOD') {
      return Number((val * 0.92 + Math.sin(t * Math.PI * 2) * 0.35).toFixed(2));
    }
    // Simulate Vietnamese flat/reversed tone interference
    return Number((-val * 0.7 + Math.sin(t * Math.PI * 4) * 1.1).toFixed(2));
  });
}
