import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';

test('pickup promo applies from checkout, respects limits and survives a retry', async ({ page, browser, request }) => {
  test.setTimeout(90_000);
  const signup = await request.post('/api/auth/signup', { data: {
    email: `promo-${Date.now()}@ordernflow.test`, password: 'PilotPass123!', fullName: 'Pilot Owner',
    restaurantName: `Promo café ${Date.now()}`, countryCode: 'GB',
  } });
  expect(signup.ok()).toBeTruthy();
  const session = await signup.json();
  const headers = { Authorization: `Bearer ${session.token}` };
  const venue = await (await request.get('/api/restaurant', { headers })).json();
  const pickupUrl = `/pickup/${venue.slug}`;
  const pickupApi = `/api/public/venues/${venue.slug}/pickup`;
  expect((await request.patch('/api/restaurant/ordering', { headers, data: { pickupEnabled: true } })).ok()).toBeTruthy();
  const category = await (await request.post('/api/menu/categories', { headers, data: { name: 'Coffee' } })).json();
  const item = await (await request.post('/api/menu/items', { headers, data: {
    categoryId: category.id, name: 'Pickup latte', priceMinor: 500,
  } })).json();

  await page.addInitScript(({ token, user }) => {
    localStorage.setItem('orderflow.token', token);
    localStorage.setItem('orderflow.user', JSON.stringify(user));
  }, session);
  await page.goto('/app/settings');
  const settings = page.getByRole('region', { name: 'Pickup promo codes' });
  await settings.getByLabel('Code', { exact: true }).fill('latte10');
  await settings.getByLabel('Discount (%)').fill('10');
  await settings.getByLabel('Minimum items total', { exact: false }).fill('10');
  await settings.getByLabel('Total uses').fill('1');
  await settings.getByRole('button', { name: 'Create promo code' }).click();
  await expect(settings.getByText('LATTE10', { exact: true })).toBeVisible();

  const guest = await browser.newPage({ locale: 'en-GB' });
  await guest.goto(new URL(pickupUrl, page.url()).href);
  await guest.getByRole('button', { name: /Pickup latte/ }).click();
  await guest.getByRole('textbox', { name: 'Promo code', exact: true }).fill('latte10');
  await guest.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(guest.getByText('This code requires at least £10.00 in items.')).toBeVisible();
  await expect(guest.getByRole('button', { name: /Place pickup order/ })).toBeDisabled();
  await guest.getByRole('button', { name: 'Add one Pickup latte' }).click();
  await expect(guest.getByText('Promo discount', { exact: true })).toBeVisible();
  await guest.getByRole('textbox', { name: 'Pickup name' }).fill('Sam');

  await guest.route(`**${pickupApi}/orders`, async (route) => {
    const placed = await route.fetch();
    expect(placed.ok()).toBeTruthy();
    await route.abort('connectionreset');
  }, { times: 1 });
  await guest.getByRole('button', { name: /Place pickup order.*9\.00/ }).click();
  await expect(guest.getByRole('button', { name: /Retry same ticket/ })).toBeEnabled();
  await guest.reload();
  await guest.getByRole('button', { name: /Retry same ticket/ }).click();
  await expect(guest.getByRole('heading', { name: '#1' })).toBeVisible();
  await guest.close();

  const [order] = await (await request.get('/api/orders?active=1', { headers })).json();
  expect(order).toMatchObject({ totalMinor: 900, taxMinor: 150, discountMinor: 100, discountReason: 'Promo code: LATTE10' });
  const [promo] = await (await request.get('/api/restaurant/pickup-promos', { headers })).json();
  expect(promo).toMatchObject({ code: 'LATTE10', uses: 1, useLimit: 1 });
  expect((await request.post(`${pickupApi}/promo`, { data: { code: 'LATTE10' } })).status()).toBe(422);

  const fixed = await request.post('/api/restaurant/pickup-promos', { headers, data: {
    code: 'FIXED', kind: 'fixed', value: 125, useLimit: 1,
  } });
  expect(fixed.status()).toBe(201);
  const submit = (expectedTotalMinor: number) => request.post(`${pickupApi}/orders`, { data: {
    clientRef: randomUUID(), customerName: 'Guest', promoCode: 'FIXED', expectedTotalMinor,
    lines: [{ menuItemId: item.id, quantity: 1 }],
  } });
  expect((await submit(100)).status()).toBe(409);
  const attempts = await Promise.all([submit(375), submit(375)]);
  expect(attempts.map((response) => response.status()).sort()).toEqual([200, 422]);
});
