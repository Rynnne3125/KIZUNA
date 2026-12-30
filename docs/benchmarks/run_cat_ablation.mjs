import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const repoRoot = path.resolve(import.meta.dirname, '..', '..');
const frontendDir = path.join(repoRoot, 'frontend');
const require = createRequire(path.join(frontendDir, 'package.json'));
const esbuild = require('esbuild');

const tmpOut = path.join(os.tmpdir(), `kizuna_cat_ablation_${Date.now()}.cjs`);

esbuild.buildSync({
  entryPoints: [path.join(frontendDir, 'src/user/services/placementCatEngine.ts')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  outfile: tmpOut
});

const bankTmp = path.join(os.tmpdir(), `kizuna_bank_${Date.now()}.cjs`);
esbuild.buildSync({
  entryPoints: [path.join(frontendDir, 'src/user/data/placementQuestionBank.ts')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  outfile: bankTmp
});

const cat = require(tmpOut);
const bank = require(bankTmp);

fs.unlinkSync(tmpOut);
fs.unlinkSync(bankTmp);

// Deterministic Mulberry32 PRNG
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry32(20261230);
const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'];
const set1 = bank.DIAGNOSTIC_QUESTION_SETS[0].questions;
const fullPool = [...set1, ...bank.ADVANCED_PLACEMENT_QUESTIONS];

function levelIndex(lvl) {
  return LEVELS.indexOf(lvl);
}

// Simulate 200 learners spanning theta in [-2.5, +2.5]
const NUM_LEARNERS = 200;
const learners = Array.from({ length: NUM_LEARNERS }, (_, i) => ({
  id: i,
  trueTheta: -2.5 + (5.0 * i) / (NUM_LEARNERS - 1)
}));

function runStaticTierStop(trueTheta) {
  // Mirrors legacy fixed-tier progression: 4 items per level (N5 -> N4 -> N3 -> N2 -> N1), pass >= 75% (3/4)
  let asked = 0;
  let assigned = 'N5';
  for (const lvl of LEVELS) {
    const items = fullPool.filter(q => q.level === lvl).slice(0, 4);
    if (items.length === 0) break;
    let correct = 0;
    for (const q of items) {
      asked++;
      const p = cat.irtProbability(trueTheta, cat.deriveItemParams(q));
      if (rng() < p) correct++;
    }
    if (correct / items.length >= 0.75) {
      const idx = levelIndex(lvl);
      assigned = LEVELS[Math.min(LEVELS.length - 1, idx + 1)];
    } else {
      assigned = lvl;
      break;
    }
  }
  return { asked, assigned };
}

function runCatIrt(trueTheta, minQ = 6, maxQ = 15, targetSe = 0.45) {
  const responses = [];
  let state = cat.computeCatState(responses);
  while (!cat.shouldStopCat(state, minQ, maxQ, targetSe)) {
    const next = cat.selectNextAdaptiveQuestion(fullPool, state);
    if (!next) break;
    const params = cat.deriveItemParams(next);
    const p = cat.irtProbability(trueTheta, params);
    const correct = rng() < p;
    responses.push({
      questionId: next.id,
      level: next.level,
      category: next.category,
      correct,
      params
    });
    state = cat.computeCatState(responses);
  }
  return {
    asked: responses.length,
    theta: state.theta,
    se: state.se,
    assigned: cat.mapThetaToJlptLevel(state.theta)
  };
}

let staticAsked = 0, staticExact = 0, staticWithin1 = 0;
let catAsked = 0, catExact = 0, catWithin1 = 0, catMae = 0, catSeSum = 0;

for (const learner of learners) {
  const trueLvl = cat.mapThetaToJlptLevel(learner.trueTheta);
  const s = runStaticTierStop(learner.trueTheta);
  staticAsked += s.asked;
  const sDiff = Math.abs(levelIndex(s.assigned) - levelIndex(trueLvl));
  if (sDiff === 0) staticExact++;
  if (sDiff <= 1) staticWithin1++;

  const c = runCatIrt(learner.trueTheta, 6, 15, 0.45);
  catAsked += c.asked;
  catMae += Math.abs(c.theta - learner.trueTheta);
  catSeSum += c.se;
  const cDiff = Math.abs(levelIndex(c.assigned) - levelIndex(trueLvl));
  if (cDiff === 0) catExact++;
  if (cDiff <= 1) catWithin1++;
}

// Re-run Static full 20-item fixed test for upper-bound comparison
let fullAsked = 0, fullExact = 0, fullWithin1 = 0, fullMae = 0;
for (const learner of learners) {
  const trueLvl = cat.mapThetaToJlptLevel(learner.trueTheta);
  const responses = fullPool.map(q => {
    const params = cat.deriveItemParams(q);
    const p = cat.irtProbability(learner.trueTheta, params);
    return {
      questionId: q.id,
      level: q.level,
      category: q.category,
      correct: rng() < p,
      params
    };
  });
  const st = cat.computeCatState(responses);
  const predLvl = cat.mapThetaToJlptLevel(st.theta);
  fullAsked += responses.length;
  fullMae += Math.abs(st.theta - learner.trueTheta);
  const d = Math.abs(levelIndex(predLvl) - levelIndex(trueLvl));
  if (d === 0) fullExact++;
  if (d <= 1) fullWithin1++;
}

console.log(JSON.stringify({
  learners: NUM_LEARNERS,
  itemPoolSize: fullPool.length,
  seed: 20261230,
  staticTierStop: {
    avgQuestions: Number((staticAsked / NUM_LEARNERS).toFixed(2)),
    exactLevelAccuracyPct: Number(((staticExact / NUM_LEARNERS) * 100).toFixed(1)),
    within1LevelAccuracyPct: Number(((staticWithin1 / NUM_LEARNERS) * 100).toFixed(1)),
    thetaMae: null
  },
  catIrt2pl: {
    avgQuestions: Number((catAsked / NUM_LEARNERS).toFixed(2)),
    exactLevelAccuracyPct: Number(((catExact / NUM_LEARNERS) * 100).toFixed(1)),
    within1LevelAccuracyPct: Number(((catWithin1 / NUM_LEARNERS) * 100).toFixed(1)),
    thetaMae: Number((catMae / NUM_LEARNERS).toFixed(3)),
    avgFinalSe: Number((catSeSum / NUM_LEARNERS).toFixed(3))
  },
  fullPoolEapUpperBound: {
    avgQuestions: Number((fullAsked / NUM_LEARNERS).toFixed(2)),
    exactLevelAccuracyPct: Number(((fullExact / NUM_LEARNERS) * 100).toFixed(1)),
    within1LevelAccuracyPct: Number(((fullWithin1 / NUM_LEARNERS) * 100).toFixed(1)),
    thetaMae: Number((fullMae / NUM_LEARNERS).toFixed(3))
  }
}, null, 2));
