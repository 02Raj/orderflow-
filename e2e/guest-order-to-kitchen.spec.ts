import { expect, test } from '@playwright/test';

test.describe('Guest QR Order to Live Kitchen Flow', () => {
  test('guest places a table QR order and kitchen walks it from Accept to Served', async ({ page, context }) => {
    // 1. Owner signs in via 1-Click Live Demo and grabs Table 1 guest QR URL
    await page.goto('/login');
    await page.getByRole('button', { name: /Owner & Floor/i }).click();
    await page.waitForURL(/\/app/);

    await page.goto('/app/tables');
    await page.getByText('Table 1').first().click();
    const guestLink = page.locator('a[href*="/m/"]').first();
    await expect(guestLink).toBeVisible();
    const guestHref = await guestLink.getAttribute('href');
    expect(guestHref).toBeTruthy();

    // 2. Guest opens the table QR menu in a separate tab (unauthenticated)
    const guestPage = await context.newPage();
    await guestPage.goto(guestHref!);
    const dishButton = guestPage.getByRole('button', { name: /Whipped feta/i });
    await expect(dishButton).toBeVisible();
    await dishButton.click();

    // If a modifier drawer/modal opened, select first option if required and click Add to ticket
    const addConfigured = guestPage.getByRole('button', { name: 'Add to ticket' });
    if (await addConfigured.isVisible().catch(() => false)) {
      const firstOption = guestPage.locator('input[type="radio"], input[type="checkbox"]').first();
      if (await firstOption.isVisible().catch(() => false)) {
        await firstOption.check();
      }
      await addConfigured.click();
    }

    const note = `E2E-NO-ONION-${Date.now()}`;
    await guestPage.getByPlaceholder('Allergies or notes for the kitchen').fill(note);
    await guestPage.getByRole('button', { name: /Send ticket/i }).click();

    await expect(guestPage.getByText(/Sent · Waiting for kitchen/i)).toBeVisible();
    const ticketHeading = await guestPage.locator('h1').textContent();
    const ticketNumber = ticketHeading?.trim() ?? '';
    expect(ticketNumber).toMatch(/^#\d+/);

    // 3. Kitchen screen receives the ticket and walks it Accept -> Start cooking -> Mark all items ready -> Served
    await page.goto('/kitchen');
    const ticketCard = page.locator('article').filter({ hasText: ticketNumber }).filter({ hasText: note }).first();
    await expect(ticketCard).toBeVisible({ timeout: 15_000 });

    await ticketCard.getByRole('button', { name: 'Accept' }).click();
    await expect(ticketCard.getByRole('button', { name: 'Start cooking' })).toBeVisible();

    await ticketCard.getByRole('button', { name: 'Start cooking' }).click();
    await expect(ticketCard.getByRole('button', { name: 'Mark all items ready' })).toBeVisible();

    await ticketCard.getByRole('button', { name: 'Mark all items ready' }).click();
    await expect(ticketCard.getByRole('button', { name: 'Served' })).toBeVisible();

    await ticketCard.getByRole('button', { name: 'Served' }).click();
    await expect(page.getByText(new RegExp(`Ticket ${ticketNumber} marked served`, 'i'))).toBeVisible();

    await guestPage.close();
  });
});
