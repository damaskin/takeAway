import { HttpException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';

import { CartChangedException } from '../cart/cart-changed.exception';
import { CartService, type StoreProduct } from '../cart/cart.service';
import { optionGroupsStub } from '../option-groups/testing/option-groups.stub';
import type { FeatureFlagsService } from '../config/feature-flags.service';
import type { DeliveryFeeService } from '../delivery/delivery-fee.service';
import type { GiftCardsService } from '../gift-cards/gift-cards.service';
import type { KitchenLoadService } from '../kitchen/kitchen-load.service';
import type { StoreAvailabilityService, StoreAvailabilityView } from '../kitchen/store-availability.service';
import type { LoyaltyService } from '../loyalty/loyalty.service';
import type { MailService } from '../mail/mail.service';
import type { ReceiptPdfService } from '../mail/receipt-pdf.service';
import type { NotificationsService } from '../notifications/notifications.service';
import type { PaymentHoldsService } from '../payments/agroprombank/payment-holds.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { PromoService } from '../promo/promo.service';
import type { RealtimeGateway } from '../realtime/realtime.gateway';
import type { ReferralsService } from '../referrals/referrals.service';
import { checkoutError } from '../common/http/checkout-error';
import { OrdersService } from './orders.service';
import type { TakeawayPromoService } from '../takeaway-promos/takeaway-promo.service';

/** A latte at 7.50 — its catalog groups are the stub's: size M by default at no surcharge, a free sugar. */
function latte(overrides: Partial<StoreProduct> = {}): StoreProduct {
  return {
    id: 'p-latte',
    brandId: 'brand-a',
    categoryId: 'cat-coffee',
    slug: 'latte',
    name: 'Латте',
    description: null,
    basePriceCents: 750,
    prepTimeSeconds: 180,
    prepParallel: false,
    caffeineLevel: null,
    calories: null,
    proteinsGrams: null,
    fatsGrams: null,
    carbsGrams: null,
    allergens: [],
    dietTags: [],
    imageUrls: [],
    visible: true,
    sortOrder: 0,
    availableFrom: null,
    availableTo: null,
    externalProvider: null,
    externalId: null,
    createdAt: new Date('2026-09-01T00:00:00Z'),
    updatedAt: new Date('2026-09-01T00:00:00Z'),
    stores: [{ storeId: 'store-1' }],
    category: { visible: true, addOnsOnly: false },
    ...overrides,
  };
}

/** Two lattes, size M, as the customer put them in the cart. */
function cartWith(product: StoreProduct) {
  return {
    id: 'cart-1',
    userId: 'user-1',
    storeId: 'store-1',
    subtotalCents: 1500,
    etaSeconds: 600,
    createdAt: new Date('2026-09-23T08:00:00Z'),
    updatedAt: new Date('2026-09-23T08:00:00Z'),
    store: {
      id: 'store-1',
      brandId: 'brand-a',
      currency: 'MDL',
      minOrderCents: 0,
      taxRateBps: 0,
      taxIncludedInPrice: true,
      fulfillmentTypes: ['TAKEAWAY'],
    },
    items: [
      {
        id: 'ci-1',
        cartId: 'cart-1',
        productId: 'p-latte',
        quantity: 2,
        optionsJson: [{ optionId: 'stub-size-m', qty: 1 }],
        unitPriceCents: 750,
        unitPrepSeconds: 180,
        notes: 'поменьше пены',
        createdAt: new Date('2026-09-23T08:00:00Z'),
        updatedAt: new Date('2026-09-23T08:00:00Z'),
        product,
      },
    ],
  };
}

/** What `productSnapshot` looks like for the latte above: its catalog picks, the older options' fields empty. */
const LATTE_SNAPSHOT = {
  id: 'p-latte',
  slug: 'latte',
  name: 'Латте',
  variationIds: [],
  modifiers: {},
  notes: 'поменьше пены',
  unitPrepSeconds: 180,
  variations: [],
  modifierLines: [],
  optionLines: [
    {
      groupId: 'stub-size',
      groupName: 'Размер',
      kind: 'VARIANT',
      type: 'A',
      optionId: 'stub-size-m',
      name: 'M',
      qty: 1,
      unitPriceCents: 0,
      freeQty: 0,
      totalCents: 0,
    },
  ],
};

/** An order placed before 2026-11-18 with the older per-product options: kept as it was bought. */
const HISTORY_SNAPSHOT = {
  id: 'p-latte',
  slug: 'latte',
  name: 'Латте',
  variationIds: ['v-l', 'v-oat'],
  modifiers: { 'm-vanilla': 2 },
  notes: 'поменьше пены',
  unitPrepSeconds: 180,
  variations: [
    { id: 'v-l', type: 'SIZE', name: 'L', priceDeltaCents: 140 },
    { id: 'v-oat', type: 'MILK', name: 'Овсяное', priceDeltaCents: 60 },
  ],
  modifierLines: [{ id: 'm-vanilla', name: 'Ваниль', count: 2, priceCents: 50 }],
  optionLines: [],
};

/** Written before options were snapshotted: ids only. */
const LEGACY_SNAPSHOT = {
  id: 'p-latte',
  slug: 'latte',
  name: 'Латте',
  variationIds: ['v-l', 'v-oat'],
  modifiers: { 'm-vanilla': 2 },
  notes: null,
  unitPrepSeconds: 180,
};

function harness() {
  const tx = {
    order: {
      create: jest.fn(
        async ({
          data,
        }: {
          data: Record<string, unknown> & { items: { create: Array<Record<string, unknown>> } };
        }) => ({
          ...data,
          id: 'order-1',
          createdAt: new Date('2026-09-23T08:01:00Z'),
          acceptedAt: null,
          startedAt: null,
          readyAt: null,
          pickedUpAt: null,
          cancelledAt: null,
          expiredAt: null,
          outForDeliveryAt: null,
          deliveredAt: null,
          riderId: null,
          items: data.items.create.map((item, i) => ({ id: `oi-${i}`, orderId: 'order-1', ...item })),
          store: { name: 'Кофейня на углу' },
        }),
      ),
    },
    cartItem: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
    cart: { update: jest.fn().mockResolvedValue({}) },
    orderEvent: { create: jest.fn().mockResolvedValue({}) },
  };

  const prisma = {
    cart: { findUnique: jest.fn(), update: jest.fn().mockResolvedValue({}) },
    cartItem: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }), update: jest.fn().mockResolvedValue({}) },
    store: {
      findUnique: jest.fn().mockResolvedValue({ brandId: 'brand-a', brand: { moderationStatus: 'APPROVED' } }),
    },
    stopListEntry: { findMany: jest.fn().mockResolvedValue([]) },
    user: { findUnique: jest.fn().mockResolvedValue({ name: 'Иван Петров' }) },
    order: { findUnique: jest.fn(), findMany: jest.fn(), count: jest.fn().mockResolvedValue(1) },
    // The order is written in an interactive transaction; the cart fix-up in
    // a batch one.
    $transaction: jest.fn((arg: unknown) =>
      typeof arg === 'function' ? (arg as (t: typeof tx) => unknown)(tx) : Promise.all(arg as Promise<unknown>[]),
    ),
  };

  const kitchen = {
    timings: jest.fn().mockReturnValue({ prepSeconds: 180, workSeconds: 360 }),
    quote: jest.fn().mockResolvedValue({
      etaSeconds: 600,
      pickupAt: new Date('2026-09-23T08:11:00Z'),
      queueFull: false,
    }),
    assertScheduledSlot: jest.fn().mockResolvedValue(undefined),
    policy: { maxAsapWaitSeconds: 2700 },
  };
  // Open for ASAP unless a test says otherwise.
  const view: StoreAvailabilityView & { brandId: string; status: string } = {
    acceptingOrders: true,
    openNow: true,
    asapBlockedReason: null,
    opensAt: null,
    closesAt: null,
    withinHours: true,
    extendedUntil: null,
    pausedUntil: null,
    pauseReason: null,
    currentEtaSeconds: 600,
    brandId: 'brand-a',
    status: 'OPEN',
  };
  const availability = { forStore: jest.fn().mockResolvedValue(view) };
  const mail = { sendOrderReceipt: jest.fn().mockResolvedValue(undefined), sendWelcome: jest.fn() };
  const receiptPdf = { render: jest.fn().mockResolvedValue(null) };
  const loyalty = {
    quoteRedemption: jest.fn().mockResolvedValue({ points: 0, discountCents: 0 }),
    debit: jest.fn().mockResolvedValue(undefined),
  };
  const promo = { validate: jest.fn(), applyAndRedeem: jest.fn().mockResolvedValue({}) };
  const takeaway = {
    reserveForOrder: jest.fn().mockResolvedValue(undefined),
    exhaustIfShort: jest.fn().mockResolvedValue(false),
  };
  const notifications = { notifyOrderStatus: jest.fn().mockResolvedValue(undefined) };
  const realtime = { emitKdsOrderChanged: jest.fn() };
  // Card payments off unless a test says otherwise.
  const holds = { paymentRequired: jest.fn().mockResolvedValue(false) };
  const config = { get: jest.fn() };

  const cart = new CartService(
    prisma as unknown as PrismaService,
    kitchen as unknown as KitchenLoadService,
    availability as unknown as StoreAvailabilityService,
    optionGroupsStub(),
  );
  // The board row of a new order is read back after it is written.
  prisma.order.findUnique.mockImplementation(async () => {
    const created = (await tx.order.create.mock.results[0]?.value) as Record<string, unknown> | undefined;
    return created && { ...created, events: [], store: { kitchenParallelism: 2 } };
  });
  const service = new OrdersService(
    prisma as unknown as PrismaService,
    realtime as unknown as RealtimeGateway,
    promo as unknown as PromoService,
    loyalty as unknown as LoyaltyService,
    config as unknown as ConfigService,
    notifications as unknown as NotificationsService,
    { deliveryEnabled: false } as FeatureFlagsService,
    {} as DeliveryFeeService,
    mail as unknown as MailService,
    receiptPdf as unknown as ReceiptPdfService,
    {} as GiftCardsService,
    {} as ReferralsService,
    kitchen as unknown as KitchenLoadService,
    cart,
    holds as unknown as PaymentHoldsService,
    takeaway as unknown as TakeawayPromoService,
  );

  /** Makes the store answer differently for this test. */
  const storeIs = (patch: Partial<typeof view>) => availability.forStore.mockResolvedValue({ ...view, ...patch });

  return { service, prisma, tx, mail, realtime, holds, kitchen, config, storeIs, promo, takeaway, loyalty };
}

const placeOrder = { cartId: 'cart-1', pickupMode: 'ASAP' as const };

describe('OrdersService.create', () => {
  it('freezes the chosen options and notes into the order line', async () => {
    const { service, prisma, tx } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));

    const order = await service.create('user-1', placeOrder);

    const created = tx.order.create.mock.calls[0]?.[0];
    expect(created?.data.items.create).toHaveLength(1);
    expect(created?.data.items.create[0]).toEqual({
      productSnapshot: LATTE_SNAPSHOT,
      quantity: 2,
      unitPriceCents: 750,
      totalCents: 1500,
    });
    expect(order.subtotalCents).toBe(1500);
    expect(order.items[0]?.productSnapshot).toEqual(LATTE_SNAPSHOT);
  });

  // A card order waits on the board as CREATED with a hold until the kitchen
  // accepts it, so the PAID-time push never fires for it; without this one
  // the kitchen learnt about the order only on its next poll.
  it('refuses any order while the store takes none at all', async () => {
    const { service, prisma, tx, storeIs } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));
    storeIs({ acceptingOrders: false, openNow: false });

    await expect(service.create('user-1', placeOrder)).rejects.toMatchObject({
      status: 400,
      response: expect.objectContaining({ code: 'STORE_NOT_TAKING_ORDERS' }),
    });
    expect(tx.order.create).not.toHaveBeenCalled();
  });

  // Working hours win over the shift (owner decision 2026-10-14).
  it.each([
    ['nobody is on shift', 'SHIFT_CLOSED' as const, null],
    ['the hours are over though the shift is open', 'OUTSIDE_HOURS' as const, new Date('2026-09-24T06:00:00Z')],
  ])('refuses an ASAP order while %s, saying why and when it opens', async (_label, reason, opensAt) => {
    const { service, prisma, tx, storeIs } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));
    storeIs({ openNow: false, asapBlockedReason: reason, opensAt });

    await expect(service.create('user-1', placeOrder)).rejects.toMatchObject({
      status: 400,
      response: expect.objectContaining({
        code: 'ASAP_UNAVAILABLE',
        reason,
        opensAt: opensAt?.toISOString() ?? null,
      }),
    });
    expect(tx.order.create).not.toHaveBeenCalled();
  });

  it('hands an ASAP order over at the spilled time, and refuses it when the queue is past the longest wait', async () => {
    const { service, prisma, tx, kitchen } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));

    await service.create('user-1', placeOrder);
    // Quoted with its own prep and kitchen work.
    expect(kitchen.quote).toHaveBeenCalledWith('store-1', 180, 360, expect.any(Date));
    expect(tx.order.create.mock.calls[0]?.[0]?.data['pickupAt']).toEqual(new Date('2026-09-23T08:11:00Z'));
    expect(kitchen.assertScheduledSlot).not.toHaveBeenCalled();

    kitchen.quote.mockResolvedValue({ etaSeconds: 3600, pickupAt: new Date(), queueFull: true });
    await expect(service.create('user-1', placeOrder)).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ASAP_UNAVAILABLE', reason: 'QUEUE_FULL' }),
    });
  });

  it('refuses an ASAP order while the kitchen is paused, naming when the pause ends', async () => {
    const { service, prisma, tx, storeIs } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));
    const pausedUntil = new Date('2026-09-23T09:30:00Z');
    storeIs({ openNow: false, asapBlockedReason: 'PAUSED', pausedUntil, pauseReason: 'EQUIPMENT' });

    await expect(service.create('user-1', placeOrder)).rejects.toMatchObject({
      status: 400,
      response: expect.objectContaining({
        code: 'ASAP_UNAVAILABLE',
        reason: 'PAUSED',
        pausedUntil: '2026-09-23T09:30:00.000Z',
        closesAt: null,
      }),
    });
    expect(tx.order.create).not.toHaveBeenCalled();
  });

  it('refuses an ASAP order the store-level ETA already would not make before the closing, naming the closing', async () => {
    const { service, prisma, storeIs } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));
    storeIs({ openNow: false, asapBlockedReason: 'CLOSING_SOON', closesAt: new Date('2026-09-23T18:00:00Z') });

    await expect(service.create('user-1', placeOrder)).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ASAP_UNAVAILABLE',
        reason: 'CLOSING_SOON',
        closesAt: '2026-09-23T18:00:00.000Z',
        pausedUntil: null,
      }),
    });
  });

  it('refuses an ASAP order whose own handover would be after the closing (item 6)', async () => {
    const { service, prisma, tx, kitchen, storeIs } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));
    // The store takes ASAP orders, but this one (spill included) is due 08:11 and the store closes at 08:10.
    storeIs({ closesAt: new Date('2026-09-23T08:10:00Z') });

    await expect(service.create('user-1', placeOrder)).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ASAP_UNAVAILABLE',
        reason: 'CLOSING_SOON',
        closesAt: '2026-09-23T08:10:00.000Z',
      }),
    });
    expect(tx.order.create).not.toHaveBeenCalled();

    // Extended to 08:30: the same order is taken.
    storeIs({ closesAt: new Date('2026-09-23T08:10:00Z'), extendedUntil: new Date('2026-09-23T08:30:00Z') });
    await service.create('user-1', placeOrder);
    expect(tx.order.create).toHaveBeenCalled();
    expect(kitchen.quote).toHaveBeenCalled();
  });

  it('takes a pre-order while the shift is closed — at 01:00 for the morning', async () => {
    const { service, prisma, tx, kitchen, storeIs } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));
    storeIs({ openNow: false, asapBlockedReason: 'OUTSIDE_HOURS' });
    const pickupAt = new Date(Date.now() + 8 * 60 * 60 * 1000);

    await service.create('user-1', { cartId: 'cart-1', pickupMode: 'SCHEDULED', pickupAt });

    expect(kitchen.assertScheduledSlot).toHaveBeenCalledWith('store-1', pickupAt, 360);
    expect(tx.order.create.mock.calls[0]?.[0]?.data).toMatchObject({ pickupMode: 'SCHEDULED', pickupAt });
  });

  it('holds a pre-order to the slot rules', async () => {
    const { service, prisma, tx, kitchen } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));
    kitchen.assertScheduledSlot.mockRejectedValue(new Error('closed at that time'));
    const pickupAt = new Date(Date.now() + 2 * 60 * 60 * 1000);

    await expect(service.create('user-1', { cartId: 'cart-1', pickupMode: 'SCHEDULED', pickupAt })).rejects.toThrow(
      'closed at that time',
    );
    expect(tx.order.create).not.toHaveBeenCalled();
  });

  it('starts the acceptance clock at once when nothing is paid online, and not before the payment otherwise', async () => {
    const paidLater = harness();
    paidLater.holds.paymentRequired.mockResolvedValue(true);
    paidLater.prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));
    await paidLater.service.create('user-1', placeOrder);
    const online = paidLater.tx.order.create.mock.calls[0]?.[0]?.data;
    expect(online?.['kitchenVisibleAt']).toBeNull();
    expect(online?.['payAtCounter']).toBe(false);

    const free = harness();
    free.prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));
    await free.service.create('user-1', placeOrder);
    expect(free.tx.order.create.mock.calls[0]?.[0]?.data['kitchenVisibleAt']).toBeInstanceOf(Date);
  });

  it("asks the brand's terminal, and marks an order its brand takes no online payment for as paid at the store", async () => {
    const { service, prisma, tx, holds } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));

    await service.create('user-1', placeOrder);

    expect(holds.paymentRequired).toHaveBeenCalledWith(
      expect.objectContaining({
        brandId: expect.any(String),
        currency: expect.any(String),
        totalCents: expect.any(Number),
      }),
    );
    const data = tx.order.create.mock.calls[0]?.[0]?.data;
    expect(data?.['payAtCounter']).toBe(true);
    expect(data?.['kitchenVisibleAt']).toBeInstanceOf(Date);
  });

  it('announces the new order to the store kitchen right away', async () => {
    const { service, prisma, realtime } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));

    await service.create('user-1', placeOrder);

    expect(realtime.emitKdsOrderChanged).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'created',
        orderId: 'order-1',
        order: expect.objectContaining({
          id: 'order-1',
          status: 'CREATED',
          items: [{ productSnapshot: LATTE_SNAPSHOT, quantity: 2 }],
          // The full board row: the start time and the acceptance clock with it.
          startBy: expect.any(String),
          acceptDeadlineAt: expect.any(String),
        }),
      }),
    );
  });

  it('keeps an order that has to be paid by card off the kitchen board until its hold is in place', async () => {
    const { service, prisma, realtime, holds } = harness();
    holds.paymentRequired.mockResolvedValue(true);
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));

    await service.create('user-1', placeOrder);

    expect(realtime.emitKdsOrderChanged).not.toHaveBeenCalled();
  });

  it('keeps the name the customer gave at checkout', async () => {
    const { service, prisma, tx } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));

    await service.create('user-1', { ...placeOrder, customerName: '  Аня ' });

    expect(tx.order.create.mock.calls[0]?.[0].data['customerName']).toBe('Аня');
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
  });

  // A signed-in customer whose checkout sent no name showed up as «Без имени»
  // in the admin and «Клиент» on the kitchen board.
  it('names the order after the customer’s profile when checkout sent no name', async () => {
    const { service, prisma, tx } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));

    const order = await service.create('user-1', { ...placeOrder, customerName: '   ' });

    expect(prisma.user.findUnique).toHaveBeenCalledWith({ where: { id: 'user-1' }, select: { name: true } });
    expect(tx.order.create.mock.calls[0]?.[0].data['customerName']).toBe('Иван Петров');
    expect(order.customerName).toBe('Иван Петров');
  });

  it('leaves the name empty when neither checkout nor the profile has one', async () => {
    const { service, prisma, tx } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));
    prisma.user.findUnique.mockResolvedValue({ name: null });

    await service.create('user-1', placeOrder);

    expect(tx.order.create.mock.calls[0]?.[0].data['customerName']).toBeNull();
  });

  it('charges the menu price of today, not the one the cart remembered', async () => {
    const { service, prisma, tx } = harness();
    // The admin fixed a wrong base price after the latte went in the cart.
    prisma.cart.findUnique
      .mockResolvedValueOnce(cartWith(latte({ basePriceCents: 800 })))
      .mockResolvedValueOnce(cartWith(latte({ basePriceCents: 800 })))
      .mockResolvedValue({ ...cartWith(latte()), items: [] });

    await expect(service.create('user-1', placeOrder)).rejects.toBeInstanceOf(CartChangedException);

    expect(tx.order.create).not.toHaveBeenCalled();
    expect(prisma.cartItem.update).toHaveBeenCalledWith({
      where: { id: 'ci-1' },
      data: expect.objectContaining({ unitPriceCents: 800 }), // 7.50 in the cart, 8.00 on the menu
    });
  });

  it("loads the cart's lines as its store sells them", async () => {
    const { service, prisma } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));

    await service.create('user-1', placeOrder);

    const include = prisma.cart.findUnique.mock.calls[1]?.[0]?.include;
    expect(include.items.include.product.include.stores).toEqual({
      where: { storeId: 'store-1' },
      select: { storeId: true },
    });
  });

  // The owner took the burger off the pizzeria's menu while it sat in a cart.
  it('drops a line the store no longer sells and answers 409 instead of taking the order', async () => {
    const { service, prisma, tx } = harness();
    prisma.cart.findUnique
      .mockResolvedValueOnce(cartWith(latte({ stores: [] })))
      .mockResolvedValueOnce(cartWith(latte({ stores: [] })))
      .mockResolvedValue({ ...cartWith(latte()), items: [] });

    const err = await service.create('user-1', placeOrder).then(
      () => null,
      (e: unknown) => e,
    );

    if (!(err instanceof CartChangedException)) throw new Error(`expected a CartChangedException, got ${err}`);
    expect(err.getResponse()).toMatchObject({
      items: [{ cartItemId: 'ci-1', reason: 'PRODUCT_UNAVAILABLE', unitPriceCents: null }],
    });
    expect(tx.order.create).not.toHaveBeenCalled();
  });

  it('answers 409 with a machine-readable code when a chosen option is gone', async () => {
    const { service, prisma, tx } = harness();
    const cart = cartWith(latte());
    const gone = { ...cart, items: cart.items.map((i) => ({ ...i, optionsJson: [{ optionId: 'oi-gone', qty: 1 }] })) };
    prisma.cart.findUnique
      .mockResolvedValueOnce(gone)
      .mockResolvedValueOnce(gone)
      .mockResolvedValue({ ...gone, items: [] });

    const err = await service.create('user-1', placeOrder).then(
      () => null,
      (e: unknown) => e,
    );

    if (!(err instanceof CartChangedException)) throw new Error(`expected a CartChangedException, got ${err}`);
    expect(err.getStatus()).toBe(409);
    expect(err.getResponse()).toMatchObject({
      code: 'CART_CHANGED',
      message: 'Цены или состав меню изменились — проверьте корзину',
      items: [{ cartItemId: 'ci-1', productName: 'Латте', reason: 'OPTION_UNAVAILABLE', unitPriceCents: null }],
    });
    expect(tx.order.create).not.toHaveBeenCalled();
    expect(prisma.cartItem.deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['ci-1'] } } });
  });
});

describe('OrdersService.create — unpaid orders', () => {
  it('refuses a third order while two are still waiting for payment, before touching the kitchen', async () => {
    const { service, prisma, tx, kitchen } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));
    prisma.order.count.mockResolvedValue(2);

    const err = await service.create('user-1', placeOrder).catch((e: unknown) => e as HttpException);

    expect(err).toBeInstanceOf(HttpException);
    expect((err as HttpException).getStatus()).toBe(409);
    expect((err as HttpException).getResponse()).toMatchObject({ code: 'TOO_MANY_UNPAID_ORDERS' });
    expect(kitchen.quote).not.toHaveBeenCalled();
    expect(tx.order.create).not.toHaveBeenCalled();
  });

  it('counts only this customer’s CREATED orders that cost something and have no payment through or held', async () => {
    const { service, prisma } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));
    prisma.order.count.mockResolvedValue(1);

    await service.create('user-1', placeOrder);

    expect(prisma.order.count).toHaveBeenCalledWith({
      where: {
        userId: 'user-1',
        status: 'CREATED',
        totalCents: { gt: 0 },
        payments: { none: { status: { in: ['REQUIRES_ACTION', 'SUCCEEDED'] } } },
      },
    });
  });

  it('takes the limit from ORDER_MAX_UNPAID_PER_USER', async () => {
    const { service, prisma, tx, config } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));
    prisma.order.count.mockResolvedValue(2);
    config.get.mockImplementation((key: string) => (key === 'ORDER_MAX_UNPAID_PER_USER' ? '3' : undefined));

    await service.create('user-1', placeOrder);

    expect(tx.order.create).toHaveBeenCalled();
  });
});

describe('OrdersService.listForAdmin', () => {
  it('says what went back to the guest; the amount and the status stay as they were', async () => {
    const { service, prisma } = harness();
    const row = (orderCode: string, status: string, refunds: number[]) => ({
      id: orderCode,
      orderCode,
      status,
      pickupMode: 'ASAP',
      pickupAt: new Date('2026-12-07T10:50:00Z'),
      createdAt: new Date('2026-12-07T10:38:00Z'),
      subtotalCents: 100,
      discountCents: 0,
      pointsDiscountCents: 0,
      takeawayDiscountCents: 0,
      totalCents: 100,
      currency: 'RUP',
      storeId: 'store-1',
      store: { name: 'Покровская', timezone: 'Europe/Chisinau' },
      items: [{ quantity: 1 }],
      payments: refunds.map((refundedCents) => ({ refundedCents })),
      cancelledBy: null,
      cancelReason: null,
    });
    prisma.order.findMany.mockResolvedValue([
      row('1933', 'PICKED_UP', [100]),
      // A declined attempt first, then the payment that went through.
      row('2720', 'CANCELLED', [0, 100]),
      row('7466', 'PICKED_UP', [0]),
      row('0271', 'CANCELLED', []),
    ]);

    const list = await service.listForAdmin({ brandId: 'brand-a' });

    expect(list.map((o) => [o.orderCode, o.status, o.totalCents, o.refundedCents])).toEqual([
      ['1933', 'PICKED_UP', 100, 100],
      ['2720', 'CANCELLED', 100, 100],
      ['7466', 'PICKED_UP', 100, 0],
      ['0271', 'CANCELLED', 100, 0],
    ]);
  });
});

describe('OrdersService order detail and receipt', () => {
  function storedOrder(snapshots: unknown[]) {
    return {
      id: 'order-1',
      orderCode: '4832',
      status: 'PAID',
      fulfillmentType: 'PICKUP',
      pickupMode: 'ASAP',
      pickupAt: new Date('2026-09-23T08:15:00Z'),
      createdAt: new Date('2026-09-23T08:01:00Z'),
      storeId: 'store-1',
      userId: 'user-1',
      customerName: null,
      customerPhone: null,
      notes: null,
      currency: 'MDL',
      subtotalCents: 1500,
      discountCents: 0,
      taxCents: 0,
      deliveryFeeCents: 0,
      giftCardCents: 0,
      totalCents: 1500,
      couponCode: null,
      giftCardCode: null,
      items: snapshots.map((productSnapshot, i) => ({
        id: `oi-${i}`,
        productSnapshot,
        quantity: 2,
        unitPriceCents: 750,
        totalCents: 1500,
      })),
      payments: [],
      events: [],
      store: { name: 'Кофейня на углу', taxIncludedInPrice: true },
      user: { email: 'guest@example.com', name: null },
    };
  }

  it('shows the admin what each line was made with — the older options of an order from before too — and old orders by name alone', async () => {
    const { service, prisma } = harness();
    prisma.order.findUnique.mockResolvedValue(storedOrder([HISTORY_SNAPSHOT, LEGACY_SNAPSHOT, LATTE_SNAPSHOT]));

    const detail = await service.getForAdmin('order-1');

    expect(detail.items[0]).toMatchObject({
      name: 'Латте',
      variations: [{ name: 'L' }, { name: 'Овсяное' }],
      modifierLines: [{ name: 'Ваниль', count: 2 }],
      notes: 'поменьше пены',
    });
    expect(detail.items[1]).toMatchObject({ name: 'Латте', variations: [], modifierLines: [], notes: null });
    expect(detail.items[2]?.optionLines.map((o) => o.name)).toEqual(['M']);
  });

  it('shows the admin how far the customer was, never where', async () => {
    const { service, prisma } = harness();
    const stored = storedOrder([LATTE_SNAPSHOT]);
    const at = new Date('2026-09-23T08:10:00Z');
    stored.events = [
      { id: 'ev-1', type: 'STATUS_CHANGED', createdAt: at, actorId: null, payload: { from: 'CREATED', to: 'PAID' } },
      {
        id: 'ev-2',
        type: 'CUSTOMER_NEARBY',
        createdAt: at,
        actorId: 'user-1',
        payload: { distanceM: 180.4, lat: 46.84, lng: 29.63 },
      },
      {
        id: 'ev-3',
        type: 'CUSTOMER_HERE',
        createdAt: at,
        actorId: 'user-1',
        payload: { distanceM: 12.1, lat: 46.841, lng: 29.631 },
      },
      { id: 'ev-4', type: 'NOTE', createdAt: at, actorId: null, payload: null },
    ] as never[];
    prisma.order.findUnique.mockResolvedValue(stored);

    const detail = await service.getForAdmin('order-1');

    expect(detail.events.map((e) => e.payload)).toEqual([
      { from: 'CREATED', to: 'PAID' },
      { distanceM: 180.4 },
      { distanceM: 12.1 },
      null,
    ]);
    expect(JSON.stringify(detail)).not.toMatch(/"(lat|lng)"/);
  });

  // docs/takeaway-promos.md §4.4: the card says the guest paid in full and takeAway owes the rest.
  it('carries the takeAway promo line on the admin detail and the customer order', async () => {
    const { service, prisma } = harness();
    const stored = {
      ...storedOrder([LATTE_SNAPSHOT]),
      discountCents: 150,
      totalCents: 1350,
      couponCode: 'AUTUMN10',
      takeawayPromoRedemption: {
        code: 'AUTUMN10',
        percent: 10,
        menuTotalCents: 1500,
        discountCents: 150,
        promo: { name: 'Осенняя акция' },
      },
    };
    prisma.order.findUnique.mockResolvedValue(stored);
    const line = {
      code: 'AUTUMN10',
      name: 'Осенняя акция',
      percent: 10,
      menuTotalCents: 1500,
      discountCents: 150,
      paidByGuestCents: 1350,
    };

    await expect(service.getForAdmin('order-1')).resolves.toMatchObject({ takeawayPromo: line });
    await expect(service.getForUser('user-1', 'order-1')).resolves.toMatchObject({ takeawayPromo: line });
    expect(prisma.order.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({ takeawayPromoRedemption: expect.anything() }),
      }),
    );

    prisma.order.findUnique.mockResolvedValue({ ...stored, takeawayPromoRedemption: null });
    await expect(service.getForAdmin('order-1')).resolves.toMatchObject({ takeawayPromo: null });
  });

  it('prints the options under each line of the receipt', async () => {
    const { service, prisma, mail } = harness();
    prisma.order.findUnique.mockResolvedValue(storedOrder([LATTE_SNAPSHOT, HISTORY_SNAPSHOT, LEGACY_SNAPSHOT]));

    await service.sendPaymentMail('order-1');

    const receipt = mail.sendOrderReceipt.mock.calls[0]?.[1] as { items: unknown[] } | undefined;
    expect(receipt?.items).toEqual([
      { name: 'Латте', options: 'M', quantity: 2, totalCents: 1500 },
      { name: 'Латте', options: 'L · Овсяное · +Ваниль ×2', quantity: 2, totalCents: 1500 },
      { name: 'Латте', options: '', quantity: 2, totalCents: 1500 },
    ]);
  });
});

/** A takeAway promo at checkout (docs/takeaway-promos.md §2.4, §4.3). */
describe('OrdersService.create — takeAway promos', () => {
  const autumn = { id: 'tp-1', code: 'AUTUMN10', name: 'Осенняя акция', percent: 10, isWelcome: false };
  const takeawayCode = (discountCents = 150) => ({
    valid: true,
    reason: null,
    reasonCode: null,
    promo: null,
    source: 'TAKEAWAY' as const,
    takeawayPromo: autumn,
    discountCents,
    pointsMultiplier: 1,
  });
  const refused = (reasonCode: string) => ({
    valid: false,
    reason: 'no',
    reasonCode,
    promo: null,
    source: null,
    takeawayPromo: null,
    discountCents: 0,
    pointsMultiplier: 1,
  });
  const withCode = { ...placeOrder, couponCode: 'autumn10' };

  it('takes D off the menu price and reserves it from the budget in the order transaction', async () => {
    const { service, prisma, tx, promo, takeaway } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));
    promo.validate.mockResolvedValue(takeawayCode());

    const order = await service.create('user-1', withCode);

    // Looked up at the store's own currency.
    expect(promo.validate).toHaveBeenCalledWith('user-1', 'autumn10', 'brand-a', 1500, expect.any(Date), {
      currency: 'MDL',
    });
    expect(tx.order.create.mock.calls[0]?.[0]?.data).toMatchObject({
      subtotalCents: 1500,
      discountCents: 150,
      takeawayDiscountCents: 150,
      totalCents: 1350,
      couponCode: 'AUTUMN10',
    });
    expect(takeaway.reserveForOrder).toHaveBeenCalledWith(tx, {
      promoId: 'tp-1',
      code: 'AUTUMN10',
      percent: 10,
      isWelcome: false,
      userId: 'user-1',
      orderId: 'order-1',
      brandId: 'brand-a',
      storeId: 'store-1',
      currency: 'MDL',
      menuTotalCents: 1500,
      discountCents: 150,
    });
    expect(promo.applyAndRedeem).not.toHaveBeenCalled();
    expect(order.takeawayPromo).toEqual({
      code: 'AUTUMN10',
      name: 'Осенняя акция',
      percent: 10,
      menuTotalCents: 1500,
      discountCents: 150,
      paidByGuestCents: 1350,
    });
  });

  it('refuses loyalty points beside a takeAway promo with PROMO_WITH_POINTS', async () => {
    const { service, prisma, tx, promo, takeaway } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));
    promo.validate.mockResolvedValue(takeawayCode());

    await expect(service.create('user-1', { ...withCode, pointsToSpend: 100 })).rejects.toMatchObject({
      status: 400,
      response: expect.objectContaining({ code: 'PROMO_WITH_POINTS' }),
    });
    expect(tx.order.create).not.toHaveBeenCalled();
    expect(takeaway.reserveForOrder).not.toHaveBeenCalled();
  });

  it('refuses loyalty points beside a brand code too: one or the other', async () => {
    const { service, prisma, tx, promo, loyalty } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));
    promo.validate.mockResolvedValue({
      ...takeawayCode(300),
      source: 'BRAND',
      takeawayPromo: null,
      promo: { id: 'p-1', code: 'COFFEE20' },
    });

    await expect(
      service.create('user-1', { ...placeOrder, couponCode: 'coffee20', pointsToSpend: 500 }),
    ).rejects.toMatchObject({
      status: 400,
      response: expect.objectContaining({ code: 'PROMO_WITH_POINTS' }),
    });
    expect(tx.order.create).not.toHaveBeenCalled();
    expect(promo.applyAndRedeem).not.toHaveBeenCalled();
    expect(loyalty.debit).not.toHaveBeenCalled();
  });

  it('refuses points beside a points-multiplier code, which has no discount of its own', async () => {
    const { service, prisma, tx, promo } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));
    promo.validate.mockResolvedValue({
      ...takeawayCode(0),
      source: 'BRAND',
      takeawayPromo: null,
      promo: { id: 'p-2', code: 'DOUBLE' },
      pointsMultiplier: 2,
    });

    await expect(
      service.create('user-1', { ...placeOrder, couponCode: 'double', pointsToSpend: 100 }),
    ).rejects.toMatchObject({ response: expect.objectContaining({ code: 'PROMO_WITH_POINTS' }) });
    expect(tx.order.create).not.toHaveBeenCalled();
  });

  it('takes a promo code with no points asked — an explicit 0 included', async () => {
    const { service, prisma, tx, promo, loyalty } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));
    promo.validate.mockResolvedValue({
      ...takeawayCode(300),
      source: 'BRAND',
      takeawayPromo: null,
      promo: { id: 'p-1', code: 'COFFEE20' },
    });

    await service.create('user-1', { ...placeOrder, couponCode: 'coffee20', pointsToSpend: 0 });

    expect(tx.order.create.mock.calls[0]?.[0]?.data).toMatchObject({ discountCents: 300, pointsSpent: 0 });
    expect(loyalty.debit).not.toHaveBeenCalled();
  });

  it('spends points with no promo code, and writes them in points in the ledger', async () => {
    const { service, prisma, tx, promo, loyalty } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));
    loyalty.quoteRedemption.mockResolvedValue({ points: 550, discountCents: 550 });

    await service.create('user-1', { ...placeOrder, pointsToSpend: 550 });

    expect(promo.validate).not.toHaveBeenCalled();
    expect(tx.order.create.mock.calls[0]?.[0]?.data).toMatchObject({
      pointsSpent: 550,
      pointsDiscountCents: 550,
      discountCents: 550,
    });
    expect(loyalty.debit).toHaveBeenCalledWith(
      'user-1',
      'order-1',
      550,
      expect.stringMatching(/ · \u22125\.50 points$/),
      tx,
    );
  });

  it('leaves a brand code as it was: the brand pays, nothing for takeAway', async () => {
    const { service, prisma, tx, promo, takeaway } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));
    promo.validate.mockResolvedValue({
      ...takeawayCode(300),
      source: 'BRAND',
      takeawayPromo: null,
      promo: { id: 'p-1', code: 'COFFEE20' },
    });

    const order = await service.create('user-1', { ...placeOrder, couponCode: 'coffee20' });

    expect(tx.order.create.mock.calls[0]?.[0]?.data).toMatchObject({
      discountCents: 300,
      takeawayDiscountCents: 0,
      couponCode: 'coffee20',
    });
    expect(promo.applyAndRedeem).toHaveBeenCalled();
    expect(takeaway.reserveForOrder).not.toHaveBeenCalled();
    expect(order.takeawayPromo).toBeNull();
  });

  it('exhausts the promo when the budget refused the order inside the transaction', async () => {
    const { service, prisma, promo, takeaway } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));
    promo.validate.mockResolvedValue(takeawayCode());
    takeaway.reserveForOrder.mockRejectedValue(
      checkoutError('PROMO_LIMIT_REACHED', 'The promo budget cannot take this order'),
    );

    await expect(service.create('user-1', withCode)).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'PROMO_LIMIT_REACHED' }),
    });
    expect(takeaway.exhaustIfShort).toHaveBeenCalledWith('AUTUMN10', 1500);
  });

  it('exhausts the promo when the check before the transaction found the budget short', async () => {
    const { service, prisma, tx, promo, takeaway } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));
    promo.validate.mockResolvedValue(refused('PROMO_LIMIT_REACHED'));

    await expect(service.create('user-1', withCode)).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'PROMO_LIMIT_REACHED' }),
    });
    expect(takeaway.exhaustIfShort).toHaveBeenCalledWith('autumn10', 1500);
    expect(tx.order.create).not.toHaveBeenCalled();
  });

  it('passes the once-per-customer refusal through and exhausts nothing', async () => {
    const { service, prisma, promo, takeaway } = harness();
    prisma.cart.findUnique.mockResolvedValue(cartWith(latte()));
    promo.validate.mockResolvedValue(takeawayCode());
    takeaway.reserveForOrder.mockRejectedValue(checkoutError('PROMO_ALREADY_USED', 'You already used this promo'));

    await expect(service.create('user-1', withCode)).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'PROMO_ALREADY_USED' }),
    });
    expect(takeaway.exhaustIfShort).not.toHaveBeenCalled();

    promo.validate.mockResolvedValue(refused('PROMO_NOT_HERE'));
    await expect(service.create('user-1', withCode)).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'PROMO_NOT_HERE' }),
    });
    expect(takeaway.exhaustIfShort).not.toHaveBeenCalled();
  });
});
