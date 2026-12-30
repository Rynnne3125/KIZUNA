import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { test } from 'node:test';
import { build } from 'esbuild';
import 'fake-indexeddb/auto';

const directory = resolve('build/placement-tests');
await mkdir(directory, { recursive: true });
const bundle = resolve(directory, 'placement-test-bundle.mjs');
const { outputFiles } = await build({
  stdin: {
    contents: "export * from './src/user/services/placementService'; export * from './src/user/services/placementAssessmentApi'; export * from './src/user/services/placementStorage';",
    resolveDir: process.cwd()
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
  define: { 'import.meta.env.VITE_PLACEMENT_API_URL': 'undefined' },
  plugins: [{
    name: 'mock-firestore',
    setup(plugin) {
      plugin.onResolve({ filter: /^firebase\/firestore$|\/config\/firebase$/ }, ({ path }) => ({ path, namespace: 'mock' }));
      plugin.onLoad({ filter: /.*/, namespace: 'mock' }, ({ path }) => ({
        contents: path === 'firebase/firestore'
          ? 'export const { collection, doc, getDoc, getDocFromServer, getDocsFromServer, runTransaction } = globalThis.placementFirestoreMock;'
          : 'export const db = {};'
      }));
    }
  }]
});
await writeFile(bundle, outputFiles[0].text);

const documents = new Map();
const local = new Map();
let online = true;
let failFirestore = false;
const catalog = {
  stages: [
    { id: 'n5-1', orderIndex: 1, title: 'N5 chặng 1', jlptLevel: 'N5' },
    { id: 'n5-2', orderIndex: 2, title: 'N5 chặng 2', jlptLevel: 'N5' },
    { id: 'n4-1', orderIndex: 3, title: 'N4 chặng 1', jlptLevel: 'N4' },
    { id: 'n3-1', orderIndex: 4, title: 'N3 chặng 1', jlptLevel: 'N3' }
  ],
  milestones: [
    { id: 'lesson-1', stageId: 'n5-1', orderIndex: 1, title: 'Bài 1' },
    { id: 'lesson-5', stageId: 'n5-2', orderIndex: 1, title: 'Bài 5' },
    { id: 'lesson-6', stageId: 'n5-2', orderIndex: 2, title: 'Bài 6', canDoGoal: 'Hỏi nơi thực hiện hành động' },
    { id: 'lesson-26', stageId: 'n4-1', orderIndex: 1, title: 'Bài 26' },
    { id: 'lesson-51', stageId: 'n3-1', orderIndex: 1, title: 'Bài 51' }
  ]
};

Object.defineProperty(globalThis, 'navigator', { value: { get onLine() { return online; } } });
globalThis.localStorage = { getItem: key => local.get(key) ?? null, setItem: (key, value) => local.set(key, value) };
local.set('kizuna_backend_jwt', 'test.jwt.token');
globalThis.sessionStorage = { removeItem() {} };
globalThis.window = new EventTarget();
const snapshot = (id, data) => ({ id, data: () => data });
globalThis.placementFirestoreMock = {
  collection: (_db, name) => name,
  doc: (_db, name, id) => `${name}/${id}`,
  getDocsFromServer: async name => {
    if (failFirestore) throw new Error('Firestore unavailable');
    return { docs: catalog[name].map(item => snapshot(item.id, item)) };
  },
  getDocFromServer: async ref => snapshot(ref, documents.get(ref)),
  getDoc: async ref => snapshot(ref, documents.get(ref)),
  runTransaction: async (_db, run) => {
    if (failFirestore) throw new Error('Firestore unavailable');
    const writes = [];
    const merge = (ref, values) => writes.push(() => documents.set(ref, { ...documents.get(ref), ...values }));
    const result = await run({
      get: async ref => snapshot(ref, documents.get(ref)),
      update: merge,
      set: merge
    });
    writes.forEach(write => write());
    return result;
  }
};

const {
  placementService, placementStorage, getPlacementLearningLevel, getPlacementTarget,
  getPassedPlacementLevels, formatPlacementStageTitle, getRoadmapAccess, assessPlacement, comparePlacementVersions
} = await import(pathToFileURL(bundle));
const screening = { studyBackground: 'basic_alphabet', certificate: 'none', goal: 'hobby', weeklyHours: '3_to_7h' };
const questions = ['N5', 'N4'].flatMap(level => placementService.getQuestionsForLevel(level, 1).slice(0, 4));
const answers = Object.fromEntries(questions.filter(question => question.level === 'N5').map(question => [question.id, question.correctAnswer]));
const aiReply = (milestoneId, grades = '') => ({ ok: true, json: async () => ({ milestoneId, grades, confidence: 'MODERATE', model: 'gemini-mock', latencyMs: 25 }) });

test('primes catalog, sends anonymous summaries and accepts a middle lesson from the current level', async () => {
  globalThis.fetch = async (_url, options) => {
    const input = JSON.parse(options.body);
    assert.deepEqual(Object.keys(input).sort(), ['candidates', 'levels']);
    assert.equal(input.levels[0].correct, 4);
    assert.equal(input.levels[1].correct, 0);
    assert.ok(input.levels[0].skills.some(skill => skill.category === 'grammar' && skill.correct === 1));
    assert.ok(input.levels[1].skills.every(skill => skill.correct === 0));
    assert.deepEqual([...new Set(input.candidates.map(item => item.level))], ['N5']);
    return aiReply('lesson-6');
  };
  const result = await placementService.evaluatePlacement('learner', screening, answers, questions, 1);
  assert.equal(result.assignedLevel, 'N5');
  assert.deepEqual(getPassedPlacementLevels(result), ['N5']);
  assert.equal(result.recommendedStageId, 'n5-2');
  assert.equal(result.recommendedMilestoneId, 'lesson-6');
  assert.equal(result.aiAssessment.confidence, 'MODERATE');
  assert.equal(getPlacementLearningLevel(result), 'N5');
  assert.equal(getPlacementTarget(catalog.stages, catalog.milestones, 'N5', 'n5-2', 'lesson-6').milestone.id, 'lesson-6');
});

test('rejects out-of-level recommendations and handles unavailable or malformed provider responses', async () => {
  const levels = [{ level: 'N5', total: 4, correct: 4, skills: [] }];
  const candidates = [{ id: 'lesson-1', level: 'N5', stageTitle: 'Stage', title: 'Lesson', goal: '' }];
  globalThis.fetch = async () => aiReply('lesson-26');
  assert.equal(await assessPlacement(levels, candidates), null);
  assert.equal((await placementService.evaluatePlacement('learner', screening, answers, questions)).recommendedMilestoneId, 'lesson-5');
  globalThis.fetch = async () => ({ ok: false });
  assert.equal(await assessPlacement(levels, candidates), null);
  globalThis.fetch = async () => { throw new Error('timeout'); };
  assert.equal(await assessPlacement(levels, candidates), null);
  assert.equal(await assessPlacement([], candidates), null);
  assert.equal(await assessPlacement(levels, []), null);
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ milestoneId: 'lesson-1', confidence: 'UNKNOWN' }) });
  assert.equal(await assessPlacement(levels, candidates), null);
});

test('restricts review to the highest passed tier and keeps both tiers open', async () => {
  const allCorrect = Object.fromEntries(questions.map(question => [question.id, question.correctAnswer]));
  globalThis.fetch = async (_url, options) => {
    const { candidates } = JSON.parse(options.body);
    assert.deepEqual([...new Set(candidates.map(candidate => candidate.level))], ['N4']);
    return aiReply('lesson-26', '11111111');
  };
  const result = await placementService.evaluatePlacement('review', screening, allCorrect, questions, 1);
  assert.equal(result.assignedLevel, 'N4');
  assert.equal(result.aiAssessment.grades, '11111111');
  globalThis.fetch = async () => aiReply('lesson-26', '01111111');
  assert.equal((await placementService.evaluatePlacement('review', screening, allCorrect, questions, 1)).aiAssessment, undefined);
  assert.deepEqual(getPassedPlacementLevels(result), ['N5', 'N4']);
  assert.equal(getPlacementLearningLevel(result), 'N4');
  assert.equal(result.recommendedMilestoneId, 'lesson-26');
  assert.equal(getPlacementLearningLevel({ ...result, recommendedLearningLevel: 'N3' }), 'N4');
});

test('set 06: both 5/8 splits exclude introductory lessons and checkpoints even on fallback', async () => {
  const curriculum = JSON.parse(await readFile(new URL('../../docs/KIZUNA_NEJ_SEED_DATA.json', import.meta.url), 'utf8'));
  const original = placementService.getPlacementCatalog;
  const originalFetch = globalThis.fetch;
  try {
    placementService.getPlacementCatalog = async () => curriculum;
    for (const n5 of [3, 4]) {
      const quiz = ['N5', 'N4'].flatMap(level => placementService.getQuestionsForLevel(level, 6).slice(0, 4));
      const picks = Object.fromEntries(quiz.map((q, i) => [q.id, i < n5 || (i >= 4 && i < 9 - n5)
        ? q.correctAnswer : q.options.find(opt => opt.key !== q.correctAnswer).key]));
      let payload;
      globalThis.fetch = async (_, options) => {
        payload = JSON.parse(options.body);
        return aiReply('ms_minna_b01', n5 === 4 ? '11111000' : '11101100');
      };
      const result = await placementService.evaluatePlacement('local', screening, picks, quiz, 6);
      assert.equal(result.correctCount, 5);
      assert.equal(result.recommendedStageId, 'stage_n5_5');
      assert.equal(result.aiAssessment, undefined);
      assert.equal(payload.candidates.length, 7);
      assert.ok(payload.candidates.every(c => /^ms_minna_b(19|2[0-5])$/.test(c.id)));
      assert.ok(payload.answers.every(a => a.question && a.expectedText && a.selectedText && a.explanation));
    }
  } finally {
    placementService.getPlacementCatalog = original;
    globalThis.fetch = originalFetch;
  }
});

test('uses the last accessible N5 stage even when AI recommends the first lesson', async () => {
  const curriculum = JSON.parse(await readFile(new URL('../../docs/KIZUNA_NEJ_SEED_DATA.json', import.meta.url), 'utf8'));
  const firstStage = getPlacementTarget(curriculum.stages, curriculum.milestones, 'N5');
  const result = {
    assignedLevel: 'N5',
    passedLevels: ['N5'],
    recommendedLearningLevel: 'N5',
    recommendedStageId: firstStage.stage.id,
    recommendedMilestoneId: firstStage.milestone.id,
    aiAssessment: { milestoneId: firstStage.milestone.id }
  };
  const access = getRoadmapAccess(curriculum.stages, curriculum.milestones, [], result);
  assert.equal(access.placementTarget.stage.id, 'stage_n5_1');
  assert.equal(access.lastAccessibleStage.id, 'stage_n5_5');
  assert.equal(access.unlockedMilestoneIds.size, 30);
  assert.ok(!access.unlockedMilestoneIds.has('ms_minna_b26'));
});

test('includes stages unlocked through real completion and excludes their locked follow-up lessons', () => {
  assert.equal(getRoadmapAccess(catalog.stages, catalog.milestones, [], null).lastAccessibleStage.id, 'n5-1');
  const access = getRoadmapAccess(catalog.stages, catalog.milestones, ['lesson-1'], null);
  assert.equal(access.lastAccessibleStage.id, 'n5-2');
  assert.deepEqual([...access.unlockedMilestoneIds], ['lesson-1', 'lesson-5']);
  assert.equal(getRoadmapAccess([], [], [], null).lastAccessibleStage, null);
});

test('offline placement uses IndexedDB and syncs the newest queued result without changing completions', async () => {
  online = false;
  const result = await placementService.evaluatePlacement('offline', screening, answers, questions, 1);
  const old = { ...result, testedAt: '2026-11-11T00:00:00.000Z', attemptId: 'a' };
  const latest = { ...old, attemptId: 'b' };
  assert.equal(comparePlacementVersions(latest, old) > 0, true);
  assert.equal((await placementService.savePlacementResult(latest)).status, 'pending');
  assert.equal((await placementService.savePlacementResult(old)).result.attemptId, 'b');
  local.delete('kizuna_placement_offline');
  assert.equal((await placementService.checkUserPlacementStatus('offline')).attemptId, 'b');
  assert.equal(documents.has('users/offline'), false);
  assert.equal(await placementService.syncPendingPlacement('offline'), null);

  online = true;
  failFirestore = true;
  assert.equal(await placementService.syncPendingPlacement('offline'), null);
  assert.equal((await placementStorage.readPending('offline')).attemptId, 'b');
  assert.equal((await placementService.getPlacementCatalog()).milestones.length, 5);
  failFirestore = false;
  documents.set('user_progress/offline', { completedMilestones: ['lesson-1'] });
  assert.equal((await placementService.syncPendingPlacement('offline')).status, 'synced');
  assert.equal(await placementStorage.readPending('offline'), undefined);
  assert.equal(documents.get('user_progress/offline').currentMilestoneId, 'lesson-5');
  assert.deepEqual(documents.get('user_progress/offline').completedMilestones, ['lesson-1']);
  assert.equal((await placementService.checkUserPlacementStatus('offline')).attemptId, 'b');
  assert.equal(await placementService.syncPendingPlacement('offline'), null);
});

test('server timestamp wins over stale offline work, with repeat sync idempotent', async () => {
  const older = { ...(await placementService.evaluatePlacement('conflict', screening, {}, [])), testedAt: '2026-11-10T00:00:00.000Z' };
  const newer = { ...older, testedAt: '2026-11-11T00:00:00.000Z', recommendedMilestoneId: 'lesson-6' };
  assert.equal(older.questionSetId, undefined);
  online = false;
  await placementService.savePlacementResult(older);
  online = true;
  documents.set('users/conflict', { placementDetails: newer });
  const saved = await placementService.syncPendingPlacement('conflict');
  assert.equal(saved.result.recommendedMilestoneId, 'lesson-6');
  assert.equal(await placementStorage.readPending('conflict'), undefined);
  assert.equal(documents.has('user_progress/conflict'), false);
});

test('keeps the latest local placement when the remote profile has no result or an older one', async () => {
  const result = await placementService.evaluatePlacement('cached', screening, {}, []);
  const latest = { ...result, testedAt: '2026-11-12T00:00:00.000Z', attemptId: 'latest' };
  local.set('kizuna_placement_cached', JSON.stringify(latest));
  documents.delete('users/cached');
  assert.equal((await placementService.checkUserPlacementStatus('cached')).attemptId, 'latest');

  documents.set('users/cached', {
    placementDetails: { ...latest, testedAt: '2026-11-11T00:00:00.000Z', attemptId: 'older' }
  });
  assert.equal((await placementService.checkUserPlacementStatus('cached')).attemptId, 'latest');
});

test('keeps existing result compatibility, local profile metadata and question availability', async () => {
  assert.equal(getPlacementLearningLevel({ assignedLevel: 'N5', recommendedMilestoneId: 'lesson-1' }), 'N4');
  assert.equal(getPlacementLearningLevel({ assignedLevel: 'Tân binh' }), 'N5');
  assert.equal(formatPlacementStageTitle('N5', '[N5] Chặng 1'), '[N5] Chặng 1');
  assert.equal(formatPlacementStageTitle('N5', 'Chặng 1'), '[N5] Chặng 1');
  assert.equal(getPlacementTarget(catalog.stages, catalog.milestones, 'N1'), null);
  for (const level of ['N5', 'N4', 'N3', 'N2', 'N1']) {
    const quiz = placementService.getQuestionsForLevel(level, 1);
    assert.equal(quiz.length, 8);
    assert.equal(new Set(quiz.map(question => question.id)).size, 8);
    assert.ok(quiz.some(question => question.category === 'reading'));
  }
  assert.ok(placementService.getQuestionsForLevel('N5').every(question => question.options.some(option => option.key === question.correctAnswer)));
  local.set('kizuna_user', JSON.stringify({ id: 'profile' }));
  const result = await placementService.evaluatePlacement('profile', screening, {}, []);
  assert.equal((await placementService.savePlacementResult(result)).status, 'synced');
  assert.equal(JSON.parse(local.get('kizuna_user')).placementVerified, false);
  assert.equal(JSON.parse(local.get('kizuna_user')).placementCompleted, true);
  assert.equal(await placementService.checkUserPlacementStatus(''), null);
});

test('unlocks all preceding stages up to the recommended stage for review', () => {
  const partialCatalog = {
    stages: [
      { id: 's1', orderIndex: 1, title: 'Chặng 1', jlptLevel: 'N5' },
      { id: 's2', orderIndex: 2, title: 'Chặng 2', jlptLevel: 'N5' },
      { id: 's3', orderIndex: 3, title: 'Chặng 3', jlptLevel: 'N5' },
      { id: 's4', orderIndex: 4, title: 'Chặng 4', jlptLevel: 'N5' }
    ],
    milestones: [
      { id: 'm1', stageId: 's1', orderIndex: 1, title: 'Bài 1' },
      { id: 'm2', stageId: 's1', orderIndex: 2, title: 'Bài 2' },
      { id: 'm3', stageId: 's2', orderIndex: 1, title: 'Bài 3' },
      { id: 'm4', stageId: 's3', orderIndex: 1, title: 'Bài 4' },
      { id: 'm5', stageId: 's4', orderIndex: 1, title: 'Bài 5' }
    ]
  };
  const partialPlacement = {
    assignedLevel: 'Tân binh',
    passedLevels: [],
    recommendedLearningLevel: 'N5',
    recommendedStageId: 's3',
    recommendedMilestoneId: 'm4',
    answeredCount: 8
  };
  const access = getRoadmapAccess(partialCatalog.stages, partialCatalog.milestones, [], partialPlacement);
  assert.deepEqual([...access.unlockedMilestoneIds].sort(), ['m1', 'm2', 'm3', 'm4']);
  assert.ok(!access.unlockedMilestoneIds.has('m5'));
});
