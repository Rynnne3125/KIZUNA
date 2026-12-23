import { env, pipeline, type FeatureExtractionPipeline } from '@huggingface/transformers';
import type { Milestone } from '../types/kizuna';
import type { ReviewMistake } from './offlineReviewHistory';

const MODEL = 'Xenova/multilingual-e5-small';
let extractor: Promise<FeatureExtractionPipeline> | undefined;

function loadExtractor() {
  env.allowLocalModels = true;
  env.allowRemoteModels = false;
  env.localModelPath = '/local-review-model/';
  if (env.backends.onnx.wasm) {
    env.backends.onnx.wasm.numThreads = 1;
    env.backends.onnx.wasm.wasmPaths = new URL('/local-review-model/runtime/', location.origin).href;
  }
  extractor ??= pipeline('feature-extraction', MODEL, { device: 'wasm', dtype: 'q8' }).catch(error => {
    extractor = undefined;
    throw error;
  });
  return extractor;
}

export async function recommendOfflineReview(mistakes: ReviewMistake[], lessons: Milestone[]) {
  if (!mistakes.length || !lessons.length) return [];
  const embed = await loadExtractor();
  const options = { pooling: 'mean', normalize: true } as const;
  const queries = (await embed(mistakes.map(item => `query: ${item.level} ${item.text}`), options)).tolist() as number[][];
  const ranked: { lesson: Milestone; score: number }[] = [];

  for (let start = 0; start < lessons.length; start += 8) {
    const batch = lessons.slice(start, start + 8);
    const passages = batch.map(lesson => {
      const content = [lesson.title, lesson.grammarSummary, lesson.canDoGoal, lesson.communicationContext]
        .filter(Boolean).join('\n');
      return `passage: ${content}`;
    });
    const vectors = (await embed(passages, options)).tolist() as number[][];
    vectors.forEach((vector, index) => {
      const score = Math.max(...queries.map(query =>
        vector.reduce((sum, value, dimension) => sum + value * query[dimension], 0)));
      ranked.push({ lesson: batch[index], score });
    });
  }
  return ranked.sort((left, right) => right.score - left.score).slice(0, 3).map(item => item.lesson);
}
