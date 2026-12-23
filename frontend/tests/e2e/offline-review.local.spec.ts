import { expect, test } from '@playwright/test';
import { DIAGNOSTIC_QUESTION_SETS } from '../../src/user/data/placementQuestionBank';
import { supplementalPlacementQuestions } from '../../src/user/data/placementSupplementalQuestions';
import { MILESTONES_CATALOG, STAGES_CATALOG } from '../../src/user/data/roadmapCatalog';

test('real E5 ranks saved placement mistakes with browser networking disabled', async ({ page, context }) => {
  test.skip(!process.env.KIZUNA_E5_LOCAL, 'Requires the local ONNX and WASM assets.');
  test.setTimeout(120_000);
  page.setDefaultTimeout(12_000);
  page.on('pageerror', error => console.log(error.message));
  page.on('console', message => {
    if (message.type() === 'error') console.log(message.text());
  });
  await page.route('**/api/v1/system/status', route => route.fulfill({ json: {
    success: true, data: { maintenanceMode: false, allowNewRegistrations: true, aiSenseiEnabled: true }
  } }));
  await page.route('**/api/v1/placement/assessment', route => route.fulfill({ status: 503 }));
  await page.addInitScript(({ stages, milestones }) => {
    Math.random = () => 0;
    const exp = Date.now() + 600_000;
    localStorage.setItem('kizuna_token', 'e2e_session_token');
    localStorage.setItem('kizuna_backend_jwt', 'e2e_backend_jwt');
    localStorage.setItem('kizuna_session_expires_at', String(exp));
    localStorage.setItem('kizuna_user', JSON.stringify({
      id: 'review_test', fullName: 'Review Test', email: 'review@example.test', role: 'ROLE_USER', level: 'N5'
    }));
    sessionStorage.setItem('kizuna_stages_cache', JSON.stringify({ data: stages, exp }));
    sessionStorage.setItem('kizuna_milestones_cache_all', JSON.stringify({ data: milestones, exp }));
  }, { stages: STAGES_CATALOG, milestones: MILESTONES_CATALOG });
  await page.goto('http://127.0.0.1:5189/home');
  await page.getByRole('button', { name: 'Làm bài test xếp lớp' }).click();
  await page.getByRole('button', { name: 'Tiếp tục' }).click();
  await page.getByRole('button', { name: 'Tiếp tục' }).click();
  await page.getByLabel('Lần gần nhất bạn học tiếng Nhật là khi nào?').selectOption('currently');
  await page.getByLabel('Bạn có thể học tiếng Nhật bao nhiêu giờ mỗi tuần?').selectOption('3_to_7h');
  await page.getByRole('button', { name: 'Tiếp tục' }).click();
  await page.getByRole('button', { name: /Chinh phục kỳ thi JLPT/ }).click();
  await page.getByRole('button', { name: 'Bắt đầu bài trắc nghiệm' }).click();
  const questions = (['N5', 'N4'] as const).flatMap(level => [
      ...DIAGNOSTIC_QUESTION_SETS[0].questions.filter(question => question.level === level),
      ...supplementalPlacementQuestions(level)
    ]);
  for (const [index, question] of questions.entries()) {
    const option = question.options.find(item => (item.key === question.correctAnswer) === (question.level === 'N5'))!;
    await page.getByRole('button').filter({ has: page.getByText(option.text, { exact: true }) }).click();
    await page.getByRole('button', { name: 'Kiểm tra đáp án' }).click();
    await page.getByRole('button', { name: questions[index + 1]?.level !== question.level ? 'Hoàn thành chặng' : 'Câu tiếp theo' }).click();
  }
  const modelDownload = page.waitForRequest('**/local-review-model/**/model_quantized.onnx');
  await page.getByRole('button', { name: 'Xem lộ trình học tập' }).click();
  await page.getByText('Quay lại danh sách Chặng', { exact: false }).click();
  const heading = page.getByRole('heading', { name: 'Ôn tập ngoại tuyến' });
  await expect(heading).toHaveCount(0);
  const response = await (await modelDownload).response();
  expect(response?.ok()).toBe(true);
  expect(await response?.finished()).toBeNull();
  // Wait until warm-up has ranked the lessons before disconnecting.
  await page.waitForFunction(() => performance.getEntriesByType('resource')
    .some(entry => entry.name.includes('ort-wasm') && entry.name.endsWith('.wasm')));
  await context.setOffline(true);
  await expect(heading).toBeVisible();
  await expect(page.getByText(/N5 · Chặng \d+ · Bài \d+/)).toBeVisible({ timeout: 40_000 });
  await page.getByRole('button', { name: 'Ôn bài ngay' }).click();
  await expect(page.getByText('Quay lại danh sách Mốc', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: 'Vào học ngay', exact: true }).first().click();
  await expect(page.getByText(/Thẻ 1 \/ (?:[2-9]|\d{2,})$/)).toBeVisible();
  await expect(page.getByText(/Chạm lật/)).toBeVisible();
  const counter = await page.getByText(/^Thẻ 1 \/ \d+$/).textContent();
  const total = Number(counter?.split('/')[1]);
  for (let index = 0; index < total; index++) {
    await page.keyboard.press(index === 0 ? 'ArrowRight' : 'ArrowLeft');
  }
  await expect(page.getByText('Tổng kết lượt học SRS')).toBeVisible();
  await page.getByRole('link', { name: 'Trang chủ', exact: true }).first().click();
  await expect(page.getByText('Lượt ôn thẻ gần nhất')).toBeVisible();
  await expect(page.getByText(`Đã thuộc 1/${total} thẻ`, { exact: true })).toBeVisible();
  await expect(page.getByText(`Cần ôn ${total - 1} thẻ`, { exact: true })).toBeVisible();
  await expect(heading).toBeVisible();
  await expect(page.getByText(new RegExp(` · ${total - 1} thẻ cần ôn$`))).toBeVisible();
  await page.getByRole('button', { name: 'Ôn bài ngay' }).click();
  await expect(page.getByText('Ôn thẻ chưa thuộc', { exact: true })).toBeVisible();
  await expect(page.getByText(`Thẻ 1 / ${total - 1}`, { exact: true })).toBeVisible();
  for (let index = 0; index < total - 1; index++) await page.keyboard.press('ArrowRight');
  await expect(page.getByText('Đã ôn hết thẻ cần ôn')).toBeVisible();
  await page.getByRole('button', { name: 'Quay lại danh sách Chặng' }).click();
  await expect(heading).toBeVisible();
  await expect(page.getByText(new RegExp(` · ${total - 1} thẻ cần ôn$`))).toHaveCount(0);
  await page.getByRole('link', { name: 'Trang chủ', exact: true }).first().click();
  await expect(page.getByText(`Đã thuộc ${total}/${total} thẻ`, { exact: true })).toBeVisible();
});
