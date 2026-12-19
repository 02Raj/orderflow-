import { expect, test, type Page } from '@playwright/test';

// Runs against e2e/mock-providers.mjs (fake Rapid Router web search + LLM, fake Apify Google Maps Actor).
test.describe.configure({ mode: 'serial' });

async function signIn(page: Page) {
  await page.goto('/admin');
  await page.getByLabel('Email address').fill('admin@e2e.test');
  await page.locator('input[name="password"]').fill('e2e-admin-password-123');
  await page.getByRole('button', { name: /Sign in securely/i }).click();
  await page.getByRole('button', { name: 'Outreach' }).click();
  await expect(page.getByRole('heading', { name: 'Outreach', level: 1 })).toBeVisible();
}

function card(page: Page, name: string) {
  return page.locator('article').filter({ has: page.getByRole('heading', { name }) });
}

test.describe('Admin outreach', () => {
  test('admin outreach API refuses anonymous access', async ({ request }) => {
    expect((await request.get('/api/admin/outreach/overview')).status()).toBe(401);
    expect((await request.post('/api/admin/outreach/search', { data: { query: 'cafes' } })).status()).toBe(401);
  });

  test('find leads, draft, open in Gmail, log the send, stop on reply', async ({ page, context }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    // Never hit real Gmail from the test.
    await context.route('https://mail.google.com/**', (route) => route.fulfill({ status: 200, body: 'gmail compose' }));

    await signIn(page);

    // Keys are configured, so only the sender identity is missing.
    const banner = page.locator('div').filter({ has: page.getByText('Setup needed:', { exact: true }) }).last();
    await expect(banner).toContainText('your name and postal address');
    await expect(banner).not.toContainText('RAPIDROUTER_API_KEY');

    // Sender settings open automatically while identity is missing.
    await page.getByLabel('Your name').fill('Dev Founder');
    await page.getByLabel('Postal address').fill('12 Example Road, Leeds LS1 1AA');
    await page.getByRole('button', { name: 'Save settings' }).click();
    await expect(page.getByRole('status')).toHaveText('Settings saved.');
    await expect(page.getByText(/Setup needed/)).toHaveCount(0);

    // Lead search through mocked Rapid Router web results.
    await page.getByPlaceholder('independent cafes in Shoreditch, London').fill('cafes in Leeds');
    await page.getByPlaceholder('gb').fill('gb');
    await page.getByRole('button', { name: 'Find leads' }).click();
    await expect(page.getByRole('status')).toContainText('Found 3 venues. Added 3 new');

    // Research results have cited sources but no guessed emails.
    await page.getByRole('button', { name: 'No email: call or visit' }).click();
    await expect(card(page, 'Harbour Lane Cafe')).toBeVisible();
    await expect(card(page, 'Copper Pot Bistro')).toBeVisible();
    await expect(card(page, 'Night Owl Grill')).toBeVisible();
    await expect(card(page, 'Harbour Lane Cafe').getByRole('link', { name: 'Source' })).toHaveAttribute('href', 'https://harbourlane.example/');
    await card(page, 'Harbour Lane Cafe').getByPlaceholder('Add an email').fill('info@harbourlane.example');
    await card(page, 'Harbour Lane Cafe').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('status')).toHaveText('Email updated.');
    await page.getByRole('button', { name: 'Ready to email (1)' }).click();
    await expect(card(page, 'Harbour Lane Cafe')).toBeVisible();

    // Draft the first email.
    const harbour = card(page, 'Harbour Lane Cafe');
    await harbour.getByRole('button', { name: 'Write first email' }).click();
    await expect(harbour.locator('input').nth(1)).toHaveValue('tickets in the rush');
    await expect(harbour.getByText('12 Example Road, Leeds LS1 1AA')).toBeVisible();
    await expect(harbour.getByText(/Reply "no" and I won't email again/)).toBeVisible();

    // Founder edits the draft before sending.
    const body = harbour.locator('textarea').nth(1);
    await body.fill('Hi Harbour Lane Cafe team,\n\nQuick question about busy nights. Worth a 2-minute video?');

    // Open in Gmail: a prefilled compose tab with the edited text and the footer.
    const popupPromise = page.waitForEvent('popup');
    await harbour.getByRole('button', { name: '1. Open in Gmail' }).click();
    const popup = await popupPromise;
    await popup.waitForURL(/mail\.google\.com/);
    const compose = new URL(popup.url());
    expect(compose.searchParams.get('to')).toBe('info@harbourlane.example');
    expect(compose.searchParams.get('su')).toBe('tickets in the rush');
    expect(compose.searchParams.get('body')).toContain('Quick question about busy nights.');
    expect(compose.searchParams.get('body')).toContain('Dev Founder');
    expect(compose.searchParams.get('body')).toContain('12 Example Road, Leeds LS1 1AA');
    await popup.close();

    // Log the send: the lead leaves the queue and the counter moves.
    await harbour.getByRole('button', { name: '2. I sent it' }).click();
    await expect(page.getByRole('status')).toHaveText('Logged as sent. 1/25 today.');
    await expect(page.getByRole('button', { name: 'Ready to email (0)' })).toBeVisible();
    await expect(card(page, 'Harbour Lane Cafe')).toHaveCount(0);
    await expect(page.getByText('0 this week · 0 total')).toHaveCount(0);
    await expect(page.getByText('1 this week · 1 total')).toBeVisible();

    // In All leads it is contacted, with a follow-up scheduled but not yet due.
    await page.getByRole('button', { name: 'All leads' }).click();
    const sent = card(page, 'Harbour Lane Cafe');
    await expect(sent.getByRole('combobox')).toHaveValue('contacted');
    await expect(sent.getByText(/1\/3 sent · next/)).toBeVisible();
    await expect(sent.getByRole('button', { name: 'Write follow-up 1' })).toBeVisible();
    await expect(sent.getByText(/Follow-up is not due until/)).toBeVisible();
    await sent.getByRole('button', { name: /Show 1 sent email/ }).click();
    await expect(sent.getByText(/Quick question about busy nights/)).toBeVisible();

    // A reply stops the sequence.
    await sent.getByRole('combobox').selectOption('replied');
    await expect(page.getByRole('status')).toHaveText('Harbour Lane Cafe: Replied.');
    await expect(card(page, 'Harbour Lane Cafe').getByText('Sequence stopped (Replied).')).toBeVisible();

    // No-email venues land in the call-or-visit list.
    await page.getByRole('button', { name: 'No email: call or visit' }).click();
    await expect(card(page, 'Night Owl Grill')).toBeVisible();
    await expect(card(page, 'Night Owl Grill').getByText(/No email saved/)).toBeVisible();

    // Searching again never re-imports the same venues.
    await page.getByPlaceholder('independent cafes in Shoreditch, London').fill('cafes in Leeds');
    await page.getByRole('button', { name: 'Find leads' }).click();
    await expect(page.getByRole('status')).toContainText('Added 0 new, skipped 3 duplicates');

    expect(errors).toEqual([]);
  });

  test('opt-out blocks the address and the daily cap is enforced', async ({ page }) => {
    await signIn(page);

    await page.getByRole('button', { name: 'No email: call or visit' }).click();
    await card(page, 'Copper Pot Bistro').getByPlaceholder('Add an email').fill('hello@copperpot.example');
    await card(page, 'Copper Pot Bistro').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('status')).toHaveText('Email updated.');
    await page.getByRole('button', { name: 'Ready to email (1)' }).click();

    // Lower the cap to what was already sent today.
    await page.getByRole('button', { name: 'Edit' }).click();
    await page.getByLabel('Daily cap').fill('1');
    await page.getByRole('button', { name: 'Save settings' }).click();
    await expect(page.getByRole('status')).toHaveText('Settings saved.');

    const copper = card(page, 'Copper Pot Bistro');
    await copper.getByRole('button', { name: 'Write first email' }).click();
    await expect(copper.getByRole('button', { name: '2. I sent it' })).toBeVisible();
    await copper.getByRole('button', { name: '2. I sent it' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Daily cap of 1 reached' })).toBeVisible();

    // The owner says no: opt out removes the draft and blocks re-adding the address.
    await copper.getByRole('combobox').selectOption('opted_out');
    await expect(page.getByRole('status')).toHaveText('Copper Pot Bistro: Opted out.');
    await page.getByRole('button', { name: 'All leads' }).click();
    const optedOut = card(page, 'Copper Pot Bistro');
    await expect(optedOut.getByText('Sequence stopped (Opted out).')).toBeVisible();
    await optedOut.getByRole('textbox').first().fill('hello@copperpot.example ');
    await optedOut.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'This address opted out' })).toBeVisible();

    // Restore the cap for anyone reusing this database (the settings form is still open).
    await page.getByLabel('Daily cap').fill('25');
    await page.getByRole('button', { name: 'Save settings' }).click();
    await expect(page.getByRole('status')).toHaveText('Settings saved.');
  });

  test('Google Maps search via Apify adds venues with phone, rating, email and Instagram', async ({ page }) => {
    await signIn(page);
    const maps = page.locator('section').filter({ has: page.getByRole('heading', { name: 'Find venues on Google Maps' }) });
    await maps.getByLabel('What').fill('cafe');
    await maps.getByLabel('Where').fill('Al Barsha, Dubai, United Arab Emirates');
    await maps.getByLabel(/Places/).fill('10');
    await expect(maps.getByText('Max cost this run: $0.05')).toBeVisible();
    await maps.getByRole('button', { name: 'Search Google Maps' }).click();
    await expect(maps.getByRole('button', { name: /Searching/ })).toBeDisabled();
    await expect(page.getByRole('status').filter({ hasText: 'Google Maps: 2 places found, 2 new leads added (1 with an email)' }))
      .toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole('status').filter({ hasText: 'Cost about $0.0075' })).toBeVisible();
    await page.getByRole('button', { name: 'All leads' }).click();
    const saffron = card(page, 'Saffron Steps Cafe');
    await expect(saffron).toBeVisible();
    await expect(saffron.getByRole('textbox').first()).toHaveValue('hello@saffronsteps.example');
    await expect(saffron.getByRole('link', { name: '@saffronsteps' })).toHaveAttribute('href', 'https://www.instagram.com/saffronsteps/');
    await expect(saffron.getByRole('link', { name: 'DM' })).toHaveAttribute('href', 'https://ig.me/m/saffronsteps');
    await expect(saffron.getByRole('link', { name: 'WhatsApp' })).toHaveAttribute('href', /^https:\/\/wa\.me\/\d+\?text=Hi%20Saffron%20Steps%20Cafe%20team/);
    await expect(saffron.getByRole('link', { name: 'Google Maps' })).toBeVisible();
    await expect(saffron.getByText('★ 4.7 · 240 reviews')).toBeVisible();
    await expect(card(page, 'Dune Roasters')).toBeVisible();
  });
});
