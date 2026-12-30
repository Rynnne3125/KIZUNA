/**
 * Pure TypeScript offline Kanji stroke grader backed by local KanjiVG path geometry.
 * Parses SVG path commands (M/L/H/V/C/S/Q) with no DOM dependency, resamples strokes to
 * N=32 equidistant points, normalizes into KanjiVG 109x109 space, and scores each stroke
 * using Dynamic Time Warping (DTW) + cosine direction similarity + start-anchor distance.
 */
export interface Point2D {
  x: number;
  y: number;
}

export interface StrokeGradeResult {
  passed: boolean;
  expectedIndex: number;
  detectedClosestIndex: number;
  wrongOrder: boolean;
  reversedDirection: boolean;
  dtwDistance: number;
  directionCosine: number;
  score: number; // 0..100
  hintVi: string;
}

export interface StrokeHabitSummary {
  totalAttempts: number;
  passedCount: number;
  wrongOrderCount: number;
  reversedCount: number;
  shapeErrorCount: number;
  weakKanji: Record<string, number>;
}

const RESAMPLE_N = 32;
const VIEWBOX_SIZE = 109;
const HABIT_STORAGE_KEY = 'kizuna_kanji_stroke_habits';

function sampleCubicBezier(p0: Point2D, p1: Point2D, p2: Point2D, p3: Point2D, steps = 8): Point2D[] {
  const pts: Point2D[] = [];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    pts.push({
      x: mt * mt * mt * p0.x + 3 * mt * mt * t * p1.x + 3 * mt * t * t * p2.x + t * t * t * p3.x,
      y: mt * mt * mt * p0.y + 3 * mt * mt * t * p1.y + 3 * mt * t * t * p2.y + t * t * t * p3.y
    });
  }
  return pts;
}

function sampleQuadBezier(p0: Point2D, p1: Point2D, p2: Point2D, steps = 8): Point2D[] {
  const pts: Point2D[] = [];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    pts.push({
      x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
      y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y
    });
  }
  return pts;
}

export function parseSvgPathPoints(d: string): Point2D[] {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:[eE][-+]?\d+)?/g);
  if (!tokens) return [];

  const points: Point2D[] = [];
  let i = 0;
  let cmd = '';
  let cur: Point2D = { x: 0, y: 0 };
  let lastCtrl: Point2D | null = null;

  const nextNum = () => parseFloat(tokens[i++]);
  const isCmd = (tok: string | undefined) => Boolean(tok && /^[a-zA-Z]$/.test(tok));

  while (i < tokens.length) {
    if (isCmd(tokens[i])) {
      cmd = tokens[i++];
    }
    switch (cmd) {
      case 'M':
      case 'm': {
        const x = nextNum() + (cmd === 'm' ? cur.x : 0);
        const y = nextNum() + (cmd === 'm' ? cur.y : 0);
        cur = { x, y };
        points.push(cur);
        cmd = cmd === 'M' ? 'L' : 'l';
        lastCtrl = null;
        break;
      }
      case 'L':
      case 'l': {
        cur = { x: nextNum() + (cmd === 'l' ? cur.x : 0), y: nextNum() + (cmd === 'l' ? cur.y : 0) };
        points.push(cur);
        lastCtrl = null;
        break;
      }
      case 'H':
      case 'h': {
        cur = { x: nextNum() + (cmd === 'h' ? cur.x : 0), y: cur.y };
        points.push(cur);
        lastCtrl = null;
        break;
      }
      case 'V':
      case 'v': {
        cur = { x: cur.x, y: nextNum() + (cmd === 'v' ? cur.y : 0) };
        points.push(cur);
        lastCtrl = null;
        break;
      }
      case 'C':
      case 'c': {
        const rel = cmd === 'c';
        const p1 = { x: nextNum() + (rel ? cur.x : 0), y: nextNum() + (rel ? cur.y : 0) };
        const p2 = { x: nextNum() + (rel ? cur.x : 0), y: nextNum() + (rel ? cur.y : 0) };
        const p3 = { x: nextNum() + (rel ? cur.x : 0), y: nextNum() + (rel ? cur.y : 0) };
        points.push(...sampleCubicBezier(cur, p1, p2, p3));
        lastCtrl = p2;
        cur = p3;
        break;
      }
      case 'S':
      case 's': {
        const rel = cmd === 's';
        const p1 = lastCtrl ? { x: 2 * cur.x - lastCtrl.x, y: 2 * cur.y - lastCtrl.y } : cur;
        const p2 = { x: nextNum() + (rel ? cur.x : 0), y: nextNum() + (rel ? cur.y : 0) };
        const p3 = { x: nextNum() + (rel ? cur.x : 0), y: nextNum() + (rel ? cur.y : 0) };
        points.push(...sampleCubicBezier(cur, p1, p2, p3));
        lastCtrl = p2;
        cur = p3;
        break;
      }
      case 'Q':
      case 'q': {
        const rel = cmd === 'q';
        const p1 = { x: nextNum() + (rel ? cur.x : 0), y: nextNum() + (rel ? cur.y : 0) };
        const p2 = { x: nextNum() + (rel ? cur.x : 0), y: nextNum() + (rel ? cur.y : 0) };
        points.push(...sampleQuadBezier(cur, p1, p2));
        lastCtrl = p1;
        cur = p2;
        break;
      }
      default:
        i++;
        break;
    }
  }
  return points;
}

function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function resamplePoints(raw: Point2D[], count = RESAMPLE_N): Point2D[] {
  if (raw.length === 0) return [];
  if (raw.length === 1) return Array.from({ length: count }, () => ({ ...raw[0] }));

  let totalLen = 0;
  for (let i = 1; i < raw.length; i++) totalLen += dist(raw[i - 1], raw[i]);
  if (totalLen < 1e-4) return Array.from({ length: count }, () => ({ ...raw[0] }));

  const step = totalLen / (count - 1);
  const out: Point2D[] = [{ ...raw[0] }];
  let accum = 0;
  let prev = { ...raw[0] };
  let idx = 1;

  while (idx < raw.length && out.length < count) {
    const curr = raw[idx];
    const segLen = dist(prev, curr);
    if (accum + segLen >= step && segLen > 1e-6) {
      const ratio = (step - accum) / segLen;
      const interp = {
        x: prev.x + ratio * (curr.x - prev.x),
        y: prev.y + ratio * (curr.y - prev.y)
      };
      out.push(interp);
      prev = interp;
      accum = 0;
    } else {
      accum += segLen;
      prev = curr;
      idx++;
    }
  }
  while (out.length < count) out.push({ ...raw[raw.length - 1] });
  return out;
}

export function dtwDistance(a: Point2D[], b: Point2D[]): number {
  const n = a.length;
  const m = b.length;
  if (n === 0 || m === 0) return Infinity;
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(Infinity));
  dp[0][0] = 0;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = dist(a[i - 1], b[j - 1]);
      dp[i][j] = cost + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[n][m] / Math.max(n, m);
}

function overallDirectionCosine(a: Point2D[], b: Point2D[]): number {
  if (a.length < 2 || b.length < 2) return 1;
  const vax = a[a.length - 1].x - a[0].x;
  const vay = a[a.length - 1].y - a[0].y;
  const vbx = b[b.length - 1].x - b[0].x;
  const vby = b[b.length - 1].y - b[0].y;
  const magA = Math.hypot(vax, vay);
  const magB = Math.hypot(vbx, vby);
  if (magA < 1e-3 || magB < 1e-3) return 0;
  return (vax * vbx + vay * vby) / (magA * magB);
}

function scaleCanvasToViewBox(stroke: Point2D[], canvasSize: number): Point2D[] {
  const scale = VIEWBOX_SIZE / Math.max(1, canvasSize);
  return stroke.map(p => ({ x: p.x * scale, y: p.y * scale }));
}

function describeStrokeDirection(pts: Point2D[]): string {
  if (pts.length < 2) return 'theo đúng vị trí';
  const dx = pts[pts.length - 1].x - pts[0].x;
  const dy = pts[pts.length - 1].y - pts[0].y;
  if (Math.abs(dx) > Math.abs(dy) * 1.4) {
    return dx >= 0 ? 'từ trái sang phải' : 'từ phải sang trái';
  }
  if (Math.abs(dy) > Math.abs(dx) * 1.4) {
    return dy >= 0 ? 'từ trên xuống dưới' : 'từ dưới lên trên';
  }
  if (dx >= 0 && dy >= 0) return 'chéo xuống sang phải';
  if (dx < 0 && dy >= 0) return 'phẩy xuống sang trái';
  return 'hất lên theo nét mẫu';
}

export function gradeStroke(
  learnerRaw: Point2D[],
  targetPathsD: string[],
  expectedIndex: number,
  canvasSize = 260
): StrokeGradeResult {
  const learnerScaled = resamplePoints(scaleCanvasToViewBox(learnerRaw, canvasSize));
  const targets = targetPathsD.map(d => resamplePoints(parseSvgPathPoints(d)));

  const expected = targets[expectedIndex];
  if (!expected || expected.length === 0 || learnerScaled.length === 0) {
    return {
      passed: false,
      expectedIndex,
      detectedClosestIndex: expectedIndex,
      wrongOrder: false,
      reversedDirection: false,
      dtwDistance: 999,
      directionCosine: 0,
      score: 0,
      hintVi: 'Chưa có dữ liệu nét mẫu để chấm.'
    };
  }

  const dtwExpected = dtwDistance(learnerScaled, expected);
  const cosExpected = overallDirectionCosine(learnerScaled, expected);
  const startGap = dist(learnerScaled[0], expected[0]);

  // Check if learner drew a different stroke index significantly closer (wrong stroke order)
  let closestIdx = expectedIndex;
  let closestDtw = dtwExpected;
  for (let i = 0; i < targets.length; i++) {
    if (i === expectedIndex || targets[i].length === 0) continue;
    const d = dtwDistance(learnerScaled, targets[i]);
    if (d < closestDtw) {
      closestDtw = d;
      closestIdx = i;
    }
  }

  const reversedDirection = cosExpected < -0.35;
  const wrongOrder =
    closestIdx !== expectedIndex &&
    closestDtw < 18 &&
    closestDtw + 5 < dtwExpected;

  const passed = !reversedDirection && !wrongOrder && dtwExpected <= 21 && startGap <= 34;
  const score = Math.max(
    0,
    Math.min(100, Math.round(100 - dtwExpected * 2.2 - (reversedDirection ? 35 : 0) - (wrongOrder ? 25 : 0)))
  );

  let hintVi: string;
  if (passed) {
    hintVi = `Chuẩn nét ${expectedIndex + 1}! (${score}/100)`;
  } else if (reversedDirection) {
    hintVi = `Nét ${expectedIndex + 1} bị vẽ ngược hướng — thử vẽ ${describeStrokeDirection(expected)}.`;
  } else if (wrongOrder) {
    hintVi = `Sai thứ tự nét: bạn vừa vẽ giống nét ${closestIdx + 1}, hãy vẽ nét ${expectedIndex + 1} trước.`;
  } else if (startGap > 34) {
    hintVi = `Điểm đặt bút nét ${expectedIndex + 1} còn lệch vị trí mẫu — thử quan sát thứ tự nét.`;
  } else {
    hintVi = `Hình dáng nét ${expectedIndex + 1} chưa khớp (sai số ${dtwExpected.toFixed(1)}) — vẽ ${describeStrokeDirection(expected)}.`;
  }

  return {
    passed,
    expectedIndex,
    detectedClosestIndex: closestIdx,
    wrongOrder,
    reversedDirection,
    dtwDistance: Number(dtwExpected.toFixed(2)),
    directionCosine: Number(cosExpected.toFixed(2)),
    score,
    hintVi
  };
}

export function recordStrokeHabit(kanji: string, result: StrokeGradeResult): void {
  try {
    const raw = localStorage.getItem(HABIT_STORAGE_KEY);
    const data: StrokeHabitSummary = raw
      ? JSON.parse(raw)
      : { totalAttempts: 0, passedCount: 0, wrongOrderCount: 0, reversedCount: 0, shapeErrorCount: 0, weakKanji: {} };
    data.totalAttempts++;
    if (result.passed) {
      data.passedCount++;
    } else {
      if (result.wrongOrder) data.wrongOrderCount++;
      else if (result.reversedDirection) data.reversedCount++;
      else data.shapeErrorCount++;
      data.weakKanji[kanji] = (data.weakKanji[kanji] ?? 0) + 1;
    }
    localStorage.setItem(HABIT_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Non-fatal in restricted storage environments
  }
}
