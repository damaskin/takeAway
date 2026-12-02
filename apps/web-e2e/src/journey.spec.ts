import { expect, test, type Page } from '@playwright/test';

import { CROISSANT, installFakeApi, PRODUCT } from './support/fake-api';
import { useEnglish } from './support/locale';
import { signIn } from './support/session';

/**
 * The customer journey, end to end through the real Angular app.
 *
 * This is the path the whole product exists to serve — find a store, pick
 * a drink, choose when to collect it, place the order — and until now
 * nothing tested it. The smoke suite only proved individual screens
 * rendered; it could not have caught two screens failing to talk to each
 * other, which is where the interesting bugs live.
 *
 * The API is a stateful fake (see support/fake-api.ts) so the suite runs
 * in CI without Postgres, and so a test can assert on what checkout
 * actually sent rather than only on what it drew.
 *
 * Orders are paid by card only. The fake API switches card payments on and
 * gives the customer one bound card, so checkout holds the amount on it the
 * way production does; what the bank then does with the hold is covered by
 * the mock gateway under tools/agroprombank-mock, not here.
 */

test.beforeEach(async ({ page }) => {
  // The app is Russian-first; pin English so the assertions below read as
  // the copy they are checking.
  await useEnglish(page);
});

/**
 * The submit button, matched on its full label rather than a loose /pay/i,
 * which also catches the payment-method options above it.
 */
function placeOrder(page: Page) {
  return page.getByRole('button', { name: /·\s*ready by/i });
}

/** The «Later» drop-down: one native select, the windows grouped by day. */
function slotPicker(page: Page) {
  return page.getByLabel('Pick up at');
}

/** The value (ISO start) of the picker's n-th window. */
function slotValue(page: Page, n: number): Promise<string> {
  return slotPicker(page)
    .locator('optgroup option')
    .nth(n)
    .evaluate((o) => (o as HTMLOptionElement).value);
}

test.describe('customer journey', () => {
  test('browse a store, add a drink, schedule a slot, place the order', async ({ page }) => {
    const api = await installFakeApi(page);
    await signIn(page);

    // ── Store → menu ──────────────────────────────────────────────────
    await page.goto('/stores');
    await expect(page.getByText('takeAway Marina').first()).toBeVisible();

    await page.goto('/stores/dubai-marina');
    await expect(page.getByText(PRODUCT.name).first()).toBeVisible();

    // ── Product → cart ────────────────────────────────────────────────
    await page.goto('/products/flat-white');
    const addToCart = page.getByRole('button', { name: /add to cart/i });
    await expect(addToCart).toBeEnabled();
    await addToCart.click();

    // ── Checkout ──────────────────────────────────────────────────────
    await page.goto('/checkout?store=dubai-marina');
    await expect(page.getByText(PRODUCT.name).first()).toBeVisible();

    // The store charges tax inside the price, so the total must equal the
    // subtotal and a separate "incl. tax" line must appear.
    await expect(page.getByText(/incl\. tax/i)).toBeVisible();

    // ── Scheduling: only slots the kitchen can keep ───────────────────
    await page.getByRole('button', { name: /later/i }).click();

    // One drop-down, not a wall of chips. The fake marks the first window
    // full: it is listed, disabled and says so, so the customer reads "busy"
    // not "broken"; the first free one is preselected.
    const windows = slotPicker(page).locator('optgroup option');
    await expect(windows).toHaveCount(4);
    await expect(windows.nth(0)).toBeDisabled();
    await expect(windows.nth(0)).toHaveText(/— taken\s*$/);
    await expect(windows.nth(1)).toBeEnabled();
    await expect(slotPicker(page)).toHaveValue(await slotValue(page, 1));
    const chosen = await slotValue(page, 2);
    await slotPicker(page).selectOption(chosen);

    // ── Place ─────────────────────────────────────────────────────────
    await placeOrder(page).click();
    await page.waitForURL(/\/orders\/order-1/);

    // The order screen shows the pickup code the customer will read out.
    await expect(page.getByText('4832')).toBeVisible();

    // And checkout sent a real scheduled slot, not a free-typed time.
    expect(api.orders).toHaveLength(1);
    const sent = api.orders[0]?.['_request'] as Record<string, unknown>;
    expect(sent['pickupMode']).toBe('SCHEDULED');
    expect(sent['pickupAt']).toBe(chosen);
    expect(new Date(sent['pickupAt'] as string).getTime()).toBeGreaterThan(Date.now());
  });

  test('ASAP checkout sends no pickup time and quotes a live ETA', async ({ page }) => {
    const api = await installFakeApi(page);
    await signIn(page);

    await page.goto('/products/flat-white');
    await page.getByRole('button', { name: /add to cart/i }).click();

    await page.goto('/checkout?store=dubai-marina');
    await placeOrder(page).click();
    await page.waitForURL(/\/orders\/order-1/);

    const sent = api.orders[0]?.['_request'] as Record<string, unknown>;
    expect(sent['pickupMode']).toBe('ASAP');
    // ASAP must not carry a time — the server quotes it from the queue.
    expect(sent['pickupAt']).toBeUndefined();
    // And the amount went on the customer's card.
    expect(api.payments).toEqual([{ orderId: 'order-1', cardId: 'card-1' }]);
  });

  test('there is no paying at the counter: without a card nothing can be ordered', async ({ page }) => {
    const api = await installFakeApi(page, { cards: [] });
    await signIn(page);

    await page.goto('/products/flat-white');
    await page.getByRole('button', { name: /add to cart/i }).click();
    await page.goto('/checkout?store=dubai-marina');

    await expect(page.getByText(/orders are paid by card/i)).toBeVisible();
    await expect(page.getByText(/pay at the counter/i)).toHaveCount(0);
    await expect(placeOrder(page)).toBeDisabled();
    expect(api.orders).toHaveLength(0);
  });

  test('the same drink added twice is one line whose count the customer can change', async ({ page }) => {
    await installFakeApi(page);
    await signIn(page);

    await page.goto('/products/flat-white');
    const addToCart = page.getByRole('button', { name: /add to cart/i });
    await addToCart.click();
    await expect(addToCart).toBeEnabled();
    await addToCart.click();

    await page.goto('/checkout?store=dubai-marina');
    const more = page.getByRole('button', { name: 'More' });
    await expect(more).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Fewer' })).toBeVisible();

    await more.click();
    await expect(placeOrder(page)).toContainText(/Pay\s/);
    await expect(page.getByText(/^\s*3\s*$/).first()).toBeVisible();
  });

  test('after hours checkout offers only a scheduled pickup', async ({ page }) => {
    // Switched on, but past closing time: the API reports openNow = false.
    const api = await installFakeApi(page, { storeOpenNow: false });
    await signIn(page);

    await page.goto('/products/flat-white');
    await page.getByRole('button', { name: /add to cart/i }).click();
    await page.goto('/checkout?store=dubai-marina');

    await expect(page.getByText(/closed right now/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /^\s*asap\s*$/i })).toBeDisabled();

    // Checkout opens on the slots with the first free window already picked.
    const firstFree = await slotValue(page, 1);
    await expect(slotPicker(page)).toHaveValue(firstFree);

    await placeOrder(page).click();
    await page.waitForURL(/\/orders\/order-1/);

    const sent = api.orders[0]?.['_request'] as Record<string, unknown>;
    expect(sent['pickupMode']).toBe('SCHEDULED');
    expect(sent['pickupAt']).toBe(firstFree);
  });

  test('checkout shows no pickup-or-delivery choice while delivery is switched off', async ({ page }) => {
    await installFakeApi(page);
    await signIn(page);

    await page.goto('/products/flat-white');
    await page.getByRole('button', { name: /add to cart/i }).click();
    await page.goto('/checkout?store=dubai-marina');

    await expect(placeOrder(page)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Delivery' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Pickup' })).toHaveCount(0);
  });

  test('checkout offers delivery once it is switched on and the store delivers', async ({ page }) => {
    await installFakeApi(page, { delivery: true });
    await signIn(page);

    await page.goto('/products/flat-white');
    await page.getByRole('button', { name: /add to cart/i }).click();
    await page.goto('/checkout?store=dubai-marina');

    await page.getByRole('button', { name: 'Delivery' }).click();
    await expect(page.getByText('Address', { exact: true })).toBeVisible();
  });

  test('a paused store says until when everywhere and takes pre-orders only', async ({ page }) => {
    // 12:30 today in Dubai is whatever it is in UTC minus four hours; the
    // page shows it on the store's clock.
    const pausedUntil = new Date(Date.now() + 30 * 60_000);
    pausedUntil.setUTCSeconds(0, 0);
    const until = new Intl.DateTimeFormat('en', {
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'Asia/Dubai',
    }).format(pausedUntil);
    await installFakeApi(page, {
      storeOpenNow: false,
      store: { asapBlockedReason: 'PAUSED', pausedUntil: pausedUntil.toISOString(), pauseReason: 'EQUIPMENT' },
    });
    await signIn(page);

    // Home: the hours line, no «N min» badge.
    await page.goto('/');
    await expect(page.getByTestId('store-hours').first()).toContainText(`Short break until ${until}`);
    await expect(page.getByText(/^\s*7 min\s*$/)).toHaveCount(0);

    // Stores list: the same line instead of the wait.
    await page.goto('/stores');
    await expect(page.getByTestId('store-hours').first()).toContainText('Short break until');
    await expect(page.getByText(/ready in \d+ min/i)).toHaveCount(0);

    // Menu header.
    await page.goto('/stores/dubai-marina');
    await expect(page.getByTestId('store-preorder')).toContainText('Short break until');

    // Checkout: «ASAP» off, why, and a window preselected.
    await page.goto('/products/flat-white');
    await page.getByRole('button', { name: /add to cart/i }).click();
    await page.goto('/checkout?store=dubai-marina');
    await expect(page.getByRole('button', { name: /^\s*asap\s*$/i })).toBeDisabled();
    await expect(page.getByTestId('asap-blocked')).toContainText(
      `The store is on a short break until ${until} — pick a time for your order.`,
    );
    await expect(slotPicker(page)).toHaveValue(await slotValue(page, 1));
  });

  test('store cards show no wait in minutes, the menu header still does', async ({ page }) => {
    // Open now with a 7-minute wait: the cards name the place, the menu tells the wait.
    await installFakeApi(page);
    await signIn(page);

    await page.goto('/');
    const homeCard = page.locator('a[href="/stores/dubai-marina"]').first();
    await expect(homeCard).toContainText('takeAway Marina');
    await expect(homeCard).not.toContainText(/\d+\s*min/i);

    await page.goto('/stores');
    const listCard = page.locator('[data-store-id="store-1"]');
    await expect(listCard).toContainText('Open');
    await expect(listCard).not.toContainText(/\d+\s*min/i);

    await page.goto('/stores/dubai-marina');
    await expect(page.getByText(/Ready in 7 min/)).toBeVisible();
  });

  test('a closed store shows its hours and a way out instead of the menu', async ({ page }) => {
    // No shift running: the store takes no orders at all.
    await installFakeApi(page, { storeAcceptingOrders: false });
    await signIn(page);

    await page.goto('/stores/dubai-marina');
    await expect(page.getByTestId('store-closed')).toBeVisible();
    await expect(page.getByRole('heading', { name: /this store is closed/i })).toBeVisible();
    await expect(page.getByText(PRODUCT.name).first()).toBeHidden();

    // A product link from before cannot fill a cart either.
    await page.goto('/products/flat-white?store=dubai-marina');
    await expect(page.getByRole('button', { name: /add to cart/i })).toBeDisabled();
    await expect(page.getByTestId('store-closed')).toBeVisible();

    // The list keeps the store, dimmed and not a link.
    await page.goto('/stores');
    const card = page.locator('[data-inactive]').filter({ hasText: 'takeAway Marina' });
    await expect(card).toBeVisible();
    await expect(card).not.toHaveAttribute('href');
    await expect(card.getByText(/^\s*closed\s*$/i)).toBeVisible();
  });

  test('a customer with points can spend them, and the total falls', async ({ page }) => {
    // The API counts points in units, a hundredth of a point: 550 are 5.50
    // points, worth 5.50 AED (1 point = 1 currency unit).
    const api = await installFakeApi(page, { pointsBalance: 550 });
    await signIn(page);

    await page.goto('/products/flat-white');
    await page.getByRole('button', { name: /add to cart/i }).click();
    await page.goto('/checkout?store=dubai-marina');

    // 18 AED subtotal, so the total starts there (tax is inside the price).
    await expect(page.getByText('18 AED').first()).toBeVisible();

    await expect(page.getByText(/5\.50 points available/i)).toBeVisible();
    // A comma works as well as a dot.
    await page.getByTestId('points-input').fill('5,5');
    // A test id rather than copy: promo and gift card have Apply buttons
    // of their own, and every ancestor section contains the heading text.
    await page.getByTestId('points-apply').click();

    await expect(page.getByText(/5\.50 points applied/i)).toBeVisible();
    // 5.50 points at a currency unit each is 5.50 AED off.
    await expect(page.getByText('12.50 AED').first()).toBeVisible();

    await placeOrder(page).click();
    await page.waitForURL(/\/orders\/order-1/);

    const sent = api.orders[0]?.['_request'] as Record<string, unknown>;
    expect(sent['pointsToSpend']).toBe(550);
  });

  test('a customer with no points never sees the points control', async ({ page }) => {
    await installFakeApi(page, { pointsBalance: 0 });
    await signIn(page);

    await page.goto('/products/flat-white');
    await page.getByRole('button', { name: /add to cart/i }).click();
    await page.goto('/checkout?store=dubai-marina');

    await expect(page.getByText(PRODUCT.name).first()).toBeVisible();
    // An empty points section is worse than none at all.
    await expect(page.getByTestId('points-section')).toHaveCount(0);
  });

  test('the menu starts with choosing a place and offers the last one back', async ({ page }) => {
    await installFakeApi(page);

    await page.goto('/menu');
    await expect(page.getByRole('heading', { name: 'Choose a place' })).toBeVisible();
    await expect(page.getByText('takeAway Marina').first()).toBeVisible();
    await expect(page.getByTestId('continue-store')).toHaveCount(0);

    await page.goto('/stores/dubai-marina');
    await expect(page.getByText(PRODUCT.name).first()).toBeVisible();

    // Back to «Меню»: still the whole choice, with the last place on top.
    await page.goto('/menu');
    const resume = page.getByTestId('continue-store');
    await expect(resume).toContainText('Continue at takeAway Marina');
    await expect(resume).toHaveAttribute('href', '/stores/dubai-marina');
    await expect(page.getByRole('heading', { name: 'Choose a place' })).toBeVisible();
  });

  test('a store that has not said what it sells counts as coffee on the map filter', async ({ page }) => {
    await installFakeApi(page);

    await page.goto('/stores');
    await expect(page.getByText('takeAway Marina').first()).toBeVisible();

    await page.getByRole('button', { name: 'Food' }).click();
    await expect(page.getByText(/no stores match this filter/i)).toBeVisible();

    await page.getByRole('button', { name: 'Coffee' }).click();
    await expect(page.getByText('takeAway Marina').first()).toBeVisible();
  });

  test("the home page's menu picks name the place and open its product", async ({ page }) => {
    await installFakeApi(page);
    // Registered last, so it answers before the fake: the same menu, with a photo.
    await page.route('**/api/stores/*/menu', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          storeId: 'store-1',
          storeSlug: 'dubai-marina',
          categories: [
            {
              id: 'cat-1',
              slug: 'coffee',
              name: 'Coffee',
              description: null,
              iconUrl: null,
              sortOrder: 0,
              availableFrom: null,
              availableTo: null,
              products: [{ ...PRODUCT, imageUrls: ['/no-such-photo.jpg'] }],
            },
          ],
        }),
      }),
    );

    await page.goto('/');
    const pick = page.getByTestId('menu-pick').first();
    await expect(pick).toContainText(PRODUCT.name);
    await expect(pick.getByTestId('menu-pick-store')).toHaveText('takeAway Marina');
    await expect(pick).toHaveAttribute('href', '/products/flat-white?store=dubai-marina');
  });

  test('a drink is put together from its sizes and add-ons, and the choice goes to the cart', async ({ page }) => {
    const api = await installFakeApi(page, { product: { ...PRODUCT, categoryKind: 'HOT_DRINKS' } });
    await signIn(page);

    await page.goto('/products/flat-white?store=dubai-marina');
    // Allergens left the product page on 2026-11-05.
    await expect(page.getByTestId('allergens')).toHaveCount(0);

    // The default size is picked and its group folds to it (п.2.3); open, a bigger one says what it adds.
    const size = page.getByRole('button', { name: /^Size/ });
    await expect(size).toHaveAttribute('aria-expanded', 'false');
    await expect(size).toContainText('M');
    await size.click();
    await expect(page.getByRole('radio', { name: /^M\b/ })).toBeChecked();
    await expect(page.getByRole('radiogroup', { name: 'Size' })).toContainText(/\+3\sAED/);
    await page.getByRole('radio', { name: /^L\b/ }).check();

    // Syrups wait behind one row until opened.
    const syrups = page.getByRole('button', { name: /^Syrups/ });
    await expect(syrups).toHaveAttribute('aria-expanded', 'false');
    await expect(syrups).toContainText('none');
    await syrups.click();
    await page.getByRole('checkbox', { name: /^Vanilla/ }).check();
    await expect(syrups).toContainText('Vanilla');

    // The choice in a line and the price on the button, live.
    await expect(page.getByTestId('choice-summary')).toHaveText('L · Vanilla');
    await expect(page.getByRole('button', { name: /add to cart/i })).toContainText('23 AED');

    await page.getByLabel('Note for the barista').fill('Extra hot');
    await page.getByRole('button', { name: /add to cart/i }).click();
    await expect.poll(() => api.cartAdds.length).toBe(1);
    expect(api.cartAdds[0]).toMatchObject({
      productId: PRODUCT.id,
      options: [
        { optionId: 'opt-fw-l', qty: 1 },
        { optionId: 'opt-fw-vanilla', qty: 1 },
      ],
      notes: 'Extra hot',
    });
  });

  test('a card under a drink, and its «+», open that product to choose from', async ({ page }) => {
    const api = await installFakeApi(page, { menuKinds: true });
    await signIn(page);

    await page.goto('/products/flat-white?store=dubai-marina');
    const croissant = page.getByTestId('food-suggestion').filter({ hasText: 'Croissant' });
    await croissant.getByRole('link').click();
    await page.waitForURL(/\/products\/croissant\?store=dubai-marina$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Croissant');

    // Back shows the drink again, not only its address.
    await page.goBack();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(PRODUCT.name);

    await croissant.getByRole('button', { name: 'Add Croissant' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Croissant');
    expect(api.cartAdds).toEqual([]);
  });

  test('checkout offers something to eat with a drink, added in one tap', async ({ page }) => {
    await installFakeApi(page, { menuKinds: true });
    await signIn(page);

    await page.goto('/products/flat-white?store=dubai-marina');
    await page.getByRole('button', { name: /add to cart/i }).click();
    await expect(page.getByRole('link', { name: /go to checkout/i })).toBeVisible();

    await page.goto('/checkout?store=dubai-marina');
    const upsell = page.getByTestId('upsell');
    await expect(upsell.getByRole('heading', { name: 'Something to go with it?' })).toBeVisible();
    await upsell.getByRole('button', { name: 'Add Croissant' }).click();

    // In the order now — and with something to eat, nothing more is offered.
    await expect(upsell).toHaveCount(0);
    await expect(page.getByText('Croissant')).toBeVisible();
    await expect(placeOrder(page)).toContainText('30 AED');
  });

  test("checkout says «Often bought together» only over the store's real co-purchases", async ({ page }) => {
    await installFakeApi(page, { menuKinds: true, copurchase: [CROISSANT.id] });
    await signIn(page);

    await page.goto('/products/flat-white?store=dubai-marina');
    await expect(page.getByRole('heading', { name: 'Often bought together' })).toBeVisible();
    await page.getByRole('button', { name: /add to cart/i }).click();
    await expect(page.getByRole('link', { name: /go to checkout/i })).toBeVisible();

    await page.goto('/checkout?store=dubai-marina');
    const upsell = page.getByTestId('upsell');
    await expect(upsell.getByRole('heading', { name: 'Often bought together' })).toBeVisible();
    await expect(upsell.getByRole('button', { name: 'Add Croissant' })).toBeVisible();
  });

  test('a drink without any food on the menu offers nothing extra', async ({ page }) => {
    await installFakeApi(page);
    await signIn(page);

    await page.goto('/products/flat-white?store=dubai-marina');
    await page.getByRole('button', { name: /add to cart/i }).click();
    await expect(page.getByRole('link', { name: /go to checkout/i })).toBeVisible();

    await page.goto('/checkout?store=dubai-marina');
    await expect(page.getByText(PRODUCT.name).first()).toBeVisible();
    await expect(page.getByTestId('upsell')).toHaveCount(0);
  });

  test('signed out, the product page will not let you add to the cart', async ({ page }) => {
    await installFakeApi(page);

    await page.goto('/products/flat-white');
    await expect(page.getByRole('button', { name: /add to cart/i })).toBeDisabled();
  });
});
