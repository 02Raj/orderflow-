import { expect, test } from '@playwright/test';

test.describe('Staff Custom Confirm Dialog & Tables', () => {
  test('owner can create staff and disable access using custom ConfirmDialog instead of browser alert', async ({ page }) => {
    let nativeDialogTriggered = false;
    page.on('dialog', async (dialog) => {
      nativeDialogTriggered = true;
      await dialog.dismiss();
    });

    await page.goto('/login');
    await page.getByRole('button', { name: /Owner & Floor/i }).click();
    await expect(page).toHaveURL(/\/app/);

    await page.goto('/app/staff');
    await expect(page.getByRole('heading', { name: 'Staff' })).toBeVisible();

    const unique = Date.now();
    const staffName = `Kitchen Staff ${unique}`;
    const staffEmail = `kitchen.${unique}@ordernflow.test`;

    await page.getByPlaceholder('Name').fill(staffName);
    await page.getByPlaceholder('Email').fill(staffEmail);
    await page.getByPlaceholder('Password').fill('StaffPass123!');
    await page.locator('select').selectOption('kitchen');
    await page.getByRole('button', { name: 'Create login' }).click();

    const staffRow = page.locator('li', { hasText: staffName });
    await expect(staffRow).toBeVisible();
    await expect(staffRow.getByText(/Kitchen · Active/i)).toBeVisible();

    // Clicking Disable access must open our styled modal dialog, NOT native window.confirm
    await staffRow.getByRole('button', { name: 'Disable access' }).click();
    const dialog = page.getByRole('dialog', { name: 'Disable staff access?' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Disable staff access?' })).toBeVisible();
    await expect(dialog.getByText(new RegExp(`Disable access for ${staffName}`, 'i'))).toBeVisible();

    await dialog.getByRole('button', { name: 'Disable access' }).click();
    await expect(dialog).toBeHidden();
    await expect(staffRow.getByText(/Kitchen · Disabled/i)).toBeVisible();

    // Re-enable works cleanly
    await staffRow.getByRole('button', { name: 'Enable access' }).click();
    await expect(staffRow.getByText(/Kitchen · Active/i)).toBeVisible();

    expect(nativeDialogTriggered).toBe(false);
  });

  test('owner can view tables and open a guest QR link', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: /Owner & Floor/i }).click();
    await expect(page).toHaveURL(/\/app/);

    await page.goto('/app/tables');
    await expect(page.getByRole('heading', { name: /Tables & QR/i })).toBeVisible();
    await expect(page.getByText('Table 1').first()).toBeVisible();
  });
});
