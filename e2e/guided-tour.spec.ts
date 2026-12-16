import { expect, test } from '@playwright/test';

test('a new owner gets the setup tour once, and it ticks off real progress', async ({ page }) => {
  test.slow(); // visits many app pages that compile on first load in dev
  const unique = Date.now();
  const venueName = `Tour Cafe ${unique}`;

  await page.goto('/signup');
  for (let step = 0; step < 4; step += 1) {
    await page.getByRole('button', { name: 'Continue' }).click();
  }
  await page.getByLabel(/Business name/i).fill(venueName);
  await page.getByLabel(/First name/i).fill('Tara');
  await page.getByLabel(/Last name/i).fill('Owens');
  await page.getByLabel(/Email/i).fill(`tara.${unique}@ordernflow.test`);
  await page.getByLabel(/Password/i).fill('TestPass123!');
  await page.getByRole('button', { name: /Launch my venue/i }).click();
  await expect(page).toHaveURL(/\/app/);

  // The tour opens by itself for a brand-new venue and is written for that venue, not the demo.
  const tour = page.getByRole('dialog', { name: `Welcome to ${venueName}` });
  await expect(tour).toBeVisible();
  await expect(tour.getByText(/Step 1 of 9/)).toBeVisible();
  await expect(page.getByText(/Harbour & Rye/)).toHaveCount(0);

  // Next steps open the right page; the step survives a reload.
  await tour.getByRole('button', { name: /Next step/ }).click();
  await expect(page).toHaveURL(/\/app\/settings/, { timeout: 30_000 });
  await page.getByRole('button', { name: /Next step/ }).click();
  await expect(page).toHaveURL(/\/app\/menu\?setup=1/, { timeout: 30_000 });
  await page.reload();
  const menuStep = page.getByRole('dialog', { name: 'Add your menu' });
  await expect(menuStep).toBeVisible();

  // Importing a menu ticks the step off.
  await page.getByLabel('Paste your menu').fill('Coffee:\nFlat white 14\nLatte 16');
  await page.getByRole('button', { name: /Import/ }).first().click();
  await expect(page.getByText('Flat white').first()).toBeVisible();
  await page.goto('/app/menu?setup=1');
  await expect(menuStep.getByLabel('Done')).toBeVisible();

  // Minimize shrinks it to a pill that expands again.
  await menuStep.getByRole('button', { name: 'Minimize' }).click();
  await expect(page.getByRole('dialog', { name: 'Add your menu' })).toHaveCount(0);
  await page.getByRole('button', { name: /Setup tour · Step 3 of 9/ }).click();
  await expect(menuStep).toBeVisible();

  // Skipping keeps it closed after a reload, and the sidebar reopens it from step 1.
  await menuStep.getByRole('button', { name: 'Skip tour' }).click();
  await expect(page.getByRole('dialog', { name: 'Add your menu' })).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(/Step \d of 9/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Guided tour' }).click();
  await expect(page.getByRole('dialog', { name: `Welcome to ${venueName}` })).toBeVisible();
});
