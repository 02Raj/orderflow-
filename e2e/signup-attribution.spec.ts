import { expect, test } from '@playwright/test';

test('UTMs from an Instagram link survive browsing and land on the new venue', async ({ page }) => {
  const unique = Date.now();
  const venueName = `IG Attribution Cafe ${unique}`;

  // Land from a campaign link, then browse pages that carry no UTMs.
  await page.goto('/?utm_source=instagram&utm_medium=dm&utm_campaign=launch&utm_content=angle-a');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('ordernflow:attribution'))).toContain('instagram');
  await page.goto('/blog');
  await page.goto('/');
  await page.getByRole('link', { name: /Start 45-day free trial/i }).first().click();
  await expect(page).toHaveURL(/\/signup/);

  for (let step = 0; step < 4; step += 1) {
    await page.getByRole('button', { name: 'Continue' }).click();
  }
  await expect(page.getByText(/Your 45-day free trial starts today/i)).toBeVisible();

  const source = page.getByLabel(/How did you hear about us\? \(optional\)/i);
  await expect(source).toHaveValue('');
  await expect(source.locator('option')).toHaveText(['Choose one', 'Instagram', 'Google', 'Facebook', 'Referral', 'Other']);
  await source.selectOption('instagram');

  await page.getByLabel(/Business name/i).fill(venueName);
  await page.getByLabel(/First name/i).fill('Mira');
  await page.getByLabel(/Last name/i).fill('Shah');
  await page.getByLabel(/Email/i).fill(`mira.${unique}@ordernflow.test`);
  await page.getByLabel(/Password/i).fill('TestPass123!');
  await page.getByRole('button', { name: /Launch my venue/i }).click();

  await expect(page).toHaveURL(/\/app/);
  await expect(page.getByText(venueName).first()).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('ordernflow:attribution'))).toBeNull();

  // The platform admin sees where the venue came from, with the trial intact.
  const login = await page.request.post('/api/admin/login', {
    data: { email: 'admin@e2e.test', password: 'e2e-admin-password-123' },
  });
  expect(login.ok()).toBeTruthy();
  const listed = await page.request.get(`/api/admin/dashboard?q=${encodeURIComponent(venueName.toLowerCase())}`);
  const body = await listed.json() as { rows: { name: string; subscription: string; referralSource: string; utmSource: string; utmMedium: string; utmCampaign: string }[] };
  expect(body.rows[0]).toMatchObject({
    name: venueName,
    subscription: 'trialing',
    referralSource: 'instagram',
    utmSource: 'instagram',
    utmMedium: 'dm',
    utmCampaign: 'launch',
  });
});
