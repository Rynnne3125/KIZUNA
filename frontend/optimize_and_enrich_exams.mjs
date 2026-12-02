import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const DOCS_DIR = path.resolve(process.cwd(), '../docs');
const EXAMS_DIR = path.join(DOCS_DIR, 'exams');
const SEED_PATH = path.join(DOCS_DIR, 'KIZUNA_NEJ_SEED_DATA.json');
const SCRATCH_DIR = 'C:/Users/ACER/.gemini/antigravity/brain/35a4a47c-d3ee-4381-8057-771af4bfb6a7/scratch';
const MAZII_CACHE_PATH = path.join(SCRATCH_DIR, 'mazii_cache.json');
const NLLB_CACHE_PATH = path.join(SCRATCH_DIR, 'qwen_ja_vi_cache.json');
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
          return {
            level: lv,
            pattern: rawTitle,
            titleVi: meaning,
            structure,
            explanation: meaning,
            source: 'onjlpt',
          };
        } catch {
          return null;
        }
      })
    );
    for (const r of results) if (r) grammarEntries.push(r);
  }
  console.log(`Fetched ${grammarEntries.length} public grammar entries from onjlpt.com.`);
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
  console.log(`Legacy c72964c archive indexed: qKeys=${oldByQ.size}, optKeys=${oldByOpt.size}`);
  return { oldByQ, oldByOpt };
}

function loadDictionaries(onjlptGrammar) {
  const seed = JSON.parse(fs.readFileSync(SEED_PATH, 'utf8'));
  const mazii = fs.existsSync(MAZII_CACHE_PATH)
    ? JSON.parse(fs.readFileSync(MAZII_CACHE_PATH, 'utf8'))
    : { words: {}, kanji: {} };
  const nllb = fs.existsSync(NLLB_CACHE_PATH)
    ? JSON.parse(fs.readFileSync(NLLB_CACHE_PATH, 'utf8'))
    : {};

  // 1. Kanji dictionary (merge KIZUNA mnemonicStory + Mazii kanji compDetail)
  const kanjiMap = new Map();
  for (const k of seed.kanji_dictionary || []) {
    if (!k.kanji) continue;
    const mk = mazii.kanji?.[k.kanji];
    kanjiMap.set(k.kanji, {
      kanji: k.kanji,
      hv: (k.sinoVietnamese || mk?.hv || '').trim(),
      meaning: (k.vietnameseMeaning || k.meaning_vi || mk?.m || '').trim(),
      onyomi: (k.onyomi || mk?.on || '').trim(),
      kunyomi: (k.kunyomi || mk?.kun || '').trim(),
      mnemonic: (k.mnemonicStory || '').trim(),
      comp: (mk?.comp || '').trim(),
    });
  }
  for (const [ch, mk] of Object.entries(mazii.kanji || {})) {
    if (!mk || kanjiMap.has(ch)) continue;
    kanjiMap.set(ch, {
      kanji: ch,
      hv: (mk.hv || '').trim(),
      meaning: (mk.m || '').trim(),
      onyomi: (mk.on || '').trim(),
      kunyomi: (mk.kun || '').trim(),
      mnemonic: mk.comp ? `Chiết tự bộ thủ: ${mk.comp}` : '',
      comp: (mk.comp || '').trim(),
    });
  }

  // 2. Vocabulary map (KIZUNA + Mazii)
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
      wordType: (v.wordType || v.part_of_speech || '').trim(),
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
      if (!cleanW || !ex.meaning) continue;
      if (!vocabMap.has(cleanW)) {
        vocabMap.set(cleanW, [
          {
            term: ex.word,
            reading: ex.reading || ex.word,
            hv: '',
            meaning: ex.meaning,
            wordType: ex.type || '',
            rank: levelRank[String(ex.level || k.jlptLevel || 'N5').toUpperCase()] || 5,
            _isExactKanji: true,
          },
        ]);
      }
    }
  }

  for (const [qWord, m] of Object.entries(mazii.words || {})) {
    if (!m || !m.m) continue;
    const cleanQ = cleanSurface(qWord);
    const cleanM = cleanSurface(m.w || qWord);
    const phList = (m.p || '').split(/[\s,、]+/).map((p) => cleanSurface(p)).filter(Boolean);
    const minPre = Math.min(cleanQ.length, cleanM.length);
    const sharesPrefix = minPre >= 2 && cleanQ.slice(0, minPre - 1) === cleanM.slice(0, minPre - 1);
    const isValidHit = cleanM === cleanQ || phList.includes(cleanQ) || sharesPrefix;
    if (!isValidHit) continue;

    const primaryRead = phList[0] || cleanM;
    const conciseMean = m.m
      .split(/[;；]/)
      .map((s) => s.trim())
      .filter((s) => s && !/^con nhỏ$/i.test(s))
      .slice(0, 2)
      .join('; ');
    if (!conciseMean) continue;

    const entry = {
      term: m.w || qWord,
      reading: primaryRead,
      hv: (m.h || '').trim(),
      meaning: conciseMean,
      wordType: '',
      rank: 4,
    };
    addVocab(qWord, entry, cleanM === cleanQ);
    if (m.w && cleanM !== cleanQ) {
      addVocab(m.w, entry, true);
    }
  }

  for (const [, list] of vocabMap.entries()) {
    list.sort((a, b) => {
      if (a._isExactKanji !== b._isExactKanji) return a._isExactKanji ? -1 : 1;
      if (Boolean(a.hv) !== Boolean(b.hv)) return a.hv ? -1 : 1;
      return a.rank - b.rank;
    });
  }

  // 3. Grammar list
  const grammarList = [];
  const seenGram = new Set();
  const pushGrammar = (g) => {
    const pats = String(g.pattern || '')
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
      pattern: g.pattern,
      titleVi: g.titleVi,
      structure: g.structure || '',
      nuanceReason: g.nuanceReason || '',
      commonMistake: g.commonMistake || '',
      explanation: g.explanation || '',
      keys: [...new Set(pats)],
    });
  };

  for (const g of seed.grammar_items || []) {
    pushGrammar({
      pattern: g.pattern,
      titleVi: g.titleVi,
      structure: g.structure,
      nuanceReason: g.nuanceReason,
      commonMistake: g.commonMistake,
      explanation: g.explanation,
    });
  }
  for (const g of onjlptGrammar) pushGrammar(g);
  grammarList.sort((a, b) => {
    const maxA = Math.max(...a.keys.map((k) => k.length));
    const maxB = Math.max(...b.keys.map((k) => k.length));
    return maxB - maxA;
  });

  console.log(
    `Loaded dicts -> vocabKeys=${vocabMap.size}, kanji=${kanjiMap.size}, grammar=${grammarList.length}, nllb=${Object.keys(nllb).length}`
  );
  return { kanjiMap, vocabMap, grammarList, nllb };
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
    ['ています', ['る', 'う', 'く']],
    ['ている', ['る', 'て', '']],
    ['ない', ['る', 'う']],
    ['なかった', ['る', 'う']],
    ['かった', ['い']],
    ['くない', ['い']],
    ['くて', ['い']],
    ['く', ['い']],
    ['た', ['る', 'う', 'く', 'す', 'つ', 'む', 'ぶ', 'ぬ']],
    ['て', ['る', 'う', 'く', 'す', 'つ', 'む', 'ぶ', 'ぬ']],
    ['だ', ['む', 'ぶ', 'ぬ', 'ぐ']],
    ['で', ['む', 'ぶ', 'ぬ', 'ぐ']],
    ['った', ['う', 'つ', 'る']],
    ['って', ['う', 'つ', 'る']],
    ['いた', ['く']],
    ['いて', ['く']],
    ['いだ', ['ぐ']],
    ['いで', ['ぐ']],
    ['した', ['す', 'する']],
    ['して', ['す', 'する']],
    ['する', ['']],
    ['な', ['']],
    ['に', ['']],
    ['さ', ['い', '']],
    ['的', ['']],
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

function getKanjiDetails(text, dicts) {
  const chars = [...new Set([...cleanSurface(text)].filter((c) => dicts.kanjiMap.has(c)))];
  return chars.map((c) => dicts.kanjiMap.get(c));
}

function findSentenceGrammars(filledSentence, corrOptPlain, dicts, limit = 4) {
  const matched = [];
  const seenPat = new Set();
  const optClean = cleanSurface(corrOptPlain);

  // 1. Check option-matched grammar first (if grammar question)
  if (optClean) {
    for (const g of dicts.grammarList) {
      if (g.keys.some((k) => k.length >= 2 && (optClean === k || optClean.includes(k)))) {
        seenPat.add(g.pattern);
        matched.push({ pattern: g.pattern, meaning: g.titleVi, structure: g.structure, nuance: g.nuanceReason, mistake: g.commonMistake, isPrimary: true });
        break;
      }
    }
  }

  // 2. Scan full sentence for multi-char JLPT grammar patterns (length >= 2 or with Kanji)
  for (const g of dicts.grammarList) {
    if (matched.length >= limit) break;
    if (seenPat.has(g.pattern)) continue;
    for (const key of g.keys) {
      if (key.length < 2 && !hasKanji(key)) continue;
      // Avoid noisy generic matches unless exact particle-plus-kana marker >= 3 chars
      if (key.length === 2 && isHiraganaOnly(key) && !['から', 'まで', 'より', 'ほど', 'だけ', 'しか', 'ばかり', 'ため', 'のに', 'ので', 'ても', 'でも', 'なら', 'たら', 'ては', 'ずは', 'つつ', 'まま', 'わけ', 'はず', 'そう', 'よう', 'たい', 'ない', 'ます'].includes(key)) {
        continue;
      }
      if (filledSentence.includes(key)) {
        seenPat.add(g.pattern);
        matched.push({ pattern: g.pattern, meaning: g.titleVi, structure: g.structure, nuance: g.nuanceReason, mistake: g.commonMistake, isPrimary: false });
        break;
      }
    }
  }

  // 3. Fallback / complement with core sentence particle functions if fewer than 2 patterns found
  const CORE_PARTICLES = [
    ['あります', '～があります: có (vật vô tri/sự việc)'],
    ['います', '～がいます: có (người/động vật) hoặc ～ている (đang diễn ra)'],
    ['てください', '～てください: hãy/vui lòng làm gì đó'],
    ['ています', '～ています: đang diễn ra / trạng thái duy trì'],
    ['ましょう', '～ましょう: hãy cùng làm ~'],
    ['たいです', '～たいです: muốn làm ~'],
    ['は', 'は (wa): trợ từ đánh dấu chủ đề câu'],
    ['が', 'が (ga): trợ từ đánh dấu chủ ngữ / đối tượng'],
    ['を', 'を (o/wo): trợ từ chỉ tân ngữ trực tiếp'],
    ['に', 'に (ni): trợ từ chỉ vị trí tồn tại / thời điểm / đích đến'],
    ['で', 'で (de): trợ từ chỉ nơi diễn ra hành động / phương tiện'],
    ['へ', 'へ (e): trợ từ chỉ phương hướng di chuyển'],
    ['の', 'の (no): trợ từ nối danh từ / sở hữu ("của")'],
    ['と', 'と (to): và / cùng với / trích dẫn'],
    ['も', 'も (mo): cũng'],
  ];
  for (const [token, desc] of CORE_PARTICLES) {
    if (matched.length >= limit) break;
    if (filledSentence.includes(token) && !seenPat.has(token)) {
      seenPat.add(token);
      matched.push({ pattern: token, meaning: desc, structure: '', nuance: '', mistake: '', isPrimary: false });
    }
  }

  return matched;
}

function analyzeSentenceTokens(sentence, dicts) {
  if (!sentence) return [];
  const AUX_AND_PARTICLES = [
    'ていました', 'ています', 'ていない', 'ていません', 'てください', 'てもいい',
    'なければ', 'ませんか', 'ませんでした', 'ました', 'ません', 'ましょう',
    'でしたら', 'でしょう', 'ている', 'ていた', 'てみる', 'てみない', 'ておく', 'てある',
    'かった', 'くない', 'くなかった', 'かったら',
    'によると', 'について', 'に対して', 'によって', 'にとって', 'のために',
    'のです', 'んです', 'ながら', 'ばかり', 'けれど', 'しかし', 'とても', 'ずっと',
    'ました', 'ます', 'です', 'でした', 'たいです', 'たい', 'した', 'して', 'いた', 'とき',
    'から', 'まで', 'より', 'ので', 'のに', 'ため', 'よう', 'そう', 'はず', 'わけ',
    'ない', 'ある', 'いる', 'する', 'なる',
    'は', 'が', 'を', 'に', 'で', 'へ', 'と', 'も', 'の', 'か', 'や', 'ね', 'よ', 'て', 'た', 'だ'
  ];
  const AUX_GLOSS = {
    'ていました': 'đã đang ~', 'ています': 'đang ~ / trạng thái', 'ていない': 'chưa/không đang ~',
    'ていません': 'chưa/không đang ~', 'てください': 'hãy/vui lòng ~', 'てもいい': 'có thể/được phép ~',
    'なければ': 'nếu không ~', 'ませんか': 'không ~ sao? / cùng ~ nhé', 'ませんでした': 'đã không ~',
    'ました': 'đã ~ (quá khứ lịch sự)', 'ません': 'không ~ (phủ định lịch sự)', 'ましょう': 'hãy cùng ~',
    'でしたら': 'nếu là ~', 'でしょう': 'có lẽ / chắc là', 'ている': 'đang ~ / trạng thái',
    'ていた': 'đã đang ~', 'てみる': 'thử ~', 'てみない': 'thử ~ xem không?', 'ておく': 'làm sẵn ~', 'てある': 'được ~ sẵn',
    'かった': 'đã ~ (tính từ -i)', 'くない': 'không ~ (tính từ -i)', 'くなかった': 'đã không ~', 'かったら': 'nếu ~',
    'によると': 'theo nguồn tin của ~', 'について': 'về vấn đề ~', 'に対して': 'đối với ~',
    'によって': 'bởi / tùy theo ~', 'にとって': 'đối với (lập trường) ~', 'のために': 'vì / để ~',
    'のです': 'giải thích/nhấn mạnh', 'んです': 'giải thích/nhấn mạnh', 'ながら': 'vừa ~ vừa',
    'ばかり': 'toàn là / vừa mới', 'けれど': 'nhưng mà', 'しかし': 'tuy nhiên', 'とても': 'rất', 'ずっと': 'suốt / hơn nhiều',
    'ます': 'đuôi V lịch sự', 'です': 'là (lịch sự)', 'でした': 'đã là',
    'たいです': 'muốn ~', 'たい': 'muốn ~', 'した': 'đã làm (quá khứ của する)', 'して': 'làm / ở trạng thái', 'いた': 'đã ở / đang', 'とき': 'khi, lúc',
    'から': 'từ / bởi vì', 'まで': 'đến / cho tới', 'より': 'hơn (so sánh)', 'ので': 'vì (khách quan)',
    'のに': 'mặc dù', 'ため': 'vì / để', 'よう': 'như là / để', 'そう': 'có vẻ / nghe nói',
    'はず': 'chắc chắn là', 'わけ': 'lý do / lẽ ra', 'ない': 'không (phủ định)',
    'ある': 'có (đồ vật/sự việc)', 'いる': 'có/ở (người/động vật)', 'する': 'làm', 'なる': 'trở nên',
    'は': 'trợ từ chủ đề', 'が': 'trợ từ chủ ngữ', 'を': 'tân ngữ trực tiếp',
    'に': 'tại / vào lúc / hướng tới', 'で': 'ở (nơi hành động) / bằng', 'へ': 'hướng tới',
    'と': 'và / cùng với / trích dẫn', 'も': 'cũng', 'の': 'của / nối danh từ',
    'か': 'hỏi / hoặc', 'や': 'và (liệt kê)', 'ね': 'nhỉ', 'よ': 'đấy/nhé',
    'て': 'nối động từ/câu', 'た': 'quá khứ (thể thường)', 'だ': 'là (thể thường)'
  };
  const ADVERB_OR_COMPOUND_PREFIX = ['とても', 'ずっと', 'ときどき', 'たくさん', 'たとえば', 'ところ', 'とき'];
  const BOUNDARY_CHARS = new Set(['は','が','を','に','で','へ','と','も','の','か','や','ね','よ','て','、','。','？','！','「','」','（','）','(',')',' ','　']);

  const parts = [];
  let i = 0;
  let prevWasToken = false;

  while (i < sentence.length && parts.length < 18) {
    const ch = sentence[i];
    if (/[\s　。、．，・！？「」『』（）\(\)\[\]【】0-9０-９]/.test(ch)) {
      prevWasToken = false;
      i++;
      continue;
    }

    // 0. Katakana proper name before honorific/place suffix (サイさん, X社, T村, S市)
    const honorMatch = sentence.slice(i).match(/^([\u30a0-\u30ff]{1,8}|[A-Za-z]{1,4})(さん|くん|ちゃん|氏|先生|駅|市|社|村|町)/);
    if (honorMatch) {
      parts.push({ token: honorMatch[0], gloss: `tên riêng/địa danh "${honorMatch[1]}"` });
      prevWasToken = true;
      i += honorMatch[0].length;
      continue;
    }

    // 1. After an already-matched word, check standalone grammatical particle FIRST
    //    UNLESS it starts a longer known adverb/noun like とても, ずっと, とき!
    const startsAdverb = ADVERB_OR_COMPOUND_PREFIX.some((adv) => sentence.startsWith(adv, i));
    if (prevWasToken && !startsAdverb && BOUNDARY_CHARS.has(ch) && AUX_GLOSS[ch]) {
      // Check multi-char compound grammar particle first (e.g., によると, について, から, まで, ている, ます, です...)
      let multiAux = null;
      for (const ap of AUX_AND_PARTICLES) {
        if (ap.length >= 2 && sentence.startsWith(ap, i)) {
          multiAux = ap;
          break;
        }
      }
      if (multiAux) {
        parts.push({ token: multiAux, gloss: AUX_GLOSS[multiAux] });
        prevWasToken = false;
        i += multiAux.length;
        continue;
      }
      parts.push({ token: ch, gloss: AUX_GLOSS[ch] });
      prevWasToken = false;
      i += 1;
      continue;
    }

    // 2. Check multi-char auxiliary / grammar marker (len >= 2) if starting at verb-stem ending or clause boundary
    let auxFirst = null;
    for (const ap of AUX_AND_PARTICLES) {
      if (ap.length >= 2 && sentence.startsWith(ap, i)) {
        auxFirst = ap;
        break;
      }
    }
    if (auxFirst && (auxFirst.length >= 3 || prevWasToken || i + auxFirst.length >= sentence.length || BOUNDARY_CHARS.has(sentence[i + auxFirst.length]))) {
      parts.push({ token: auxFirst, gloss: AUX_GLOSS[auxFirst] });
      prevWasToken = false;
      i += auxFirst.length;
      continue;
    }

    // 3. Greedy longest vocab match up to 8 chars (strict boundary check for pure-hiragana words!)
    let matched = null;
    const maxLen = Math.min(8, sentence.length - i);
    for (let len = maxLen; len >= 1; len--) {
      const sub = sentence.slice(i, i + len);
      if (len === 1 && !hasKanji(sub)) continue;
      if (len === 1 && i + 1 < sentence.length && hasKanji(sentence[i + 1])) continue;
      if (len >= 2 && /[はがをにでへとも]$/.test(sub) && !sub.endsWith('な')) continue;
      const vHit = dicts.vocabMap.get(sub);
      if (vHit && vHit.length) {
        const isPureKana = isHiraganaOnly(sub);
        if (isPureKana) {
          if (len < 2) continue;
          const nextCh = sentence[i + len] || '';
          const nextIsBoundary = !nextCh || BOUNDARY_CHARS.has(nextCh) || AUX_AND_PARTICLES.some((ap) => ap.length >= 2 && sentence.startsWith(ap, i + len));
          // Pure hiragana matches ONLY when ending cleanly at a boundary or sentence end (or len >= 4 exact hiragana word)
          if (!nextIsBoundary && len < 4) continue;
        }
        if (hasKanji(sub) || /[\u30a0-\u30ff]{2,}/.test(sub) || len >= 2) {
          const cleanMean = vHit[0].meaning
            .split(/[;；]/)
            .map((s) => s.trim())
            .filter((s) => s && !/^con nhỏ$/i.test(s))
            .slice(0, 2)
            .join(', ') || vHit[0].meaning.split(/[;,/]/)[0].trim();
          matched = { token: sub, gloss: cleanMean, len };
          break;
        }
      }
    }

    if (!matched) {
      for (let len = Math.min(7, sentence.length - i); len >= 3; len--) {
        const sub = sentence.slice(i, i + len);
        if (!hasKanji(sub[0])) continue;
        const vHit = lookupVocab(sub, dicts);
        if (vHit && vHit.meaning) {
          const shortMean = vHit.meaning.split(/[;,/]/)[0].trim();
          matched = { token: sub, gloss: shortMean, len };
          break;
        }
      }
    }

    if (matched) {
      parts.push({ token: matched.token, gloss: matched.gloss });
      prevWasToken = true;
      i += matched.len;
      continue;
    }

    // 4. Single particle fallback
    if (AUX_GLOSS[ch]) {
      parts.push({ token: ch, gloss: AUX_GLOSS[ch] });
      prevWasToken = false;
      i++;
      continue;
    }

    // 5. Fallback single kanji
    if (hasKanji(ch) && dicts.kanjiMap.has(ch)) {
      const kd = dicts.kanjiMap.get(ch);
      parts.push({ token: ch, gloss: kd.meaning.split(/[,;]/)[0].trim() });
      prevWasToken = true;
    }
    i++;
  }
  return parts;
}

function buildOptionMeaningRow(opt, q, qSectionType, targetSurface, dicts) {
  const ovRaw = stripToPlain(opt.value || '');
  const isRight = String(opt.id) === String(q.correctAnswer);
  const badge = isRight ? '✓' : '✗';
  const cls = isRight ? 'kz-opt-row kz-opt-ok' : 'kz-opt-row';

  if (!ovRaw) {
    return `<div class="${cls}"><b>${badge} (${escHtml(opt.id)})</b> <i>(Phương án chọn trên ảnh/audio)</i></div>`;
  }

  const ovClean = cleanSurface(ovRaw);
  const vHit = lookupVocab(ovRaw, dicts);
  const phraseTr = dicts.nllb?.[ovClean] || '';

  let detail = '';
  if (vHit && vHit.meaning && (hasKanji(ovRaw) || ovRaw.length <= 12)) {
    const rd = vHit.reading && vHit.reading !== ovClean ? ` (${vHit.reading})` : '';
    const hv = vHit.hv ? ` [${vHit.hv}]` : '';
    detail = `${escHtml(rd)}${escHtml(hv)}: ${escHtml(vHit.meaning)}`;
  } else if (phraseTr && ovRaw.length >= 5) {
    detail = `: ${escHtml(phraseTr)}`;
  } else if (hasKanji(ovRaw)) {
    const ks = getKanjiDetails(ovRaw, dicts);
    if (ks.length) {
      detail = `: ${ks.map((k) => `${escHtml(k.kanji)}(${escHtml(k.hv || '?')}: ${escHtml(k.meaning.split(/[,;]/)[0])})`).join(' + ')}`;
    }
  } else if (qSectionType === 'kanji_reading' && isHiraganaOnly(ovClean)) {
    const corrOpt = q.options?.[Number(q.correctAnswer) - 1];
    const corrRead = cleanSurface(corrOpt?.value || '');
    if (isRight) {
      const tHit = lookupVocab(targetSurface, dicts);
      const ks = getKanjiDetails(targetSurface, dicts);
      const hv = tHit?.hv || ks.map((k) => k.hv).filter(Boolean).join(' ');
      const mean = tHit?.meaning || ks.map((k) => k.meaning.split(/[,;]/)[0]).join(' + ');
      detail = `${hv ? ` [${escHtml(hv)}]` : ''}: cách đọc đúng của <b>${escHtml(targetSurface)}</b>${mean ? ` (${escHtml(mean)})` : ''}`;
    } else {
      const altVocab = lookupVocab(ovClean, dicts);
      const altNote = altVocab && altVocab.meaning ? ` (dễ nhầm với "${escHtml(altVocab.term)}": ${escHtml(altVocab.meaning)})` : '';
      detail = `: âm đọc gây nhiễu${altNote}, khác âm chuẩn <b>${escHtml(corrRead)}</b> của <b>${escHtml(targetSurface)}</b>`;
    }
  } else if (vHit?.meaning) {
    detail = `: ${escHtml(vHit.meaning)}`;
  } else if (phraseTr) {
    detail = `: ${escHtml(phraseTr)}`;
  } else {
    const phraseParts = analyzeSentenceTokens(cleanSurface(ovRaw), dicts);
    if (phraseParts.length >= 1) {
      detail = `: ${phraseParts.map((p) => `${escHtml(p.token)} (${escHtml(p.gloss)})`).join(' · ')}`;
    } else {
      detail = isRight ? ': phương án phù hợp nhất với ngữ cảnh câu' : ': không phù hợp với ngữ cảnh/cấu trúc câu';
    }
  }

  return `<div class="${cls}"><b>${badge} (${escHtml(opt.id)}) ${escHtml(ovRaw)}</b>${detail}</div>`;
}

function buildFourPartContent({ q, qs, legacy, dicts, compactLevel = 0 }) {
  const corrIdx = Number(q.correctAnswer) - 1;
  const corrOpt = q.options?.[corrIdx];
  const corrValPlain = corrOpt ? stripToPlain(corrOpt.value) : '';
  const uMatch = (q.question || '').match(/<u>([\s\S]*?)<\/u>/i);
  const targetSurface = uMatch ? cleanSurface(uMatch[1]) : '';
  const title = qs.title || '';
  const isListening = qs.part === 2 || qs.part === '2' || qs.part === 'LISTENING' || qs.sectionCode === 'listening';
  const isDokkai = Boolean(qs.content || q.content);
  const isStar = title.includes('★') || (q.question || '').includes('★');

  // Determine exact question subtype
  let qSectionType = 'vocab';
  if (isListening) qSectionType = 'listening';
  else if (isDokkai) qSectionType = 'dokkai';
  else if (isStar) qSectionType = 'grammar_star';
  else if (qs.sectionCode === 'grammar_reading') qSectionType = 'grammar';
  else if (uMatch && q.options?.every((o) => isHiraganaOnly(cleanSurface(o.value)))) qSectionType = 'kanji_reading';
  else if (uMatch && isHiraganaOnly(targetSurface)) qSectionType = 'kanji_write';

  const filledSentence = cleanStemForTranslation(q.question || '', corrValPlain);
  const grams = !isListening && filledSentence
    ? findSentenceGrammars(filledSentence, corrValPlain, dicts, compactLevel > 0 ? 2 : 4)
    : [];

  // =========================================================================
  // 1. LÝ DO ĐÁP ÁN ĐÚNG (HÁN TỰ & CÁCH NHỚ)
  // =========================================================================
  const reasonLines = [];
  if (legacy?.exp) {
    reasonLines.push(`<div class="kizuna-exp-legacy">${legacy.exp}</div>`);
  }

  const primaryWord =
    qSectionType === 'kanji_reading'
      ? targetSurface
      : (hasKanji(corrValPlain) ? cleanSurface(corrValPlain) : targetSurface || cleanSurface(corrValPlain));
  const primaryVocab = primaryWord ? lookupVocab(primaryWord, dicts) : null;

  if (!legacy?.exp) {
    if (qSectionType === 'kanji_reading') {
      const hv = primaryVocab?.hv || '';
      const mean = primaryVocab?.meaning || '';
      reasonLines.push(
        `Từ gạch chân <b>${escHtml(targetSurface)}</b> đọc đúng là <b>(${escHtml(q.correctAnswer)}) ${escHtml(corrValPlain)}</b>${hv ? ` (Hán Việt: <b>${escHtml(hv)}</b>)` : ''}${mean ? ` — nghĩa là <i>"${escHtml(mean)}"</i>` : ''}.`
      );
    } else if (qSectionType === 'kanji_write') {
      const corrK = getKanjiDetails(corrValPlain, dicts);
      const hv = primaryVocab?.hv || corrK.map((k) => k.hv).filter(Boolean).join(' ');
      const mean = primaryVocab?.meaning || corrK.map((k) => k.meaning).join(' + ');
      reasonLines.push(
        `Từ gạch chân <b>${escHtml(targetSurface)}</b> viết bằng chữ Hán là <b>(${escHtml(q.correctAnswer)}) ${escHtml(corrValPlain)}</b>${hv ? ` (Hán Việt: <b>${escHtml(hv)}</b>)` : ''}${mean ? ` — nghĩa: <i>"${escHtml(mean)}"</i>` : ''}.`
      );
    } else if (qSectionType === 'grammar_star') {
      reasonLines.push(
        `Trong cấu trúc ghép câu có dấu <b>★</b>, cụm đứng đúng tại vị trí ★ là <b>(${escHtml(q.correctAnswer)}) ${escHtml(corrValPlain)}</b> để liên kết mạch trợ từ và vị ngữ hoàn chỉnh.`
      );
    } else if (qSectionType === 'grammar') {
      const g0 = grams.find((g) => g.isPrimary) || grams[0];
      if (g0) {
        reasonLines.push(
          `Chọn <b>(${escHtml(q.correctAnswer)}) ${escHtml(corrValPlain)}</b> theo mẫu ngữ pháp <b>${escHtml(g0.pattern)}</b> (${escHtml(g0.meaning)})${g0.nuance ? ` — <i>${escHtml(g0.nuance)}</i>` : ''}.`
        );
      } else {
        reasonLines.push(
          `Phương án <b>(${escHtml(q.correctAnswer)}) ${escHtml(corrValPlain)}</b> kết hợp đúng nhất về mặt ngữ pháp và ý nghĩa với vế câu cho trước.`
        );
      }
    } else {
      const v0 = lookupVocab(corrValPlain, dicts);
      const t0 = targetSurface ? lookupVocab(targetSurface, dicts) : null;
      if (t0 && v0 && t0.term !== v0.term) {
        reasonLines.push(
          `Từ gạch chân <b>${escHtml(targetSurface)}</b> (${escHtml(t0.meaning)}) đồng nghĩa / tương ứng nhất với <b>(${escHtml(q.correctAnswer)}) ${escHtml(corrValPlain)}</b> (${escHtml(v0.meaning)}).`
        );
      } else if (v0) {
        reasonLines.push(
          `Đáp án đúng là <b>(${escHtml(q.correctAnswer)}) ${escHtml(corrValPlain)}</b>${v0.hv ? ` [${escHtml(v0.hv)}]` : ''}: <i>"${escHtml(v0.meaning)}"</i> — khớp đúng ngữ cảnh câu.`
        );
      } else {
        reasonLines.push(
          `Đáp án đúng là <b>(${escHtml(q.correctAnswer)}) ${escHtml(corrValPlain || q.correctAnswer)}</b>.`
        );
      }
    }
  }

  // Kanji & Mnemonic Story box (for target/answer kanji!)
  const kanjiSourceText = [targetSurface, hasKanji(corrValPlain) ? corrValPlain : ''].filter(Boolean).join('');
  const kanjiDetails = kanjiSourceText ? getKanjiDetails(kanjiSourceText, dicts) : [];
  if (kanjiDetails.length && compactLevel < 2) {
    const kItems = kanjiDetails.slice(0, compactLevel > 0 ? 2 : 4).map((kd) => {
      const readings = [kd.onyomi ? `On: ${kd.onyomi}` : '', kd.kunyomi ? `Kun: ${kd.kunyomi}` : '']
        .filter(Boolean)
        .join(' · ');
      const mnem = kd.mnemonic
        ? `<div class="kz-mnem">Cách nhớ: ${escHtml(compactLevel > 0 ? kd.mnemonic.slice(0, 140) : kd.mnemonic)}</div>`
        : '';
      return `<div class="kz-kitem"><b>${escHtml(kd.kanji)} (${escHtml(kd.hv || '?')} — ${escHtml(kd.meaning)})</b>${readings ? ` <small>[${escHtml(readings)}]</small>` : ''}${mnem}</div>`;
    });
    reasonLines.push(`<div class="kz-kbox">${kItems.join('')}</div>`);
  }

  const sec1 = `<div class="kz-sec"><div class="kz-hd">1. Lý do đúng · Hán tự & Cách nhớ</div>${reasonLines.join('')}</div>`;

  // =========================================================================
  // 2. NGHĨA TỪ VỰNG (CẢ 4 ĐÁP ÁN)
  // =========================================================================
  let sec2 = '';
  if ((q.options || []).length > 0) {
    const optRows = q.options.map((opt) =>
      buildOptionMeaningRow(opt, q, qSectionType, targetSurface, dicts)
    );
    sec2 = `<div class="kz-sec"><div class="kz-hd">2. Nghĩa cả 4 phương án</div><div class="kz-opt-list">${optRows.join('')}</div></div>`;
  }

  // =========================================================================
  // 3. NGỮ PHÁP TRONG CÂU
  // =========================================================================
  let sec3 = '';
  if (grams.length > 0) {
    const gramRows = grams.map((g) => {
      const st = g.structure ? ` · Cấu trúc: <code>${escHtml(g.structure)}</code>` : '';
      const mis = !compactLevel && g.mistake ? ` · <i>Lưu ý: ${escHtml(g.mistake.slice(0, 140))}</i>` : '';
      return `<div class="kz-gram-item"><b>${escHtml(g.pattern)}</b>: ${escHtml(g.meaning)}${st}${mis}</div>`;
    });
    sec3 = `<div class="kz-sec"><div class="kz-hd">3. Ngữ pháp trong câu</div>${gramRows.join('')}</div>`;
  } else if (!isListening && filledSentence) {
    sec3 = `<div class="kz-sec"><div class="kz-hd">3. Ngữ pháp trong câu</div><div class="kz-gram-item">Câu đơn trần thuật chuẩn JLPT (${escHtml(qs.sectionCode || 'Kiến thức ngôn ngữ')}).</div></div>`;
  }

  const explanationHtml = [sec1, sec2, sec3].filter(Boolean).join('');

  // =========================================================================
  // 4. BẢN DỊCH CỦA CÂU CÓ PHÂN TÍCH (Lưu vào q.script)
  // =========================================================================
  const scriptParts = [];
  const legacyScript = legacy?.script || '';
  const nllbSentence = filledSentence ? (dicts.nllb?.[filledSentence] || '') : '';
  const tokens = !isListening && filledSentence ? analyzeSentenceTokens(filledSentence, dicts) : [];

  if (legacyScript) {
    scriptParts.push(`<div class="kz-tr-main">${legacyScript}</div>`);
  } else if (nllbSentence) {
    scriptParts.push(`<div class="kz-tr-main">Dịch câu: ${escHtml(nllbSentence)}</div>`);
  }

  if (tokens.length >= 2 && compactLevel === 0) {
    const chips = tokens
      .map((t) => `<span class="kz-chip"><b>${escHtml(t.token)}</b> (${escHtml(t.gloss)})</span>`)
      .join(' + ');
    scriptParts.push(`<div class="kz-ana"><b>Phân tích cấu trúc từng cụm:</b> ${chips}</div>`);
  }

  return {
    explanation: explanationHtml,
    script: scriptParts.join(''),
  };
}

async function main() {
  const onjlptGrammar = await fetchPublicOnjlptGrammar();
  const legacyArchive = loadLegacyArchive();
  const dicts = loadDictionaries(onjlptGrammar);

  let totalQuestions = 0;
  let totalWithReason = 0;
  let totalWith4Opts = 0;
  let totalWithGram = 0;
  let totalWithTrans = 0;
  let totalAfterBytes = 0;
  let maxDocBytes = 0;
  let maxDocId = '';

  for (const lv of LEVELS) {
    const filePath = path.join(EXAMS_DIR, `jlpt_${lv.toLowerCase()}.json`);
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));

    for (const ex of data.exams || []) {
      const buildExamPass = (compactLevel) => {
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

            const built = buildFourPartContent({ q, qs, legacy, dicts, compactLevel });
            q.explanation = built.explanation;
            if (built.explanation) expCount++;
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

      // Guard Firestore 1MB doc limit cleanly
      buildExamPass(0);
      let bytes = Buffer.byteLength(JSON.stringify(ex), 'utf8');
      if (bytes > 940000) {
        buildExamPass(1);
        bytes = Buffer.byteLength(JSON.stringify(ex), 'utf8');
      }
      if (bytes > 940000) {
        buildExamPass(2);
        bytes = Buffer.byteLength(JSON.stringify(ex), 'utf8');
      }

      if (bytes > maxDocBytes) {
        maxDocBytes = bytes;
        maxDocId = ex.id;
      }

      for (const qs of ex.questionSets || []) {
        for (const q of qs.questions || []) {
          totalQuestions++;
          if (q.explanation?.includes('1. Lý do đúng')) totalWithReason++;
          if (q.explanation?.includes('2. Nghĩa cả 4 phương án')) totalWith4Opts++;
          if (q.explanation?.includes('3. Ngữ pháp trong câu')) totalWithGram++;
          if (q.script) totalWithTrans++;
        }
      }
    }

    fs.writeFileSync(filePath, JSON.stringify(data), 'utf8');
    const sz = fs.statSync(filePath).size;
    totalAfterBytes += sz;
    console.log(`Saved ${lv}: ${(sz / 1024 / 1024).toFixed(2)} MB`);
  }

  console.log('=== 4-SECTION ENRICHMENT SUMMARY ===');
  console.log({
    totalAfterMB: (totalAfterBytes / 1024 / 1024).toFixed(2),
    maxDocBytes,
    maxDocId,
    totalQuestions,
    totalWithReason,
    totalWith4Opts,
    totalWithGram,
    totalWithTrans,
  });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
