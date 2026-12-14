import { test, expect, Page } from '@playwright/test';

const BACKEND_URL = (process.env.E2E_BACKEND_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');

async function forwardApiToRealBackend(page: Page) {
  await page.route('**/api/**', async route => {
    const reqUrl = new URL(route.request().url());
    const targetUrl = `${BACKEND_URL}${reqUrl.pathname}${reqUrl.search}`;
    const headers = { ...route.request().headers() };
    delete headers['origin'];
    delete headers['referer'];
    delete headers['host'];
    const response = await route.fetch({ url: targetUrl, headers });
    await route.fulfill({ response });
  });
}

test.describe('KIZUNA Real Backend Auth E2E Flows', () => {
  test.beforeAll(async ({ request }) => {
    const health = await request.get(`${BACKEND_URL}/api/v1/health`);
    expect(health.ok(), `Real backend must be reachable at ${BACKEND_URL}/api/v1/health`).toBeTruthy();
  });

  test('logs in through real Spring Boot /api/v1/auth/login, verifies JWT on /auth/me, and rejects bad password with 401', async ({ page, request }) => {
    await forwardApiToRealBackend(page);
    await page.goto('/');

    // 1. Wrong password must hit real backend 401 and display inline error
    await page.locator('#login-email').fill('user@kizuna.com');
    await page.locator('#login-password').fill('WrongPass!999');

    const badLoginPromise = page.waitForResponse(
      res => res.url().includes('/api/v1/auth/login') && res.request().method() === 'POST'
    );
    await page.getByRole('button', { name: /Đăng nhập KIZUNA/i }).click();
    const badLoginRes = await badLoginPromise;
    expect(badLoginRes.status()).toBe(401);
    await expect(page.locator('#login-email')).toBeVisible();

    // 2. Valid seeded learner credentials authenticate against real backend and open /home
    await page.locator('#login-password').fill('user123');
    const okLoginPromise = page.waitForResponse(
      res => res.url().includes('/api/v1/auth/login') && res.request().method() === 'POST'
    );
    await page.getByRole('button', { name: /Đăng nhập KIZUNA/i }).click();
    const okLoginRes = await okLoginPromise;
    expect(okLoginRes.status()).toBe(200);

    const okBody = await okLoginRes.json();
    const jwt = okBody?.data?.token;
    expect(typeof jwt).toBe('string');
    expect(jwt.split('.').length).toBe(3);

    await expect(page.getByText('Xin chào,', { exact: false })).toBeVisible({ timeout: 10_000 });

    const storedJwt = await page.evaluate(() => localStorage.getItem('kizuna_backend_jwt'));
    expect(storedJwt).toBe(jwt);

    // 3. Verify the issued JWT against real /api/v1/auth/me
    const meRes = await request.get(`${BACKEND_URL}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${jwt}` }
    });
    expect(meRes.status()).toBe(200);
    const meJson = await meRes.json();
    expect(meJson?.data?.username).toBe('user');
    expect(meJson?.data?.role).toBe('ROLE_USER');
  });

  test('completes email registration OTP UI flow against live system/status and verifies real /auth/firebase-exchange', async ({ page, request }) => {
    await forwardApiToRealBackend(page);
    await page.route('https://api.emailjs.com/**', async route => {
      await route.fulfill({ status: 200, contentType: 'text/plain', body: 'OK' });
    });

    await page.goto('/');
    await page.getByRole('button', { name: /Đăng ký tài khoản/i }).click();

    const uniqueEmail = `e2e.reg.${Date.now()}@example.com`;
    await page.locator('#reg-fullname').fill('Playwright Real Auth');
    await page.locator('#reg-email').fill(uniqueEmail);
    await page.locator('#reg-pass').fill('KizunaPass!2026');

    await page.getByRole('button', { name: /Gửi mã OTP xác thực email/i }).click();
    await expect(page.locator('#otp-input')).toBeVisible({ timeout: 10_000 });

    const otpCode = await page.evaluate(() => {
      const raw = localStorage.getItem('kizuna_pending_otp');
      if (!raw) return '';
      return JSON.parse(raw).code || '';
    });
    expect(otpCode).toMatch(/^\d{6}$/);

    await page.locator('#otp-input').fill(otpCode);
    await page.getByRole('button', { name: /Xác thực & Hoàn tất tạo tài khoản/i }).click();
    await expect(page.getByText('Xin chào, Playwright Real Auth', { exact: false })).toBeVisible({ timeout: 10_000 });

    // Exercise real /api/v1/auth/firebase-exchange endpoint with a structured test payload
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({
        email: uniqueEmail,
        sub: `uid_e2e_${Date.now()}`,
        name: 'Playwright Real Auth'
      })
    ).toString('base64url');
    const exchangeRes = await request.post(`${BACKEND_URL}/api/v1/auth/firebase-exchange`, {
      data: { idToken: `${header}.${payload}.sig` }
    });
    expect(exchangeRes.status()).toBe(200);
    const exchangeJson = await exchangeRes.json();
    expect(exchangeJson?.data?.token).toBeTruthy();

    const meRes = await request.get(`${BACKEND_URL}/api/v1/auth/me`, {
      headers: { Authorization: `Bearer ${exchangeJson.data.token}` }
    });
    expect(meRes.status()).toBe(200);
  });
});
