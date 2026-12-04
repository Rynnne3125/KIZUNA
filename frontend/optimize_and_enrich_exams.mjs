import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const DOCS_DIR = path.resolve(process.cwd(), '../docs');
const EXAMS_DIR = path.join(DOCS_DIR, 'exams');
const SEED_PATH = path.join(DOCS_DIR, 'KIZUNA_NEJ_SEED_DATA.json');
const SCRATCH_DIR = 'C:/Users/ACER/.gemini/antigravity/brain/35a4a47c-d3ee-4381-8057-771af4bfb6a7/scratch';
const MAZII_CACHE_PATH = path.join(SCRATCH_DIR, 'mazii_cache.json');
const ENVIT5_CACHE_PATH = path.join(SCRATCH_DIR, 'envit5_ja_vi_cache.json');
const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'];

const escHtml = (s = '') =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const stripRubyTags = (html = '') =>
  String(html)
    .replace(/<rp>[^<]*<\/rp>/gi, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const stripToPlain = (html = '') =>
  String(html)
    .replace(/<rt>[\s\S]*?<\/rt>/gi, '')
    .replace(/<rp>[\s\S]*?<\/rp>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();

const normMatchKey = (html = '') =>
  stripToPlain(html)
    .replace(/^[0-9０-９]+[.)．、\s]+/, '')
    .replace(/[＿_★（）\(\)\s　。、．，・！？「」『』\[\]【】]/g, '');

const cleanSurface = (s = '') =>
  stripToPlain(s)
    .replace(/^[0-9０-９]+[.)．、\s]+/, '')
    .replace(/[～〜\(\)（）・\s　。、！？「」『』＿_★\[\]【】]/g, '')
    .trim();

const hasKanji = (s = '') => /[\u4e00-\u9faf々]/.test(s);
const isHiraganaOnly = (s = '') => /^[\u3040-\u309fー]+$/.test(s);

function decodeHtmlEntities(s = '') {
  return s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function stripTagsText(s = '') {
  return decodeHtmlEntities(s.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchPublicOnjlptGrammar() {
  const grammarEntries = [];
  const allUrls = [];

  for (const lv of LEVELS) {
    try {
      const res = await fetch(`https://onjlpt.com/ngu-phap/${lv}`);
      if (!res.ok) continue;
      const html = await res.text();
      const slugs = [
        ...new Set(
          [...html.matchAll(new RegExp(`ngu-phap/${lv}/[a-z0-9-]+`, 'gi'))].map(
            (m) => `/${m[0]}`
          )
        ),
      ];
      for (const s of slugs) allUrls.push({ lv, path: s });
    } catch {}
  }

  const BATCH = 15;
  for (let i = 0; i < allUrls.length; i += BATCH) {
    const chunk = allUrls.slice(i, i + BATCH);
    const results = await Promise.all(
      chunk.map(async ({ lv, path: p }) => {
        try {
          const res = await fetch(`https://onjlpt.com${p}`);
          if (!res.ok) return null;
          const html = await res.text();
          const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
          const descMatch =
            html.match(/<meta[^>]+property="og:description"[^>]+content="([^"]*)"/i) ||
            html.match(/<meta[^>]+name="description"[^>]+content="([^"]*)"/i);

          const rawTitle = titleMatch
            ? decodeHtmlEntities(titleMatch[1].split(' - Ngữ pháp')[0]).trim()
            : '';
          const meaning = descMatch ? decodeHtmlEntities(descMatch[1]).trim() : '';
          let structure = '';
          const stIdx = html.indexOf('Cấu trúc');
          if (stIdx !== -1) {
            const sub = html.slice(stIdx, stIdx + 900);
            const pMatch = sub.match(/<p[^>]*class="[^"]*font-japanese[^"]*"[^>]*>([\s\S]*?)<\/p>/i);
            if (pMatch) structure = stripTagsText(pMatch[1]);
          }
          if (!rawTitle || (!meaning && !structure)) return null;
          return { level: lv, pattern: rawTitle, titleVi: meaning, structure };
        } catch {
          return null;
        }
      })
    );
    for (const r of results) if (r) grammarEntries.push(r);
  }
  console.log(`Fetched ${grammarEntries.length} public grammar entries.`);
  return grammarEntries;
}

function cleanLegacyHtml(html = '') {
  return stripRubyTags(html)
    .replace(/<p>\s*<\/p>/gi, '')
    .replace(/^(<p>)+|(<\/p>)+$/gi, '')
    .trim();
}

function cleanLegacyScript(html = '') {
  if (!html) return '';
  return stripRubyTags(html)
    .replace(/style="color:\s*#0f766e[^"]*"/gi, 'class="kizuna-tr-vi"')
    .replace(/<p>\s*<\/p>/gi, '')
    .replace(/^(<p>)+|(<\/p>)+$/gi, '')
    .trim();
}

function loadLegacyArchive() {
  const oldByQ = new Map();
  const oldByOpt = new Map();

  for (const n of [5, 4, 3, 2, 1]) {
    let raw;
    try {
      raw = execSync(`git show c72964c:docs/exams/jlpt_n${n}.json`, {
        cwd: path.resolve(process.cwd(), '..'),
        maxBuffer: 60 * 1024 * 1024,
      }).toString();
    } catch {
      continue;
    }
    const parsed = JSON.parse(raw);
    const exams = parsed.exams || parsed;
    for (const ex of exams) {
      const lv = String(ex.level || `N${n}`).toUpperCase();
      for (const qs of ex.questionSets || []) {
        for (const q of qs.questions || []) {
          const exp = cleanLegacyHtml(q.explanation || '');
          const scr = cleanLegacyScript(q.script || '');
          if (!exp && !scr) continue;

          const qKey = normMatchKey(q.question || '');
          if (qKey && qKey.length >= 4) {
            const prev = oldByQ.get(qKey) || { exp: '', script: '' };
            oldByQ.set(qKey, {
              exp: prev.exp.length >= exp.length ? prev.exp : exp,
              script: prev.script.length >= scr.length ? prev.script : scr,
            });
          }

          const opts = (q.options || []).map((o) => normMatchKey(o.value || '')).filter(Boolean);
          const meaningfulOpts = opts.filter((o) => o.length >= 2 && !/^[1-4]$/.test(o));
          if (opts.length === 4 && meaningfulOpts.length >= 3) {
            const optKey = `${lv}|${opts.join('|')}`;
            if (!oldByOpt.has(optKey)) {
              oldByOpt.set(optKey, { exp, script: scr });
            }
          }
        }
      }
    }
  }
  console.log(`Legacy c72964c indexed: qKeys=${oldByQ.size}, optKeys=${oldByOpt.size}`);
  return { oldByQ, oldByOpt };
}

function loadDictionaries(onjlptGrammar) {
  const seed = JSON.parse(fs.readFileSync(SEED_PATH, 'utf8'));
  const mazii = fs.existsSync(MAZII_CACHE_PATH)
    ? JSON.parse(fs.readFileSync(MAZII_CACHE_PATH, 'utf8'))
    : { words: {}, kanji: {} };
  const translations = fs.existsSync(ENVIT5_CACHE_PATH)
    ? JSON.parse(fs.readFileSync(ENVIT5_CACHE_PATH, 'utf8'))
    : {};

  const kanjiMap = new Map();
  for (const k of seed.kanji_dictionary || []) {
    if (!k.kanji) continue;
    const mk = mazii.kanji?.[k.kanji];
    kanjiMap.set(k.kanji, {
      kanji: k.kanji,
      hv: (k.sinoVietnamese || mk?.hv || '').trim(),
      meaning: (k.vietnameseMeaning || k.meaning_vi || mk?.m || '').split(/[,;]/)[0].trim(),
      comp: (mk?.comp || '').trim(),
    });
  }
  for (const [ch, mk] of Object.entries(mazii.kanji || {})) {
    if (!mk || kanjiMap.has(ch)) continue;
    kanjiMap.set(ch, {
      kanji: ch,
      hv: (mk.hv || '').trim(),
      meaning: (mk.m || '').split(/[,;]/)[0].trim(),
      comp: (mk.comp || '').trim(),
    });
  }

  const vocabMap = new Map();
  const levelRank = { N5: 1, N4: 2, N3: 3, N2: 4, N1: 5 };
  const addVocab = (key, entry, isExactKanji) => {
    const clean = cleanSurface(key);
    if (!clean) return;
    if (!vocabMap.has(clean)) vocabMap.set(clean, []);
    vocabMap.get(clean).push({ ...entry, _isExactKanji: isExactKanji });
  };

  for (const v of seed.vocabulary_items || []) {
    const meaning = (v.vietnameseMeaning || v.meaning_vi || '')
      .replace(/<[^>]+>/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!meaning) continue;
    const term = (v.term || v.kanji || '').trim();
    const reading = (v.reading || v.hiragana || '').trim();
    const entry = {
      term,
      reading: reading || term,
      hv: (v.sinoVietnamese || '').trim(),
      meaning,
      rank: levelRank[String(v.jlptLevel || 'N5').toUpperCase()] || 5,
    };
    if (v.term) addVocab(v.term, entry, true);
    if (v.kanji && v.kanji !== v.term) addVocab(v.kanji, entry, true);
    if (v.reading) addVocab(v.reading, entry, false);
    if (v.hiragana && v.hiragana !== v.reading) addVocab(v.hiragana, entry, false);
  }

  for (const k of seed.kanji_dictionary || []) {
    for (const ex of k.exampleCompounds || []) {
      const cleanW = cleanSurface(ex.word || '');
      if (!cleanW || !ex.meaning || vocabMap.has(cleanW)) continue;
      vocabMap.set(cleanW, [
        {
          term: ex.word,
          reading: ex.reading || ex.word,
          hv: '',
          meaning: ex.meaning,
          rank: levelRank[String(ex.level || k.jlptLevel || 'N5').toUpperCase()] || 5,
          _isExactKanji: true,
        },
      ]);
    }
  }

  for (const [qWord, m] of Object.entries(mazii.words || {})) {
    if (!m || !m.m) continue;
    const cleanQ = cleanSurface(qWord);
    const cleanM = cleanSurface(m.w || qWord);
    const phList = (m.p || '').split(/[\s,、]+/).map((p) => cleanSurface(p)).filter(Boolean);
    const minPre = Math.min(cleanQ.length, cleanM.length);
    const sharesPrefix =
      minPre >= 2 &&
      Math.abs(cleanQ.length - cleanM.length) <= 1 &&
      cleanQ.slice(0, minPre - 1) === cleanM.slice(0, minPre - 1);
    if (!(cleanM === cleanQ || phList.includes(cleanQ) || sharesPrefix)) continue;

    const conciseMean = m.m
      .split(/[;；]/)
      .map((s) => s.trim())
      .filter((s) => s && !/^con nhỏ$/i.test(s))
      .slice(0, 2)
      .join('; ');
    if (!conciseMean) continue;

    const entry = {
      term: m.w || qWord,
      reading: phList[0] || cleanM,
      hv: (m.h || '').trim(),
      meaning: conciseMean,
      rank: 4,
    };
    addVocab(qWord, entry, cleanM === cleanQ);
    if (m.w && cleanM !== cleanQ) addVocab(m.w, entry, true);
  }

  for (const [, list] of vocabMap.entries()) {
    list.sort((a, b) => {
      if (a._isExactKanji !== b._isExactKanji) return a._isExactKanji ? -1 : 1;
      if (Boolean(a.hv) !== Boolean(b.hv)) return a.hv ? -1 : 1;
      return a.rank - b.rank;
    });
  }

  const grammarList = [];
  const seenGram = new Set();
  const pushGrammar = (g) => {
    if (!g.pattern || /≠|の\s*違/.test(g.pattern)) return;
    const cleanedPat = String(g.pattern)
      .replace(/\[[^\]]*\]/g, '')
      .replace(/（[^）]*）/g, '')
      .replace(/\([^)]*\)/g, '');
    const pats = cleanedPat
      .split(/[/／・|]/)
      .map((p) =>
        p
          .replace(/^[～〜~]/, '')
          .replace(/(?:N|V|A|Na|Adj|い|な)(?=[～〜\u3040-\u30ff\u4e00-\u9faf]|$)/g, '')
          .replace(/[～〜\(\)（）\[\]\s　]/g, '')
          .trim()
      )
      .filter((p) => p.length >= 2 || (p.length === 1 && hasKanji(p)));
    if (!pats.length || !g.titleVi) return;
    const sig = `${g.pattern}|${g.titleVi}`;
    if (seenGram.has(sig)) return;
    seenGram.add(sig);
    grammarList.push({
      pattern: g.pattern.replace(/\[[^\]]*\]/g, ''),
      titleVi: g.titleVi,
      structure: g.structure || '',
      keys: [...new Set(pats)],
    });
  };
  for (const g of seed.grammar_items || []) pushGrammar(g);
  for (const g of onjlptGrammar) pushGrammar(g);
  grammarList.sort((a, b) => Math.max(...b.keys.map((k) => k.length)) - Math.max(...a.keys.map((k) => k.length)));

  console.log(`Dicts ready: vocabKeys=${vocabMap.size}, kanji=${kanjiMap.size}, grammar=${grammarList.length}, translations=${Object.keys(translations).length}`);
  return { kanjiMap, vocabMap, grammarList, translations };
}

function lookupVocab(word, dicts) {
  const clean = cleanSurface(word);
  if (!clean) return null;
  const hit = dicts.vocabMap.get(clean);
  if (hit && hit.length) {
    const exact = hit.find((h) => cleanSurface(h.term) === clean || cleanSurface(h.reading) === clean);
    return { surface: clean, ...(exact || hit[0]) };
  }

  const suffixes = [
    ['ます', ['る', 'う', 'く', 'ぐ', 'す', 'つ', 'ぬ', 'ぶ', 'む']],
    ['ません', ['る', 'う', 'く', 'ぐ', 'す', 'つ', 'ぬ', 'ぶ', 'む']],
    ['ました', ['る', 'う', 'く', 'ぐ', 'す', 'つ', 'ぬ', 'ぶ', 'む']],
    ['ている', ['る', 'て', '']],
    ['ない', ['る', 'う']],
    ['かった', ['い']],
    ['くない', ['い']],
    ['く', ['い']],
    ['た', ['る', 'う', 'く', 'す', 'つ', 'む', 'ぶ', 'ぬ']],
    ['て', ['る', 'う', 'く', 'す', 'つ', 'む', 'ぶ', 'ぬ']],
    ['った', ['う', 'つ', 'る']],
    ['って', ['う', 'つ', 'る']],
    ['した', ['す', 'する']],
    ['して', ['す', 'する']],
    ['する', ['']],
    ['な', ['']],
  ];
  for (const [suf, endings] of suffixes) {
    if (clean.length > suf.length + 1 && clean.endsWith(suf)) {
      const stem = clean.slice(0, -suf.length);
      for (const end of endings) {
        const cand = stem + end;
        if (cand.length < 2 && !hasKanji(cand)) continue;
        const m = dicts.vocabMap.get(cand);
        if (m && m.length) return { surface: clean, ...m[0] };
      }
    }
  }
  return null;
}

function matchGrammarForOption(corrOptPlain, dicts) {
  const optClean = cleanSurface(corrOptPlain);
  if (!optClean || optClean.length < 2) return null;
  for (const g of dicts.grammarList) {
    if (g.keys.some((k) => k.length >= 2 && (optClean === k || optClean.includes(k)))) {
      return g;
    }
  }
  return null;
}

function extractKanjiWordsInQuestion(q, corrValPlain, dicts, limit = 5) {
  const raw = `${stripToPlain(q.question || '')} ${hasKanji(corrValPlain) ? corrValPlain : ''}`;
  const blocks = raw.match(/[\u4e00-\u9faf々]+/g) || [];
  const seen = new Set();
  const results = [];

  for (const blk of blocks) {
    if (results.length >= limit) break;
    if (seen.has(blk)) continue;
    seen.add(blk);

    const kChars = [...blk].filter((c) => c !== '々' && dicts.kanjiMap.has(c));
    if (!kChars.length) continue;

    const vHit = lookupVocab(blk, dicts);
    const hvStr = vHit?.hv || kChars.map((c) => dicts.kanjiMap.get(c)?.hv).filter(Boolean).join(' ');
    const meanStr = vHit?.meaning || kChars.map((c) => dicts.kanjiMap.get(c)?.meaning).filter(Boolean).join(' + ');

    // Mẹo nhớ ghép chữ tự nhiên (không dùng câu template dài dòng!):
    // VD: 便利 -> 便 (TIỆN: thuận tiện) ghép 利 (LỢI: lợi ích) => TIỆN LỢI
    let tip = '';
    if (kChars.length >= 2) {
      const charTips = kChars.map((c) => {
        const kd = dicts.kanjiMap.get(c);
        if (!kd) return c;
        return `${c} (${kd.hv || '?'}${kd.meaning ? `: ${kd.meaning}` : ''})`;
      });
      tip = `Ghép ${charTips.join(' + ')} → ${hvStr || meanStr}`;
    } else if (kChars.length === 1) {
      const kd = dicts.kanjiMap.get(kChars[0]);
      if (kd?.comp) {
        tip = `Ghép bộ ${kd.comp}`;
      }
    }

    const rdStr = vHit?.reading && vHit.reading !== blk ? ` (${vHit.reading})` : '';
    results.push({
      word: blk,
      reading: rdStr,
      hv: hvStr,
      meaning: meanStr,
      tip,
    });
  }
  return results;
}

function cleanStemForTranslation(rawHtml = '', corrVal = '') {
  let s = stripToPlain(rawHtml).replace(/^[0-9０-９]+[.)．、\s]+/, '').trim();
  if (!s || s === '番') return '';
  const corrPlain = stripToPlain(corrVal);
  if (corrPlain && /（[　\s\d]*）|\([\s\d]*\)|＿{2,}/.test(s)) {
    s = s.replace(/（[　\s\d]*）|\([\s\d]*\)|＿{2,}/, corrPlain);
  }
  s = s.replace(/★/g, corrPlain || '＿');
  return s.replace(/\s+/g, '').trim();
}

function extractKeySentenceVocab(sentence, dicts, limit = 5) {
  if (!sentence) return [];
  const PUNCT = /[、。？！「」（）()\[\]・\s　0-9０-９]/;
  const PARTICLES = new Set(['は','が','を','に','で','へ','と','も','の','か','や','ね','よ','て']);
  const SKIP = new Set(['これ','それ','あれ','どれ','この','その','あの','どの','ここ','そこ','あそこ','わたし','あなた','なに','なん','だれ','いつ','どこ','どう','なぜ','こと','もの','とき','ところ','ため','よう','です','ます','ました','ません','でした','ある','いる','する','なる','できる','いう','から','まで','より','ので','のに','けれど','しかし']);
  const found = [];
  const seen = new Set();
  let i = 0;
  let justMatchedEnd = -1;

  while (i < sentence.length && found.length < limit) {
    const ch = sentence[i];
    if (PUNCT.test(ch)) {
      i++;
      justMatchedEnd = i;
      continue;
    }
    const honor = sentence.slice(i).match(/^([\u30a0-\u30ff]{1,8}|[A-Za-z]{1,4}|[\u4e00-\u9faf]{1,3})(さん|くん|ちゃん|氏|先生|駅|市|社|村|町)/);
    if (honor) {
      i += honor[0].length;
      justMatchedEnd = i;
      continue;
    }

    const prevCh = i > 0 ? sentence[i - 1] : '';
    const atCleanBoundary =
      i === 0 ||
      i === justMatchedEnd ||
      PUNCT.test(prevCh) ||
      hasKanji(prevCh) ||
      /[\u30a0-\u30ff]/.test(prevCh);

    let hit = null;
    let skipLen = 0;
    for (let len = Math.min(8, sentence.length - i); len >= 1; len--) {
      const sub = sentence.slice(i, i + len);
      if (PUNCT.test(sub)) continue;
      if (len === 1 && !hasKanji(sub)) continue;
      if (len === 1 && i + 1 < sentence.length && hasKanji(sentence[i + 1])) continue;
      if (len >= 2 && /[はがをにでへとも]$/.test(sub) && !sub.endsWith('な')) continue;
      if (isHiraganaOnly(sub) && !atCleanBoundary) continue;
      if (SKIP.has(sub) && atCleanBoundary) {
        skipLen = sub.length;
        break;
      }
      if (seen.has(sub)) {
        if ((hasKanji(sub) || atCleanBoundary) && dicts.vocabMap.has(sub)) {
          skipLen = sub.length;
          break;
        }
        continue;
      }
      const v = dicts.vocabMap.get(sub);
      if (v && v.length) {
        if (isHiraganaOnly(sub)) {
          const nextCh = sentence[i + len] || '';
          if (len < 3 && nextCh && !PUNCT.test(nextCh) && !PARTICLES.has(nextCh) && !hasKanji(nextCh)) continue;
        }
        if (hasKanji(sub) || /[\u30a0-\u30ff]{2,}/.test(sub) || len >= 2) {
          hit = { word: sub, reading: v[0].reading, meaning: v[0].meaning.split(/[;；]/)[0].trim(), len };
          break;
        }
      }
    }
    if (!hit && !skipLen && hasKanji(ch)) {
      for (let len = Math.min(7, sentence.length - i); len >= 3; len--) {
        const sub = sentence.slice(i, i + len);
        if (PUNCT.test(sub)) continue;
        const v = lookupVocab(sub, dicts);
        if (v && v.meaning && !seen.has(v.term)) {
          hit = { word: sub, reading: v.reading, meaning: v.meaning.split(/[;；]/)[0].trim(), len };
          break;
        }
      }
    }
    if (hit) {
      seen.add(hit.word);
      found.push(hit);
      i += hit.len;
      justMatchedEnd = i;
    } else if (skipLen > 0) {
      i += skipLen;
      justMatchedEnd = i;
    } else {
      i++;
      if (atCleanBoundary && PARTICLES.has(ch)) {
        justMatchedEnd = i;
      }
    }
  }
  return found;
}

function extractConciseGrammars(sentence, corrOptPlain, dicts, limit = 3) {
  if (!sentence) return [];
  const res = [];
  const seen = new Set();
  const seenKey = new Set();
  const optClean = cleanSurface(corrOptPlain || '');
  const optGram = optClean && optClean.length <= 12 ? matchGrammarForOption(corrOptPlain, dicts) : null;
  if (optGram) {
    seen.add(optGram.pattern);
    for (const k of optGram.keys) seenKey.add(k);
    res.push(`${optGram.pattern} (${optGram.titleVi})`);
  }

  for (const g of dicts.grammarList) {
    if (res.length >= limit) break;
    if (seen.has(g.pattern)) continue;
    for (const key of g.keys) {
      if (key.length < 2 || seenKey.has(key)) continue;
      if (key === 'をもって' && /をもって[いた]/.test(sentence)) continue;
      if (key.length === 2 && isHiraganaOnly(key) && !['から','まで','より','ほど','だけ','しか','ばかり','ため','のに','ので','ても','でも','なら','たら','つつ','まま','わけ','はず','そう','よう','たい'].includes(key)) {
        continue;
      }
      if (key.length <= 3 && !isHiraganaOnly(key) && !hasKanji(key)) continue;
      if (sentence.includes(key)) {
        seen.add(g.pattern);
        for (const k of g.keys) seenKey.add(k);
        res.push(`${g.pattern} (${g.titleVi})`);
        break;
      }
    }
  }

  const BASIC_STRUCTS = [
    ['ています', '〜ています (đang diễn ra / trạng thái)'],
    ['てください', '〜てください (hãy / vui lòng làm)'],
    ['があります', '〜があります (có vật / sự việc)'],
    ['がいます', '〜がいます (có người / động vật)'],
    ['たいです', '〜たいです (muốn làm ~)'],
    ['ましょう', '〜ましょう (hãy cùng ~)'],
    ['から', '〜から (từ / bởi vì)'],
    ['まで', '〜まで (đến ~)'],
  ];
  for (const [k, desc] of BASIC_STRUCTS) {
    if (res.length >= limit) break;
    if (sentence.includes(k) && !seen.has(k)) {
      seen.add(k);
      res.push(desc);
    }
  }
  return res;
}

function buildConciseExplanation({ q, qs, legacy, dicts, compactLevel = 0 }) {
  const corrIdx = Number(q.correctAnswer) - 1;
  const corrOpt = q.options?.[corrIdx];
  const corrValPlain = corrOpt ? stripToPlain(corrOpt.value) : '';
  const uMatch = (q.question || '').match(/<u>([\s\S]*?)<\/u>/i);
  const targetSurface = uMatch ? cleanSurface(uMatch[1]) : '';
  const title = qs.title || '';
  const isListening = qs.part === 2 || qs.part === '2' || qs.sectionCode === 'listening';
  const isDokkai = Boolean(qs.content || q.content);
  const isStar = title.includes('★') || (q.question || '').includes('★');

  let qSectionType = 'vocab';
  if (isListening) qSectionType = 'listening';
  else if (isDokkai) qSectionType = 'dokkai';
  else if (isStar) qSectionType = 'grammar_star';
  else if (qs.sectionCode === 'grammar_reading') qSectionType = 'grammar';
  else if (uMatch && q.options?.every((o) => isHiraganaOnly(cleanSurface(o.value)))) qSectionType = 'kanji_reading';
  else if (uMatch && isHiraganaOnly(targetSurface)) qSectionType = 'kanji_write';

  const blocks = [];

  // 1. Lý do ngắn gọn, dễ hiểu
  let reasonHtml = '';
  if (legacy?.exp) {
    reasonHtml = `<div class="kz-simple-reason">${legacy.exp}</div>`;
  } else if (qSectionType === 'kanji_reading') {
    const v = lookupVocab(targetSurface, dicts);
    const hv = v?.hv ? ` [${escHtml(v.hv)}]` : '';
    const m = v?.meaning ? `: ${escHtml(v.meaning)}` : '';
    reasonHtml = `<div class="kz-simple-reason"><b>${escHtml(targetSurface)}</b>${hv}${m} → đọc là <b>(${escHtml(q.correctAnswer)}) ${escHtml(corrValPlain)}</b>.</div>`;
  } else if (qSectionType === 'kanji_write') {
    const v = lookupVocab(corrValPlain, dicts) || lookupVocab(targetSurface, dicts);
    const hv = v?.hv ? ` [${escHtml(v.hv)}]` : '';
    const m = v?.meaning ? `: ${escHtml(v.meaning)}` : '';
    reasonHtml = `<div class="kz-simple-reason">Từ <b>${escHtml(targetSurface)}</b> viết là <b>(${escHtml(q.correctAnswer)}) ${escHtml(corrValPlain)}</b>${hv}${m}.</div>`;
  } else if (qSectionType === 'grammar') {
    const gram = matchGrammarForOption(corrValPlain, dicts);
    if (gram) {
      reasonHtml = `<div class="kz-simple-reason">Dùng mẫu <b>${escHtml(gram.pattern)}</b> (${escHtml(gram.titleVi)}) → chọn <b>(${escHtml(q.correctAnswer)}) ${escHtml(corrValPlain)}</b>.</div>`;
    } else {
      const v = lookupVocab(corrValPlain, dicts);
      reasonHtml = `<div class="kz-simple-reason">Đáp án đúng là <b>(${escHtml(q.correctAnswer)}) ${escHtml(corrValPlain)}</b>${v?.meaning ? ` (${escHtml(v.meaning)})` : ''}.</div>`;
    }
  } else if (qSectionType === 'grammar_star') {
    reasonHtml = `<div class="kz-simple-reason">Cụm đúng ở vị trí ★ là <b>(${escHtml(q.correctAnswer)}) ${escHtml(corrValPlain)}</b>.</div>`;
  } else {
    const v = corrValPlain ? lookupVocab(corrValPlain, dicts) : null;
    const tv = targetSurface ? lookupVocab(targetSurface, dicts) : null;
    if (tv && v && tv.term !== v.term) {
      reasonHtml = `<div class="kz-simple-reason"><b>${escHtml(targetSurface)}</b> (${escHtml(tv.meaning)}) đồng nghĩa với <b>(${escHtml(q.correctAnswer)}) ${escHtml(corrValPlain)}</b> (${escHtml(v.meaning)}).</div>`;
    } else if (v?.meaning) {
      reasonHtml = `<div class="kz-simple-reason">Chọn <b>(${escHtml(q.correctAnswer)}) ${escHtml(corrValPlain)}</b> (${escHtml(v.meaning)}) hợp nghĩa câu.</div>`;
    }
  }
  if (reasonHtml) blocks.push(reasonHtml);

  // 2. Nghĩa các đáp án
  if ((q.options || []).length > 0 && !isStar && !isDokkai && !isListening) {
    const optItems = [];
    for (const opt of q.options) {
      const ov = stripToPlain(opt.value || '');
      if (!ov) continue;
      const isRight = String(opt.id) === String(q.correctAnswer);
      const cls = isRight ? 'kz-opt-row kz-opt-ok' : 'kz-opt-row';
      const mark = isRight ? '✓' : '✗';
      const vHit = lookupVocab(ov, dicts);

      if (vHit?.meaning && (hasKanji(ov) || ov.length <= 10)) {
        const hv = vHit.hv ? ` [${escHtml(vHit.hv)}]` : '';
        optItems.push(`<span class="${cls}">${mark} (${escHtml(opt.id)}) <b>${escHtml(ov)}</b>${hv}: ${escHtml(vHit.meaning)}</span>`);
      } else if (qSectionType === 'kanji_reading' && isHiraganaOnly(cleanSurface(ov))) {
        optItems.push(`<span class="${cls}">${mark} (${escHtml(opt.id)}) <b>${escHtml(ov)}</b>${isRight ? ': cách đọc đúng' : ': cách đọc sai'}</span>`);
      } else {
        optItems.push(`<span class="${cls}">${mark} (${escHtml(opt.id)}) <b>${escHtml(ov)}</b></span>`);
      }
    }
    if (optItems.length > 0) {
      blocks.push(`<div class="kz-simple-opts">${optItems.join('')}</div>`);
    }
  }

  // 3. Các từ Hán tự trong câu & Mẹo nhớ ghép chữ/bộ thủ
  if (compactLevel === 0) {
    const kanjiWords = extractKanjiWordsInQuestion(q, corrValPlain, dicts, isDokkai ? 3 : 5);
    if (kanjiWords.length > 0) {
      const rows = kanjiWords.map((kw) => {
        const tipPart = kw.tip ? ` — <span class="kz-tip">${escHtml(kw.tip)}</span>` : '';
        return `<div class="kz-k-line"><b>${escHtml(kw.word)}</b>${escHtml(kw.reading)}${kw.hv ? ` [<b>${escHtml(kw.hv)}</b>]` : ''}: ${escHtml(kw.meaning)}${tipPart}</div>`;
      });
      blocks.push(`<div class="kz-simple-kanji"><div class="kz-k-title">Hán tự trong câu:</div>${rows.join('')}</div>`);
    }
  }

  // 4. Box Từ vựng trong câu -> Ngữ pháp -> Dịch câu (có sẵn luôn trong đáp án!)
  const filledSentence = cleanStemForTranslation(q.question || '', corrValPlain);
  const scriptRows = [];
  if (!isListening && filledSentence) {
    const vocabs = extractKeySentenceVocab(filledSentence, dicts, 5);
    if (vocabs.length > 0) {
      const vStr = vocabs
        .map((v) => {
          const rd = v.reading && v.reading !== v.word ? ` (${v.reading})` : '';
          return `<b>${escHtml(v.word)}</b>${escHtml(rd)}: ${escHtml(v.meaning)}`;
        })
        .join(' · ');
      scriptRows.push(`<div class="kz-script-row"><b>Từ vựng:</b> ${vStr}</div>`);
    }
    const grams = extractConciseGrammars(filledSentence, isDokkai || isListening ? '' : corrValPlain, dicts, 3);
    if (grams.length > 0) {
      scriptRows.push(`<div class="kz-script-row"><b>Ngữ pháp:</b> ${grams.map((g) => escHtml(g)).join(' · ')}</div>`);
    }
  }

  const preTranslated = legacy?.script || (filledSentence && dicts.translations?.[filledSentence]) || '';
  if (preTranslated) {
    scriptRows.push(`<div class="kz-script-tr">Dịch câu: ${legacy?.script ? preTranslated : escHtml(preTranslated)}</div>`);
  }

  return {
    explanation: blocks.join(''),
    script: scriptRows.join(''),
  };
}

async function main() {
  const onjlptGrammar = await fetchPublicOnjlptGrammar();
  const legacyArchive = loadLegacyArchive();
  const dicts = loadDictionaries(onjlptGrammar);

  let totalQuestions = 0;
  let totalWithExp = 0;
  let totalWithScript = 0;
  let totalAfterBytes = 0;
  let maxDocBytes = 0;
  let maxDocId = '';

  for (const lv of LEVELS) {
    const filePath = path.join(EXAMS_DIR, `jlpt_${lv.toLowerCase()}.json`);
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));

    for (const ex of data.exams || []) {
      const buildPass = (compactLevel) => {
        let expCount = 0;
        let scriptCount = 0;
        let actualQ = 0;
        for (const qs of ex.questionSets || []) {
          qs.title = stripRubyTags(qs.title || '');
          if (qs.content) qs.content = stripRubyTags(qs.content);
          else delete qs.content;
          if (qs.script) qs.script = cleanLegacyScript(qs.script);
          else delete qs.script;
          if (!qs.imageUrl) delete qs.imageUrl;
          if (!qs.audioUrl) delete qs.audioUrl;

          for (const q of qs.questions || []) {
            actualQ++;
            q.question = stripRubyTags(q.question || '');
            if (q.content) q.content = stripRubyTags(q.content);
            else delete q.content;
            if (!q.imageUrl) delete q.imageUrl;
            if (!q.audioUrl) delete q.audioUrl;
            if (q.score === 1) delete q.score;

            for (const opt of q.options || []) {
              opt.value = stripRubyTags(opt.value || '');
            }

            const qKey = normMatchKey(q.question || '');
            let legacy = qKey ? legacyArchive.oldByQ.get(qKey) : null;
            if (!legacy && (q.options || []).length === 4) {
              const optKey = `${lv}|${q.options.map((o) => normMatchKey(o.value || '')).join('|')}`;
              legacy = legacyArchive.oldByOpt.get(optKey) || null;
            }

            const built = buildConciseExplanation({ q, qs, legacy, dicts, compactLevel });
            if (built.explanation) {
              q.explanation = built.explanation;
              expCount++;
            } else {
              delete q.explanation;
            }
            if (built.script) {
              q.script = built.script;
              scriptCount++;
            } else {
              delete q.script;
            }
          }
        }
        ex.actualQuestionCount = actualQ;
        ex.explanationCount = expCount;
        ex.scriptCount = scriptCount;
      };

      buildPass(0);
      let bytes = Buffer.byteLength(JSON.stringify(ex), 'utf8');
      if (bytes > 900000) {
        buildPass(1);
        bytes = Buffer.byteLength(JSON.stringify(ex), 'utf8');
      }
      if (bytes > maxDocBytes) {
        maxDocBytes = bytes;
        maxDocId = ex.id;
      }

      for (const qs of ex.questionSets || []) {
        for (const q of qs.questions || []) {
          totalQuestions++;
          if (q.explanation) totalWithExp++;
          if (q.script) totalWithScript++;
        }
      }
    }

    fs.writeFileSync(filePath, JSON.stringify(data), 'utf8');
    const sz = fs.statSync(filePath).size;
    totalAfterBytes += sz;
    console.log(`Saved ${lv}: ${(sz / 1024 / 1024).toFixed(2)} MB`);
  }

  console.log('=== CONCISE ENRICHMENT SUMMARY ===');
  console.log({
    totalAfterMB: (totalAfterBytes / 1024 / 1024).toFixed(2),
    maxDocBytes,
    maxDocId,
    totalQuestions,
    totalWithExp,
    totalWithScript,
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
