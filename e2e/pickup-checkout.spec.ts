import { expect, test } from '@playwright/test';

test('pickup guests review a changed price and see their ready order on the pickup display', async ({ page, context, request }) => {
  const signup = await request.post('/api/auth/signup', { data: {
    email: `pickup-${Date.now()}@ordernflow.test`, password: 'PilotPass123!', fullName: 'Pilot Owner',
    restaurantName: `Pickup pilot ${Date.now()}`, countryCode: 'GB',
  } });
  expect(signup.ok()).toBeTruthy();
  const session = await signup.json();
  const headers = { Authorization: `Bearer ${session.token}` };
  const venue = await (await request.get('/api/restaurant', { headers })).json();
  const pickupUrl = `/pickup/${venue.slug}`;
  const disabled = await (await request.get(`/api/public/venues/${venue.slug}/pickup`)).json();
  expect(disabled.orderingEnabled).toBe(false);
  const enabled = await request.patch('/api/restaurant/ordering', { headers, data: { pickupEnabled: true } });
  expect(enabled.ok()).toBeTruthy();
  const category = await (await request.post('/api/menu/categories', { headers, data: { name: 'Pickup menu' } })).json();
  const item = await (await request.post('/api/menu/items', { headers, data: {
    categoryId: category.id, name: 'Counter coffee', priceMinor: 350,
  } })).json();

  const guest = await context.newPage();
  await guest.setViewportSize({ width: 390, height: 844 });
  await guest.goto(pickupUrl);
  await guest.getByRole('button', { name: /Counter coffee/ }).click();
  await guest.getByRole('textbox', { name: 'Pickup name' }).fill('Sam');
  const repriced = await request.patch(`/api/menu/items/${item.id}`, { headers, data: { priceMinor: 425 } });
  expect(repriced.ok()).toBeTruthy();
  await guest.getByRole('button', { name: /Place pickup order/ }).click();
  await expect(guest.getByRole('status')).toContainText('The price of Counter coffee changed');
  expect((await (await request.get('/api/orders?active=1', { headers })).json()).length).toBe(0);
  await guest.getByRole('button', { name: /Place pickup order.*4\.25/ }).click();
  await expect(guest.getByRole('heading', { name: '#1' })).toBeVisible();

  await page.addInitScript(({ token, user }) => {
    localStorage.setItem('orderflow.token', token);
    localStorage.setItem('orderflow.user', JSON.stringify(user));
  }, session);
  const streamRequest = page.waitForRequest((stream) => new URL(stream.url()).pathname === '/api/orders/stream');
  await page.goto('/pickup-display');
  await expect(page.getByRole('status')).toHaveText('Ready order numbers will appear here.');
  const stream = await streamRequest;
  expect(new URL(stream.url()).search).toBe('');
  expect(Boolean(await stream.headerValue('Authorization'))).toBe(true);
  const [order] = await (await request.get('/api/orders?active=1', { headers })).json();
  expect(order).toMatchObject({ fulfillmentType: 'takeaway', tableId: null, totalMinor: 425 });
  await context.setOffline(true);
  await expect(page.getByRole('main').getByRole('alert')).toHaveText('Please check with staff for your order.');
  let updatedAt = order.updatedAt;
  for (const status of ['accepted', 'preparing', 'ready']) {
    const update = await request.patch(`/api/orders/${order.id}/status`, { headers, data: { status, completeItems: status === 'ready', expectedUpdatedAt: updatedAt } });
    const result = await update.json();
    expect(update.ok(), result.message).toBeTruthy();
    updatedAt = result.updatedAt;
  }
  await context.setOffline(false);
  await expect(page.getByText('#1')).toBeVisible();
  await expect(page.getByText('Sam')).toHaveCount(0);
  await expect(guest.getByRole('status')).toHaveText('Ready');
});
