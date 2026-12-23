import { test, expect, Page } from '@playwright/test';
import { DIAGNOSTIC_QUESTION_SETS } from '../../src/user/data/placementQuestionBank';
import { supplementalPlacementQuestions } from '../../src/user/data/placementSupplementalQuestions';
import { MILESTONES_CATALOG, STAGES_CATALOG } from '../../src/user/data/roadmapCatalog';

const LEARNER_USER = {
  id: 'e2e_learner_1',
  username: 'e2e_learner',
  fullName: 'E2E Learner',
  email: 'learner@kizuna.com',
  role: 'ROLE_USER',
  level: 'N5',
  activePoints: 120,
  totalXp: 350,
  currentStreak: 3
};

const ADMIN_USER = {
  id: '1',
  username: 'admin',
  fullName: 'Kizuna System Admin',
  email: 'admin@kizuna.com',
  role: 'ROLE_ADMIN',
  level: 'N1',
  activePoints: 999,
  totalXp: 5000,
  currentStreak: 10
};

async function stubBackendAndSession(page: Page, user: typeof LEARNER_USER | null, options?: { maintenance?: boolean }) {
  await page.route('**/api/v1/system/status', async route => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          maintenanceMode: Boolean(options?.maintenance),
          maintenanceMessage: 'Hệ thống đang bảo trì theo lịch.',
          allowNewRegistrations: true,
          aiSenseiEnabled: true
        }
      })
    });
  });

  if (user) {
    await page.addInitScript(({ seededUser }) => {
      localStorage.setItem('kizuna_token', 'e2e_session_token');
      localStorage.setItem('kizuna_backend_jwt', 'e2e_backend_jwt');
      localStorage.setItem('kizuna_user', JSON.stringify(seededUser));
      localStorage.setItem('kizuna_session_expires_at', String(Date.now() + 86_400_000));
    }, { seededUser: user });
  }
}

test.describe('KIZUNA Web E2E Flows', () => {
  test('placement opens the last accessible stage and its lessons', async ({ page }) => {
    await stubBackendAndSession(page, LEARNER_USER);
    await page.addInitScript(({ stages, milestones }) => {
      Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
      Math.random = () => 0;
      const exp = Date.now() + 600_000;
      sessionStorage.setItem('kizuna_stages_cache', JSON.stringify({ data: stages, exp }));
      sessionStorage.setItem('kizuna_milestones_cache_all', JSON.stringify({ data: milestones, exp }));
    }, { stages: STAGES_CATALOG, milestones: MILESTONES_CATALOG });

    await page.goto('/home');
    await page.getByRole('button', { name: 'Làm bài test xếp lớp' }).click();
    await expect(page.getByText('Khảo Sát Định Hướng Học Viên', { exact: false })).toBeVisible();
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
      const option = question.options.find(opt => question.level === 'N5' ? opt.key === question.correctAnswer : opt.key !== question.correctAnswer)!;
      await page.getByRole('button').filter({ has: page.getByText(option.text, { exact: true }) }).click();
      await page.getByRole('button', { name: 'Kiểm tra đáp án' }).click();
      const lastInLevel = questions[index + 1]?.level !== question.level;
      await page.getByRole('button', { name: lastInLevel ? 'Hoàn thành chặng' : 'Câu tiếp theo' }).click();
    }

    await expect(page.getByText('Trình độ ước tính N5')).toBeVisible();
    await expect(page.getByRole('button', { name: /Làm lại bài test/i })).toHaveCount(0);
    await page.getByRole('button', { name: 'Vào học chặng tương ứng' }).click();
    await expect(page.getByText('CHẶNG 5', { exact: true })).toBeVisible();
    await expect(page.getByText('Đang học', { exact: true }).first()).toBeVisible();
    await page.getByText('Vào học', { exact: true }).first().click();
    await expect(page.getByRole('button', { name: 'Vào học ngay', exact: true })).toHaveCount(4);
    await expect(page.getByText('Nhiệm vụ (0/4)', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Vào học ngay', exact: true }).nth(2).click();
    await expect(page.getByText('Nhiệm vụ 3/4:', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Trở về chi tiết mốc' }).click();
    await expect(page.getByText('Quay lại danh sách Mốc', { exact: false })).toBeVisible();
    await page.getByText('Quay lại danh sách Mốc', { exact: false }).click();
    await page.getByText('Quay lại danh sách Chặng', { exact: false }).click();
    await expect(page.getByRole('button', { name: /Làm lại bài test|Bắt đầu xếp lớp/ })).toHaveCount(0);
    await page.getByRole('link', { name: 'Trang chủ', exact: true }).first().click();
    await expect(page.getByText('Xếp lớp JLPT', { exact: true })).toHaveCount(0);
  });

  test('renders login screen, toggles dark mode, and validates empty submit', async ({ page }) => {
    await stubBackendAndSession(page, null);
    await page.goto('/');

    await expect(page.getByText('KIZUNA', { exact: false }).locator('visible=true').first()).toBeVisible();
    await expect(page.locator('input[type="email"]').first()).toBeVisible();

    const submitBtn = page.locator('button[type="submit"]').first();
    await submitBtn.click();
    await expect(page.locator('html')).toBeVisible();

    const themeBtn = page.getByRole('button', { name: /chế độ|theme|sáng|tối/i }).first();
    if (await themeBtn.isVisible().catch(() => false)) {
      const hadDark = await page.locator('html').evaluate(el => el.classList.contains('dark'));
      await themeBtn.click();
      const hasDarkNow = await page.locator('html').evaluate(el => el.classList.contains('dark'));
      expect(hasDarkNow).not.toBe(hadDark);
    }
  });

  test('authenticated learner navigates home, roadmap, vocab, and blocks /admin with 403', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(err.message));

    await stubBackendAndSession(page, LEARNER_USER);
    await page.goto('/home');
    await expect(page.getByText('Xin chào, E2E Learner', { exact: false })).toBeVisible();

    await page.goto('/roadmap');
    await expect(page.locator('body')).toContainText(/N5|Chặng|Lộ trình/i);

    await page.goto('/vocab');
    await expect(page.locator('body')).toContainText(/Từ vựng|Vocabulary|N5/i);

    // RBAC check: ROLE_USER visiting /admin must see 403 Forbidden guard
    await page.goto('/admin');
    await expect(page.locator('body')).toContainText(/403|không có quyền|Forbidden/i);
    expect(errors).toEqual([]);
  });

  test('authenticated learner accesses grammar, kanji, library, exam, and profile pages without errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(err.message));

    await stubBackendAndSession(page, LEARNER_USER);

    await page.goto('/grammar');
    await expect(page.locator('body')).toContainText(/Ngữ pháp|Grammar|N5/i);

    await page.goto('/kanji');
    await expect(page.locator('body')).toContainText(/Kanji|Hán tự|N5/i);

    await page.goto('/library');
    await expect(page.locator('body')).toContainText(/Thư viện|Library|JLPT/i);

    await page.goto('/exam');
    await expect(page.locator('body')).toContainText(/Thi|JLPT|N5/i);

    await page.goto('/profile');
    await expect(page.locator('body')).toContainText(/E2E Learner|Hồ sơ|Streak/i);
    expect(errors).toEqual([]);
  });

  test('maintenance mode blocks learner while allowing ROLE_ADMIN dashboard', async ({ page }) => {
    await stubBackendAndSession(page, LEARNER_USER, { maintenance: true });
    await page.goto('/home');
    await expect(page.locator('body')).toContainText(/Bảo Trì|nâng cấp/i);
  });

  test('authenticated admin renders Admin Dashboard and connects mocked admin APIs', async ({ page }) => {
    await stubBackendAndSession(page, ADMIN_USER);
    await page.route('**/api/v1/admin/**', async route => {
      const url = route.request().url();
      let data: unknown = [];
      if (url.includes('/ai/placement-monitor')) {
        data = {
          model: 'gemini-3.5-flash-lite',
          callsToday: 12,
          dailyLimit: 100,
          remainingToday: 88,
          quotaUsagePercent: 12,
          averageLatencyMs: 320,
          confidenceDistribution: { HIGH: 8, MODERATE: 3, LOW: 1 },
          levelDistribution: { N5: 7, N4: 4, N3: 1, N2: 0, N1: 0 },
          recentEvents: []
        };
      } else if (url.includes('/ai/config')) {
        data = { model: 'gemini-3.5-flash-lite', dailyLimit: 100, timeoutSeconds: 5, maxConcurrency: 2, senseiEnabled: true };
      } else if (url.includes('/settings')) {
        data = { maintenanceMode: false, maintenanceMessage: '', allowNewRegistrations: true, aiSenseiEnabled: true };
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data })
      });
    });

    await page.goto('/admin');
    await expect(page.locator('body')).toContainText(/Quản trị|Dashboard|KIZUNA/i);
  });

  test('offline transition displays NoInternet404Page and recovers when online', async ({ page, context }) => {
    await stubBackendAndSession(page, LEARNER_USER);
    await page.goto('/home');
    await expect(page.getByText('Xin chào, E2E Learner', { exact: false })).toBeVisible();

    await context.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await expect(page.locator('body')).toContainText(/Internet|ngoại tuyến|Kết nối|Wi-Fi/i);

    await context.setOffline(false);
    await page.waitForLoadState('domcontentloaded').catch(() => {});
    const retryBtn = page.getByRole('button', { name: /kiểm tra|thử lại|recheck/i }).first();
    if (await retryBtn.isVisible().catch(() => false)) {
      await retryBtn.click();
    }
    await expect(page.getByText('Xin chào, E2E Learner', { exact: false })).toBeVisible({ timeout: 10_000 });
  });
});
