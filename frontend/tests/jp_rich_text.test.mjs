import test from 'node:test';
import assert from 'node:assert/strict';
import esbuild from 'esbuild';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const bundlePath = path.resolve('build/jp-rich-text-test.mjs');
await esbuild.build({
  entryPoints: [path.resolve('src/admin/utils/jpRichText.ts')],
  bundle: true,
  format: 'esm',
  outfile: bundlePath
});

const {
  htmlToFriendlyJapanese,
  friendlyJapaneseToHtml,
  stripFuriganaFromHtml,
  extractFuriganaTokens,
  updateNthFuriganaInHtml,
  explanationHtmlToPlainText
} = await import(pathToFileURL(bundlePath).href);

test('lossless round-trip on real JLPT sentence with ruby + underline', () => {
  const original =
    '3. <ruby>卒業<rt>そつぎょう</rt></ruby><ruby>式<rt>しき</rt></ruby>には<ruby>生徒<rt>せいと</rt></ruby>の<u><ruby>父母<rt>ちちはは</rt></ruby></u>もたくさん<ruby>来<rt>き</rt></ruby>ていた。';
  const friendly = htmlToFriendlyJapanese(original);
  assert.equal(
    friendly,
    '3. 卒業[そつぎょう]式[しき]には生徒[せいと]の__父母[ちちはは]__もたくさん来[き]ていた。'
  );
  assert.equal(friendlyJapaneseToHtml(friendly), original);
});

test('does not corrupt fill-in-the-blank parentheses or mixed-script ruby', () => {
  const blankQ = '21. あめが ふっているが、どうして ( ) をささないか。';
  assert.equal(friendlyJapaneseToHtml(htmlToFriendlyJapanese(blankQ)), blankQ);

  const mixed = '<ruby>お兄<rt>おにい</rt></ruby>さん';
  const friendly = htmlToFriendlyJapanese(mixed);
  assert.equal(friendly, '{お兄|おにい}さん');
  assert.equal(friendlyJapaneseToHtml(friendly), mixed);
});

test('stripFuriganaFromHtml preserves kanji and underline', () => {
  const original =
    '3. <ruby>卒業<rt>そつぎょう</rt></ruby><ruby>式<rt>しき</rt></ruby>には<u><ruby>父母<rt>ちちはは</rt></ruby></u>が来た。';
  assert.equal(stripFuriganaFromHtml(original), '3. 卒業式には<u>父母</u>が来た。');
});

test('extractFuriganaTokens and updateNthFuriganaInHtml update or remove single reading', () => {
  const html = '<ruby>卒業<rt>そつぎょう</rt></ruby><ruby>式<rt>しき</rt></ruby>';
  const tokens = extractFuriganaTokens(html);
  assert.equal(tokens.length, 2);
  assert.equal(tokens[0].base, '卒業');
  assert.equal(tokens[1].reading, 'しき');

  const updated = updateNthFuriganaInHtml(html, 1, 'しきじょう');
  assert.equal(updated, '<ruby>卒業<rt>そつぎょう</rt></ruby><ruby>式<rt>しきじょう</rt></ruby>');

  const removed = updateNthFuriganaInHtml(html, 0, '');
  assert.equal(removed, '卒業<ruby>式<rt>しき</rt></ruby>');
});

test('explanationHtmlToPlainText produces clean multi-line text', () => {
  const raw =
    '<div class="kz-simple-reason"><b>五万円</b> → đọc là <b>(2) ごまんえん</b>.</div><div class="kz-simple-opts"><span class="kz-opt-row">✗ (1) <b>ごまんねん</b></span><span class="kz-opt-row kz-opt-ok">✓ (2) <b>ごまんえん</b></span></div>';
  const plain = explanationHtmlToPlainText(raw);
  assert.ok(plain.includes('五万円 → đọc là (2) ごまんえん.'));
  assert.ok(plain.includes('✓ (2) ごまんえん'));
  assert.ok(!plain.includes('<div'));
});
