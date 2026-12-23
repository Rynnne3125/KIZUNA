import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import esbuild from 'esbuild';
import { pathToFileURL } from 'node:url';

const bundlePath = path.resolve('build/exam-docx-parser-test.mjs');
await esbuild.build({
  entryPoints: [path.resolve('src/admin/utils/examDocxParser.ts')],
  bundle: true,
  format: 'esm',
  outfile: bundlePath
});

const {
  extractDocxDocumentXml,
  extractParagraphsFromDocumentXml,
  parseJlptExamParagraphs
} = await import(pathToFileURL(bundlePath).href);

test('parses real docs/samples/sample_jlpt_exam_demo.docx with 4 sections, 7 questions, Word underlines & Furigana', async () => {
  const docxPath = path.resolve('../docs/samples/sample_jlpt_exam_demo.docx');
  const buf = fs.readFileSync(docxPath);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);

  const xml = await extractDocxDocumentXml(ab);
  assert.ok(xml.includes('<w:document'));

  const paragraphs = extractParagraphsFromDocumentXml(xml);
  const { exam, warnings } = parseJlptExamParagraphs(paragraphs, 'sample_jlpt_exam_demo.docx');

  assert.equal(warnings.length, 0, `Unexpected warnings: ${warnings.join('; ')}`);
  assert.equal(exam.level, 'N4');
  assert.equal(exam.durationMinutes, 60);
  assert.equal(exam.month, 12);
  assert.equal(exam.year, 2025);
  assert.equal(exam.questionSets.length, 4);
  assert.equal(exam.totalQuestions, 7);

  // Word underline <w:u> preserved as <u>紙</u>
  assert.ok(exam.questionSets[0].questions[0].question.includes('<u>紙</u>'));
  assert.equal(exam.questionSets[0].questions[0].correctAnswer, '2');

  // Furigana 作[つく] converted to <ruby>作<rt>つく</rt></ruby>
  assert.ok(exam.questionSets[1].questions[0].question.includes('<ruby>作<rt>つく</rt></ruby>'));

  // Dokkai passage extracted cleanly
  assert.ok((exam.questionSets[2].content || '').includes('リサさん'));

  // Listening section detected as part=2
  assert.equal(exam.questionSets[3].part, 2);
  assert.equal(exam.questionSets[3].questions.length, 2);
  assert.equal(exam.questionSets[3].questions[0].correctAnswer, '4');
  assert.equal(exam.questionSets[3].questions[1].correctAnswer, '3');
});

test('parses docs/samples/template_jlpt_exam.docx cleanly with 3 starter sections', async () => {
  const docxPath = path.resolve('../docs/samples/template_jlpt_exam.docx');
  const buf = fs.readFileSync(docxPath);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);

  const xml = await extractDocxDocumentXml(ab);
  const paragraphs = extractParagraphsFromDocumentXml(xml);
  const { exam, warnings } = parseJlptExamParagraphs(paragraphs, 'template_jlpt_exam.docx');

  assert.equal(warnings.length, 0);
  assert.equal(exam.questionSets.length, 3);
  assert.equal(exam.totalQuestions, 3);
  assert.equal(exam.questionSets[2].part, 2);
  assert.equal(exam.audioUrl, '');
});
