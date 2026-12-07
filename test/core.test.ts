import { parseMenuText } from '../src/server/menu/menu.service';
import { computeBill, computeTotals, itemTaxRateBp, venueTaxProfile } from '../src/server/common/money';
import { businessDateFor } from '../src/server/orders/orders.service';
import assert from 'node:assert/strict';
import { test } from 'node:test';

test('parseMenuText groups items under category headers', () => {
  const parsed = parseMenuText(`Mains:\nFish pie 16.50\nChicken 17\nDrinks:\nLemonade 3.5`);
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].items[0].priceMinor, 1650);
  assert.equal(parsed[1].items[0].name, 'Lemonade');
});

test('VAT-inclusive totals stay receipt-accurate', () => {
  const totals = computeTotals(1650, { taxRateBp: 2000, taxInclusive: true });
  assert.equal(totals.totalMinor, 1650);
  assert.equal(totals.subtotalMinor + totals.taxMinor, 1650);
});

test('US tax-exclusive adds tax on top', () => {
  const totals = computeTotals(1000, { taxRateBp: 875, taxInclusive: false });
  assert.equal(totals.subtotalMinor, 1000);
  assert.equal(totals.totalMinor, 1088);
});

test('discount rounding cannot make a zero-value tax group negative', () => {
  const totals = computeBill([
    { grossMinor: 1, taxRateBp: 0 },
    { grossMinor: 1, taxRateBp: 100 },
    { grossMinor: 1, taxRateBp: 200 },
    { grossMinor: 1, taxRateBp: 300 },
    { grossMinor: 0, taxRateBp: 10_000 },
  ], { taxRateBp: 0, taxInclusive: false }, 1);
  assert.equal(totals.subtotalMinor, 3);
  assert.equal(totals.taxMinor, 0);
  assert.equal(totals.totalMinor, 3);
});

test('NYC vs Texas sales tax is exclusive and different', async () => {
  const { resolveRegion } = await import('../src/server/auth/tax-regions');
  const nyc = resolveRegion('US', 'NYC');
  const tx = resolveRegion('US', 'TX');
  assert.equal(nyc?.taxRateBp, 888);
  assert.equal(tx?.taxRateBp, 820);
  const nycTicket = computeTotals(1000, { taxRateBp: nyc!.taxRateBp, taxInclusive: false });
  const txTicket = computeTotals(1000, { taxRateBp: tx!.taxRateBp, taxInclusive: false });
  assert.equal(nycTicket.totalMinor, 1089);
  assert.equal(txTicket.totalMinor, 1082);
});

test('UAE VAT-inclusive advertised price is the total', () => {
  const totals = computeTotals(10500, { taxRateBp: 500, taxInclusive: true });
  assert.equal(totals.totalMinor, 10500);
  assert.equal(totals.taxMinor, 500);
  assert.equal(totals.subtotalMinor, 10000);
});

test('India restaurant GST 5% stays inside the menu price', () => {
  const totals = computeTotals(10500, { taxRateBp: 500, taxInclusive: true });
  assert.equal(totals.totalMinor, 10500);
  assert.equal(totals.taxMinor, 500);
});

test('businessDateFor uses venue timezone not UTC', () => {
  const lateUtc = new Date('2026-03-20T02:30:00.000Z');
  assert.equal(businessDateFor(lateUtc, 'America/New_York'), '2026-03-19');
});

test('global country presets include major markets', async () => {
  const { COUNTRY_PRESETS } = await import('../src/server/auth/country-presets');
  const codes = COUNTRY_PRESETS.map((p) => p.countryCode);
  for (const code of ['US', 'GB', 'IN', 'AE', 'SG', 'DE', 'BR', 'ZA', 'BH', 'OM', 'KW', 'AU', 'IE']) {
    assert.ok(codes.includes(code), `missing ${code}`);
  }
});

test('Dubai bill stacks service charge, municipality fee and VAT on the fees', () => {
  const bill = computeBill([{ grossMinor: 10000 }], {
    taxRateBp: 500, taxInclusive: false, serviceChargeBp: 1000, municipalityFeeBp: 700, feesTaxable: true,
  });
  assert.deepEqual(bill, { subtotalMinor: 10000, serviceChargeMinor: 1000, municipalityFeeMinor: 700, taxMinor: 585, totalMinor: 12285 });
});

test('optional UK service charge is added without VAT on top of VAT-inclusive prices', () => {
  const bill = computeBill([{ grossMinor: 1200 }], { taxRateBp: 2000, taxInclusive: true, serviceChargeBp: 1250 });
  assert.equal(bill.taxMinor, 200);
  assert.equal(bill.serviceChargeMinor, 125);
  assert.equal(bill.totalMinor, 1325);
});

test('US service charge and sales tax are both added to the menu price', () => {
  const bill = computeBill([{ grossMinor: 1000 }], { taxRateBp: 888, taxInclusive: false, serviceChargeBp: 1800 });
  assert.deepEqual(bill, { subtotalMinor: 1000, serviceChargeMinor: 180, municipalityFeeMinor: 0, taxMinor: 89, totalMinor: 1269 });
});

test('mixed rates are taxed per rate: UK cold takeaway and German food vs drinks', () => {
  const uk = { taxRateBp: 2000, takeawayTaxRateBp: 0 };
  const coffee = itemTaxRateBp({ taxCategory: 'standard' }, uk, true);
  const sandwich = itemTaxRateBp({ taxCategory: 'reduced' }, uk, true);
  assert.equal(itemTaxRateBp({ taxCategory: 'reduced' }, uk, false), 2000);
  assert.equal(itemTaxRateBp({ taxCategory: 'zero', taxRateBp: 2000 }, uk, false), 0);
  const takeaway = computeBill([{ grossMinor: 300, taxRateBp: coffee }, { grossMinor: 450, taxRateBp: sandwich }], { taxRateBp: 2000, taxInclusive: true });
  assert.deepEqual(takeaway, { subtotalMinor: 700, serviceChargeMinor: 0, municipalityFeeMinor: 0, taxMinor: 50, totalMinor: 750 });

  const de = { taxRateBp: 1900 };
  const bill = computeBill([
    { grossMinor: 1070, taxRateBp: itemTaxRateBp({ taxRateBp: 700 }, de, false) },
    { grossMinor: 595, taxRateBp: itemTaxRateBp({}, de, false) },
  ], { taxRateBp: 1900, taxInclusive: true });
  assert.deepEqual(bill, { subtotalMinor: 1500, serviceChargeMinor: 0, municipalityFeeMinor: 0, taxMinor: 165, totalMinor: 1665 });
});

test('service charge is for table orders only and a single-rate bill matches the old totals', () => {
  const venue = { taxRateBp: 500, taxInclusive: true, serviceChargeBp: 1000, municipalityFeeBp: 700 };
  assert.equal(venueTaxProfile(venue, true).serviceChargeBp, 0);
  assert.equal(venueTaxProfile(venue, false).serviceChargeBp, 1000);
  const legacy = computeTotals(1650, { taxRateBp: 2000, taxInclusive: true });
  assert.deepEqual(computeBill([{ grossMinor: 1000 }, { grossMinor: 650 }], { taxRateBp: 2000, taxInclusive: true }), legacy);
});

test('blog keeps indexed slugs and has answer-engine-ready content', async () => {
  const { blogPosts, findBlogPost } = await import('../src/lib/blog');
  const indexed = [
    'tableside-ordering-qr-and-waiters', 'allergen-information-digital-menus', 'qr-ordering-bars-food-trucks-hotels',
    'tablet-kitchen-display-setup', 'qr-ordering-vs-restaurant-pos', 'restaurant-qr-ordering-cost',
    'choose-qr-ordering-software', 'how-to-get-guests-to-use-qr-ordering', 'qr-ordering-rollout-mistakes',
  ];
  for (const slug of indexed) assert.ok(findBlogPost(slug), `indexed slug removed: ${slug}`);
  assert.equal(new Set(blogPosts.map((p) => p.slug)).size, blogPosts.length);
  for (const post of blogPosts) {
    const words = post.quickAnswer.trim().split(/\s+/).length;
    assert.ok(words >= 40 && words <= 60, `${post.slug} quickAnswer has ${words} words`);
    assert.match(post.publishedAt, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(post.updatedAt >= post.publishedAt, `${post.slug} updatedAt before publishedAt`);
    assert.ok(post.keywords.length > 0 && (post.faqs?.length ?? 0) > 0, post.slug);
    assert.ok(post.description.length <= 160, `${post.slug} description is ${post.description.length} chars`);
    for (const slug of post.related) assert.ok(findBlogPost(slug), `${post.slug} links to missing ${slug}`);
  }
});

test('menu paste import handles real-world formats', async () => {
  const { parseMenu, parsePriceText } = await import('../src/lib/menu-parse');
  const flat = (text: string) => parseMenu(text).groups.flatMap((g) => g.items.map((i) => `${g.category}|${i.name}|${i.priceMinor}`));

  assert.deepEqual(flat('Starters:\nCaesar Salad 12\nCaesar salad - £12.50\nHummus, 8.50\nFalafel 9.00 AED\nAED 15 Shawarma 15\nPizza 2 for 1 10\nSoup ...... $7.25'), [
    'Starters|Caesar Salad|1200', 'Starters|Caesar salad|1250', 'Starters|Hummus|850', 'Starters|Falafel|900',
    'Starters|AED 15 Shawarma|1500', 'Starters|Pizza 2 for 1|1000', 'Starters|Soup|725',
  ]);
  // Blank lines, Windows line endings and description lines without a price never break the import.
  const messy = parseMenu('\r\nMains:\r\n\r\nFish pie 16.50\r\nServed with greens\r\n');
  assert.deepEqual(messy.groups[0].items, [{ name: 'Fish pie', priceMinor: 1650 }]);
  assert.deepEqual(messy.skipped, ['Served with greens']);

  // Spreadsheet copy with a header row, and header-less tab rows (name, description, price).
  assert.deepEqual(flat('Category\tName\tDescription\tPrice\nDrinks\tLatte\tOat milk +0.50\t£3.80\nFood\tToastie\t\t6,50'), ['Drinks|Latte|380', 'Food|Toastie|650']);
  assert.deepEqual(flat('Burger\tBeef, cheddar\t14.00\nFries\t\t4'), ['Menu|Burger|1400', 'Menu|Fries|400']);
  assert.deepEqual(flat('name,price\n"Steak, frites","1,250.00"'), ['Menu|Steak, frites|125000']);

  assert.equal(parsePriceText('1.250,00'), 1250);
  assert.equal(parsePriceText('12,50'), 12.5);
  assert.equal(parsePriceText('1,250'), 1250);
  assert.equal(parsePriceText('abc'), null);
});
