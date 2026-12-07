import { expect, test } from '@playwright/test';

test.describe('Marketing & Signup Flows', () => {
  test('landing page renders with 45-day trial, interactive product tour, and zero console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/');
    await expect(page.getByRole('heading', { name: /Serve every order on time/i })).toBeVisible();
    await expect(page.getByText(/45-day free trial/i).first()).toBeVisible();

    // Interactive product tour tabs
    const tablist = page.getByRole('tablist', { name: 'Product tour' });
    await expect(tablist).toBeVisible();

    await tablist.getByRole('tab', { name: /Kitchen Display/i }).click();
    await expect(page.getByRole('heading', { name: /Color-coded timers keep the pass calm/i })).toBeVisible();

    await tablist.getByRole('tab', { name: /Floor & Takeaway/i }).click();
    await expect(page.getByRole('heading', { name: /Full table service and counter pickup/i })).toBeVisible();

    await tablist.getByRole('tab', { name: /Reports & Tax/i }).click();
    await expect(page.getByRole('heading', { name: /Local tax math and daily sales/i })).toBeVisible();

    // Comparison section
    await expect(page.getByRole('heading', { name: /Toast, Square, Foodics or GloriaFood alternative/i })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Try live demo' })).toHaveAttribute('href', '/demo');

    expect(errors).toEqual([]);
  });

  test('new owner signup creates a venue with 45-day trial', async ({ page }) => {
    const unique = Date.now();
    await page.goto('/signup');

    // Step 1-4: click Continue through onboarding wizard
    for (let step = 0; step < 4; step += 1) {
      await page.getByRole('button', { name: 'Continue' }).click();
    }

    await expect(page.getByText(/Your 45-day free trial starts today/i)).toBeVisible();

    await page.getByLabel(/Business name/i).fill(`Test Cafe ${unique}`);
    await page.getByLabel(/First name/i).fill('Aarav');
    await page.getByLabel(/Last name/i).fill('Mehta');
    await page.getByLabel(/Email/i).fill(`aarav.${unique}@ordernflow.test`);
    await page.getByLabel(/Password/i).fill('TestPass123!');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Launch my venue/i }).click();

    await expect(page).toHaveURL(/\/app/);
    await expect(page.getByText(`Test Cafe ${unique}`).first()).toBeVisible();
    const setup = page.getByRole('region', { name: 'Set up your first guest order' });
    await expect(setup.getByRole('link', { name: 'Import your menu' })).toHaveAttribute('href', '/app/menu?setup=1');
    await expect(setup.getByRole('link', { name: 'Download a table QR' })).toBeVisible();
    await expect(setup.getByRole('link', { name: 'Check the kitchen board' })).toBeVisible();
    await setup.getByRole('link', { name: 'Import your menu' }).click();
    await page.locator('textarea').first().fill('Mains:\nTest soup 7.50');
    await expect(page.getByText('1 dish', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Import 1 dish', exact: true }).click();
    await expect(page.getByRole('link', { name: 'Continue to table QR codes' })).toBeVisible();
    const health = await page.request.get('/api/health');
    expect((await health.json()).trialDays).toBe(45);
  });

  test('split-screen playground: guest order lands on the kitchen screen and walks to bump', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('/demo');
    await expect(page.getByRole('heading', { name: /Order as a guest/i })).toBeVisible();

    const guest = page.getByRole('region', { name: 'Guest phone' });
    const kitchen = page.getByRole('region', { name: 'Kitchen screen' });
    await expect(kitchen.getByText('No open tickets yet')).toBeVisible();

    await guest.getByRole('button', { name: /^Flat White/ }).click();
    await page.getByRole('dialog').getByText('Oat milk').click();
    await page.getByRole('dialog').getByRole('button', { name: /Add to order/ }).click();
    await guest.getByRole('button', { name: 'No nuts' }).click();
    await guest.getByRole('button', { name: /Place order to kitchen/ }).click();

    const ticket = kitchen.getByRole('article', { name: /Table 4/ });
    await expect(ticket).toContainText('1× Flat White');
    await expect(ticket).toContainText('Oat milk');
    await expect(ticket).toContainText('ALLERGY: No nuts');

    await ticket.getByRole('button', { name: /Accept/ }).click();
    await ticket.getByRole('button', { name: /Start firing/ }).click();
    await ticket.getByRole('button', { name: /Mark ready/ }).click();
    await expect(page.getByText(/Your order · Table 4/)).toContainText('Ready on pass');
    await ticket.getByRole('button', { name: /Bump/ }).click();
    await expect(kitchen.getByRole('article')).toHaveCount(0);

    // 86 sync: kitchen marks an item sold out, guest menu shows it instantly
    await page.getByRole('button', { name: /Test 86'd/ }).click();
    await expect(guest.getByRole('button', { name: /^Almond Croissant/ })).toBeDisabled();

    // Scenario spawns three tickets
    await page.getByRole('button', { name: /Morning coffee rush/ }).click();
    await expect(kitchen.getByRole('article')).toHaveCount(3);

    expect(errors).toEqual([]);
  });

  test('a guest can send a sample order to the demo kitchen in another browser session', async ({ page, browser }) => {
    await page.goto('/demo');
    await page.getByRole('button', { name: /Scan on real phone/ }).click();
    await page.getByRole('button', { name: 'Open demo kitchen' }).click();
    await expect(page.getByRole('status')).toHaveText('Waiting for a sample order');
    const guestLink = await page.getByRole('link', { name: 'Open guest menu in a new tab' }).getAttribute('href');
    const guest = await browser.newPage();
    try {
      await guest.goto(new URL(guestLink!, page.url()).href);
      await guest.getByRole('button', { name: 'Send sample order' }).click();
      await expect(page.getByRole('status')).toHaveText('New order · Table 4');
      await page.getByRole('button', { name: 'Accept ticket' }).click();
      await page.getByRole('button', { name: 'Mark ready' }).click();
      await expect(guest.getByRole('status')).toHaveText('Ready');
    } finally {
      await guest.close();
    }
  });
});
