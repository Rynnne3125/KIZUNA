import { expect, test } from '@playwright/test';

test('a new local account opens the placement test full screen immediately after registration', async ({ page }) => {
  test.skip(!process.env.KIZUNA_E5_LOCAL, 'Requires the Vite local server on port 5189.');
  await page.route('**/src/config/firebase.ts*', route => route.fulfill({
    contentType: 'application/javascript',
    body: "export const app = null, db = null, auth = null; export const firebaseConfig = { apiKey: 'dummy_api_key_for_ui_testing' }; export default app;"
  }));
  await page.route('https://api.emailjs.com/**', route => route.fulfill({ status: 200, body: 'OK' }));
  await page.route('**/api/v1/auth/send-otp', route => route.fulfill({
    status: 200, headers: { 'access-control-allow-origin': '*' }, json: { success: true }
  }));
  await page.route('**/api/v1/system/status', route => route.fulfill({
    json: { success: true, data: { maintenanceMode: false, allowNewRegistrations: true, aiSenseiEnabled: true } }
  }));
  await page.goto('http://127.0.0.1:5189/');
  await page.getByRole('button', { name: 'Đăng ký tài khoản', exact: true }).click();
  await page.locator('#reg-fullname').fill('NhatPrv Test Trắng');
  await page.locator('#reg-email').fill('nhatprv-onboarding@example.test');
  await page.locator('#reg-pass').fill('LocalPlacement!26');
  await page.getByRole('button', { name: 'Gửi mã OTP xác thực email' }).click();
  const otp = await page.evaluate(() => JSON.parse(localStorage.getItem('kizuna_pending_otp') ?? '{}').code as string);
  await page.locator('#otp-input').fill(otp);
  await page.getByRole('button', { name: 'Xác thực & Hoàn tất tạo tài khoản' }).click();
  const dialog = page.getByRole('dialog', { name: 'Bài trắc nghiệm trình độ' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('Bạn đã từng tiếp xúc hoặc học tiếng Nhật chưa?')).toBeVisible();
  const bounds = await dialog.boundingBox();
  const viewport = await page.evaluate(() => ({
    width: document.documentElement.clientWidth, height: document.documentElement.clientHeight
  }));
  expect(bounds).toMatchObject({ x: 0, y: 0, ...viewport });
  const user = await page.evaluate(() => JSON.parse(localStorage.getItem('kizuna_user') ?? '{}'));
  expect(user).toMatchObject({ email: 'nhatprv-onboarding@example.test', level: 'Tân binh', activePoints: 0, totalXp: 0 });
  expect(user.placementVerified).toBeUndefined();
  await page.screenshot({ path: test.info().outputPath('registration-placement.png') });
  if (process.env.KIZUNA_KEEP_TEST_BROWSER === '1') {
    console.log('Tài khoản trắng đã tạo, bài trắc nghiệm đã mở. Giữ Chrome cho người dùng.');
    test.setTimeout(0);
    await page.waitForEvent('close', { timeout: 0 });
  }
});
