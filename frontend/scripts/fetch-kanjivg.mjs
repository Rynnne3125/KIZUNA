/**
 * Downloads KanjiVG stroke order SVGs for N5-N3 kanji in KIZUNA_NEJ_SEED_DATA.json
 * and compiles them into a compact local JSON bundle for 100% offline stroke animation
 * and future DTW stroke grading.
 *
 * License: KanjiVG data is copyright Ulrich Apel, licensed under CC BY-SA 3.0.
 * Source: https://github.com/KanjiVG/kanjivg
 *
 * Usage: node frontend/scripts/fetch-kanjivg.mjs
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..', '..');
const SEED_PATH = resolve(ROOT, 'docs', 'KIZUNA_NEJ_SEED_DATA.json');
const OUT_DIR = resolve(ROOT, 'frontend', 'public', 'kanjivg');
const OUT_FILE = resolve(OUT_DIR, 'n5-n3.json');
const TARGET_LEVELS = new Set(['N5', 'N4', 'N3']);
const BATCH_SIZE = 16;

function parseSvgStrokes(svgText) {
  const strokes = [];
  const pathRegex = /<path[^>]*\bid="([^"]*-s(\d+))"[^>]*\bd="([^"]+)"[^>]*\/?>/g;
  let m;
  while ((m = pathRegex.exec(svgText)) !== null) {
    strokes.push(m[3]);
  }
  const numbers = [];
  const groupMatch = svgText.match(/<g[^>]*id="[^"]*StrokeNumbers[^"]*"[^>]*>([\s\S]*?)<\/g>/);
  if (groupMatch) {
    const textRegex = /<text[^>]*\btransform="([^"]+)"[^>]*>([^<]+)<\/text>/g;
    while ((m = textRegex.exec(groupMatch[1])) !== null) {
      numbers.push([m[2].trim(), m[1].trim()]);
    }
  }
  return { s: strokes, n: numbers };
}

async function fetchOne(kanji) {
  const hex = kanji.charCodeAt(0).toString(16).padStart(5, '0');
  const url = `https://cdn.jsdelivr.net/gh/KanjiVG/kanjivg@master/kanji/${hex}.svg`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!res.ok) return { hex, kanji, ok: false };
    const svg = await res.text();
    const parsed = parseSvgStrokes(svg);
    if (parsed.s.length === 0) return { hex, kanji, ok: false };
    return { hex, kanji, ok: true, data: parsed };
  } catch {
    return { hex, kanji, ok: false };
  }
}

async function main() {
  const seed = JSON.parse(await readFile(SEED_PATH, 'utf8'));
  const kanjiList = (seed.kanji_dictionary || [])
    .filter(k => TARGET_LEVELS.has(String(k.jlptLevel || k.jlpt_level || k.level || '').toUpperCase()))
    .map(k => String(k.kanji || '').trim())
    .filter(ch => ch.length > 0);
  const unique = Array.from(new Set(kanjiList));
  console.log(`Fetching KanjiVG SVGs for ${unique.length} unique N5-N3 kanji...`);

  const bundle = {};
  let failed = 0;
  for (let i = 0; i < unique.length; i += BATCH_SIZE) {
    const batch = unique.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(batch.map(fetchOne));
    for (const r of results) {
      if (r.ok) {
        bundle[r.hex] = r.data;
      } else {
        failed++;
      }
    }
    if ((i / BATCH_SIZE) % 10 === 0 || i + BATCH_SIZE >= unique.length) {
      console.log(`  Progress: ${Math.min(i + BATCH_SIZE, unique.length)}/${unique.length} (saved=${Object.keys(bundle).length}, failed=${failed})`);
    }
  }

  await mkdir(OUT_DIR, { recursive: true });
  await writeFile(OUT_FILE, JSON.stringify(bundle), 'utf8');
  await writeFile(
    resolve(OUT_DIR, 'ATTRIBUTION.txt'),
    'KanjiVG stroke order data\nCopyright (C) 2009-2026 Ulrich Apel\nLicense: Creative Commons Attribution-Share Alike 3.0 (CC BY-SA 3.0)\nSource: https://github.com/KanjiVG/kanjivg\n',
    'utf8'
  );
  console.log(`Wrote ${OUT_FILE} (${Object.keys(bundle).length} entries).`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
