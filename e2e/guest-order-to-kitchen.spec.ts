import { expect, test } from '@playwright/test';

test.describe('Guest QR Order to Live Kitchen Flow', () => {
  test('guest places a table QR order and kitchen walks it from Accept to Served', async ({ page, browser }) => {
    test.setTimeout(90_000);
    const login = await page.request.post('/api/auth/login', {
      data: { email: 'owner@harbourandrye.demo', password: 'harbour-demo' },
    });
    expect(login.ok()).toBeTruthy();
    await page.addInitScript(({ token, user }) => {
      localStorage.setItem('orderflow.token', token);
      localStorage.setItem('orderflow.user', JSON.stringify(user));
    }, await login.json());

    await page.goto('/app/tables');
    await page.getByText('Table 1').first().click();
    const guestLink = page.locator('a[href*="/m/"]').first();
    await expect(guestLink).toBeVisible();
    const guestHref = await guestLink.getAttribute('href');
    expect(guestHref).toBeTruthy();

    // Guest opens the table QR menu in a separate browser context.
    const guestPage = await browser.newPage();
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
    await guestPage.getByLabel('Notes for the kitchen').fill(note);
    await guestPage.route('**/api/public/venues/**/orders', async (route) => {
      const response = await route.fetch();
      expect(response.ok()).toBeTruthy();
      await route.abort('connectionreset');
    }, { times: 1 });
    await guestPage.getByRole('button', { name: /Send ticket/i }).click();
    await guestPage.getByRole('button', { name: /Retry same ticket/i }).click();

    await expect(guestPage.getByText(/Sent · Waiting for kitchen/i)).toBeVisible();
    const ticketHeading = await guestPage.locator('h1').textContent();
    const ticketNumber = ticketHeading?.trim() ?? '';
    expect(ticketNumber).toMatch(/^#\d+/);

    // Guest can view their running table bill right from their phone
    const viewBillBtn = guestPage.getByRole('button', { name: /View table bill/i });
    await expect(viewBillBtn).toBeVisible();
    await viewBillBtn.click();
    const billDialog = guestPage.getByRole('dialog', { name: /Your table bill/i });
    await expect(billDialog).toBeVisible();
    await expect(billDialog.getByText(new RegExp(`Order ${ticketNumber}`))).toBeVisible();
    await expect(billDialog.getByText(/Balance due/i)).toBeVisible();
    await expect(billDialog.getByRole('button', { name: 'Close' })).toBeFocused();
    await guestPage.keyboard.press('Escape');
    await expect(billDialog).toBeHidden();
    await expect(viewBillBtn).toBeFocused();

    const billPath = '**/api/public/venues/**/bill';
    await guestPage.route(billPath, (route) => route.fulfill({ status: 503, json: { message: 'Unavailable' } }));
    await viewBillBtn.click();
    await expect(billDialog.getByRole('alert')).toContainText('Your current balance is unavailable');
    await expect(billDialog.getByText(/Balance due/i)).toHaveCount(0);
    await guestPage.unroute(billPath);
    await guestPage.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect(billDialog.getByText(/Balance due/i)).toBeVisible();
    await billDialog.getByRole('button', { name: 'Close' }).click();
    await expect(billDialog).toBeHidden();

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

  test('declared allergens warn the guest and alert the kitchen', async ({ page, browser }) => {
    test.setTimeout(90_000);
    const login = await page.request.post('/api/auth/login', {
      data: { email: 'owner@harbourandrye.demo', password: 'harbour-demo' },
    });
    expect(login.ok()).toBeTruthy();
    const session = await login.json();
    const headers = { Authorization: `Bearer ${session.token}` };
    await page.addInitScript(({ token, user }) => {
      localStorage.setItem('orderflow.token', token);
      localStorage.setItem('orderflow.user', JSON.stringify(user));
    }, session);

    const menu = await (await page.request.get('/api/menu', { headers })).json();
    const squid = menu.items.find((item: { name: string }) => item.name === 'Crispy squid');
    expect(squid).toBeTruthy();
    const patched = await page.request.patch(`/api/menu/items/${squid.id}`, {
      headers, data: { allergens: ['molluscs', 'gluten', 'eggs'], dietary: [] },
    });
    expect(patched.ok()).toBeTruthy();

    await page.goto('/app/tables');
    await page.getByText('Table 1').first().click();
    const guestHref = await page.locator('a[href*="/m/"]').first().getAttribute('href');

    const guestPage = await browser.newPage();
    await guestPage.goto(guestHref!);
    const squidRow = guestPage.getByRole('listitem').filter({ hasText: 'Crispy squid' });
    await expect(squidRow).toContainText('Contains: Cereals containing gluten, Eggs, Molluscs');

    await guestPage.getByRole('button', { name: /Food allergy/ }).click();
    await guestPage.getByLabel('Molluscs').check();
    await guestPage.getByLabel('Allergy details for the kitchen (optional)').fill('Severe');
    await expect(squidRow).toContainText('Contains your allergy: Molluscs');

    await squidRow.getByRole('button', { name: /Crispy squid/ }).click();
    const addConfigured = guestPage.getByRole('button', { name: 'Add to ticket' });
    if (await addConfigured.isVisible().catch(() => false)) await addConfigured.click();
    await guestPage.getByRole('button', { name: /Send ticket/i }).click();
    await expect(guestPage.getByText(/Sent · Waiting for kitchen/i)).toBeVisible();
    const ticketNumber = (await guestPage.locator('h1').textContent())?.trim() ?? '';

    await page.goto('/kitchen');
    const card = page.locator('article').filter({ hasText: ticketNumber }).filter({ hasText: 'GUEST ALLERGY' }).first();
    await expect(card).toBeVisible({ timeout: 15_000 });
    await expect(card.getByRole('alert')).toContainText('GUEST ALLERGY: Molluscs — Severe');
    await expect(card).toContainText('CONTAINS MOLLUSCS');

    await guestPage.close();
  });
});
