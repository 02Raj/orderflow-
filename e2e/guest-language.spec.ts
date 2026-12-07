import { expect, test } from '@playwright/test';

test.use({ locale: 'ar-AE' });

test('guest language follows the browser and can be changed without clearing the cart', async ({ page }) => {
  const restaurant = { name: 'Test Café', currency: 'AED', locale: 'en-AE', taxLabel: 'VAT', taxInclusive: true, taxRateBp: 0 };
  const menu = {
    categories: [{ id: 'coffee', name: 'Coffee' }],
    items: [{ id: 'latte', categoryId: 'coffee', name: 'Latte', priceMinor: 1500, isAvailable: true, allergensConfirmed: true, allergens: ['milk'], modifiers: [] }],
  };
  const ticket = { id: 'ticket-1', orderNumber: 1, status: 'new' };
  await page.route('**/api/public/venues/test-cafe/tables/test-table', (route) =>
    route.fulfill({ json: { restaurant, table: { id: 'table-1', number: 5 }, orderingEnabled: true, menu } }));
  await page.route('**/api/public/venues/test-cafe/tables/test-table/orders**', (route) =>
    route.fulfill({ json: ticket }));
  await page.route('**/api/public/venues/test-cafe/pickup', (route) =>
    route.fulfill({ json: { restaurant, table: null, orderingEnabled: true, menu } }));

  await page.goto('/m/test-cafe/test-table');
  await expect(page.locator('[lang="ar"][dir="rtl"] main')).toBeVisible();
  await expect(page.getByRole('button', { name: 'استدعاء الطاقم' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Latte.*الحليب/ })).toBeVisible();
  await page.getByRole('button', { name: /Latte/ }).click();
  await page.getByRole('textbox', { name: 'ملاحظات للمطبخ', exact: true }).fill('Extra hot');

  await page.getByRole('combobox', { name: 'لغة القائمة' }).selectOption('fr');
  await expect(page.locator('[lang="fr"][dir="ltr"] main')).toBeVisible();
  await expect(page.getByRole('textbox', { name: 'Notes pour la cuisine', exact: true })).toHaveValue('Extra hot');
  await page.getByRole('button', { name: /Envoyer la commande/ }).click();
  await expect(page.getByRole('status')).toHaveText('Envoyée · En attente de la cuisine');

  await page.getByRole('combobox', { name: 'Langue du menu' }).selectOption('es');
  await page.goto('/pickup/test-cafe');
  await expect(page.getByRole('combobox', { name: 'Idioma del menú' })).toHaveValue('es');
  await page.getByRole('button', { name: /Latte/ }).click();
  await expect(page.getByRole('combobox', { name: 'Hora de recogida' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Hacer pedido para recoger/ })).toBeVisible();
});
