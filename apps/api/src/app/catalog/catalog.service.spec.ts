import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';

import { FeatureFlagsService } from '../config/feature-flags.service';
import { KitchenLoadService } from '../kitchen/kitchen-load.service';
import { StoreAvailabilityService } from '../kitchen/store-availability.service';
import { typicalPrepCache } from '../kitchen/typical-prep';
import { ProductOptionGroupsService } from '../option-groups/product-option-groups.service';
import { optionGroupsStub } from '../option-groups/testing/option-groups.stub';
import { PaymentTerminalsService } from '../payments/terminals/payment-terminals.service';
import { PrismaService } from '../prisma/prisma.service';
import { CatalogService } from './catalog.service';

function storeFixture(overrides: Partial<Record<string, unknown>> = {}): Record<string, unknown> {
  return {
    id: 'store-1',
    slug: 'dubai-marina',
    name: 'takeAway Marina',
    addressLine: 'Marina Walk',
    city: 'Dubai',
    country: 'AE',
    latitude: 25.078,
    longitude: 55.141,
    status: 'OPEN',
    fulfillmentTypes: ['TAKEAWAY'],
    pickupPointType: 'SHELF',
    busyMeter: 35,
    baseEtaSeconds: 360,
    kitchenParallelism: 2,
    taxRateBps: 0,
    taxIncludedInPrice: true,
    currency: 'AED',
    heroImageUrl: null,
    timezone: 'Asia/Dubai',
    phone: null,
    email: null,
    minOrderCents: 0,
    galleryUrls: [],
    brandId: 'brand-1',
    brand: { id: 'brand-1', slug: 'takeaway', name: 'takeAway Coffee', logoUrl: null, themeOverrides: null },
    workingHours: [],
    shifts: [{ extendedUntil: null }],
    ...overrides,
  };
}

describe('CatalogService', () => {
  let service: CatalogService;
  let prisma: {
    store: { findMany: jest.Mock; findFirst: jest.Mock };
    stopListEntry: { findMany: jest.Mock };
    category: { findMany: jest.Mock };
    product: { findFirst: jest.Mock };
    order: { groupBy: jest.Mock; findMany: jest.Mock };
    cart: { findUnique: jest.Mock };
    productStore: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      store: { findMany: jest.fn(), findFirst: jest.fn() },
      stopListEntry: { findMany: jest.fn().mockResolvedValue([]) },
      category: { findMany: jest.fn().mockResolvedValue([]) },
      product: { findFirst: jest.fn() },
      // No outstanding work and empty slots, so the live ETA collapses to the store's base.
      order: { groupBy: jest.fn().mockResolvedValue([]), findMany: jest.fn().mockResolvedValue([]) },
      cart: { findUnique: jest.fn() },
      // Nothing on sale unless a test says otherwise: no typical cooking in the ETA.
      productStore: { findMany: jest.fn().mockResolvedValue([]) },
    };
    typicalPrepCache.forget();

    const moduleRef = await Test.createTestingModule({
      providers: [
        CatalogService,
        { provide: PrismaService, useValue: prisma },
        // Delivery enabled in tests so `fulfillmentTypes` passes through unchanged.
        { provide: FeatureFlagsService, useValue: { deliveryEnabled: true } },
        // Real service against the mocked client — the ETA arithmetic is
        // part of what these assertions are checking.
        KitchenLoadService,
        StoreAvailabilityService,
        // BUSY_EXTRA_WAIT_SECONDS unset: the 5-minute default.
        { provide: ConfigService, useValue: { get: () => undefined } },
        { provide: ProductOptionGroupsService, useValue: optionGroupsStub() },
      ],
    }).compile();

    service = moduleRef.get(CatalogService);
  });

  it('reports a store the kitchen marked busy as full, still taking orders, five minutes slower', async () => {
    prisma.store.findMany.mockResolvedValue([storeFixture({ status: 'OVERLOADED', busyMeter: 0 })]);
    prisma.store.findFirst.mockResolvedValue(storeFixture({ status: 'OVERLOADED', busyMeter: 0 }));

    const [listed] = await service.listStores({});
    expect(listed).toMatchObject({
      status: 'OVERLOADED',
      busyMeter: 100,
      acceptingOrders: true,
      currentEtaSeconds: 360 + 300,
    });
    await expect(service.getStore('store-1')).resolves.toMatchObject({
      busyMeter: 100,
      currentEtaSeconds: 360 + 300,
    });

    prisma.store.findMany.mockResolvedValue([storeFixture({ status: 'OPEN', busyMeter: 35 })]);
    const [normal] = await service.listStores({});
    expect(normal).toMatchObject({ busyMeter: 35, currentEtaSeconds: 360 });
  });

  it('hands no brand colours to the storefronts, whatever the brand once saved', async () => {
    prisma.store.findFirst.mockResolvedValue(
      storeFixture({
        brand: { id: 'brand-1', slug: 'b', name: 'B', logoUrl: null, themeOverrides: { '--color-caramel': '#ff0000' } },
      }),
    );
    const store = await service.getStore('store-1');
    expect(store.brand.themeOverrides).toBeNull();
    expect(prisma.store.findFirst.mock.calls[0]?.[0].include.brand.select).not.toHaveProperty('themeOverrides');
  });

  // Owner, 2026-11-27: a brand takes online payment only on its own terminal.
  // Owner, 2026-12-07: where the deployment takes payments online, a brand
  // without one does not sell — its stores are not on the storefronts.
  describe('online payment at the brand terminal', () => {
    const online = new Map([
      ['rup', { card: false, qr: true }],
      ['usd', { card: false, qr: false }],
      ['none', { card: false, qr: false }],
    ]);

    async function withTerminals(takesOnlinePayment: boolean) {
      const sells = (o: { card: boolean; qr: boolean }) => !takesOnlinePayment || o.card || o.qr;
      const terminals = {
        takesOnlinePayment,
        sells,
        onlinePaymentByStore: jest.fn(
          async (stores: ReadonlyArray<{ id: string }>) =>
            new Map(stores.map((s) => [s.id, online.get(s.id) ?? { card: false, qr: false }])),
        ),
        storeSells: jest.fn(async (s: { id: string }) => sells(online.get(s.id) ?? { card: false, qr: false })),
      };
      const moduleRef = await Test.createTestingModule({
        providers: [
          CatalogService,
          { provide: PrismaService, useValue: prisma },
          { provide: FeatureFlagsService, useValue: { deliveryEnabled: true, qrPaymentCurrencies: ['RUP'] } },
          KitchenLoadService,
          StoreAvailabilityService,
          { provide: ConfigService, useValue: { get: () => undefined } },
          { provide: ProductOptionGroupsService, useValue: optionGroupsStub() },
          { provide: PaymentTerminalsService, useValue: terminals },
        ],
      }).compile();
      return { catalog: moduleRef.get(CatalogService), terminals };
    }

    beforeEach(() => {
      prisma.store.findMany.mockResolvedValue([
        storeFixture({ id: 'rup', currency: 'RUP' }),
        storeFixture({ id: 'usd', brandId: 'brand-2', currency: 'USD' }),
        storeFixture({ id: 'none', brandId: 'brand-3', currency: 'RUP' }),
      ]);
    });

    it('lists only the stores whose brand takes an online payment, and says how', async () => {
      const { catalog, terminals } = await withTerminals(true);

      const listed = await catalog.listStores({});

      expect(terminals.onlinePaymentByStore).toHaveBeenCalledWith([
        expect.objectContaining({ id: 'rup', brandId: 'brand-1', currency: 'RUP' }),
        expect.objectContaining({ id: 'usd', brandId: 'brand-2', currency: 'USD' }),
        expect.objectContaining({ id: 'none', brandId: 'brand-3', currency: 'RUP' }),
      ]);
      expect(listed.map((s) => [s.id, s.onlinePayment])).toEqual([['rup', { card: false, qr: true }]]);
    });

    it('answers 404 for the page, menu, slots and products of a store that does not sell', async () => {
      const { catalog } = await withTerminals(true);
      prisma.store.findFirst.mockResolvedValue(storeFixture({ id: 'none', brandId: 'brand-3', currency: 'RUP' }));

      await expect(catalog.getStore('none')).rejects.toBeInstanceOf(NotFoundException);
      await expect(catalog.getMenu('none')).rejects.toBeInstanceOf(NotFoundException);
      await expect(catalog.getPickupSlots('none')).rejects.toBeInstanceOf(NotFoundException);
      await expect(catalog.getProduct('latte', 'none')).rejects.toBeInstanceOf(NotFoundException);

      prisma.store.findFirst.mockResolvedValue(storeFixture({ id: 'rup', currency: 'RUP' }));
      await expect(catalog.getStore('rup')).resolves.toMatchObject({ onlinePayment: { card: false, qr: true } });
    });

    it('keeps every store where the deployment takes no payment online (paid at the store)', async () => {
      const { catalog } = await withTerminals(false);

      const listed = await catalog.listStores({});

      expect(listed.map((s) => s.id).sort()).toEqual(['none', 'rup', 'usd']);
      expect(listed.find((s) => s.id === 'none')?.onlinePayment).toEqual({ card: false, qr: false });
    });
  });

  it('lists stores without lat/lng', async () => {
    prisma.store.findMany.mockResolvedValue([storeFixture()]);
    const result = await service.listStores({});
    expect(result).toHaveLength(1);
    expect(result[0]?.distanceMeters).toBeNull();
  });

  it('names the business and carries its logo on every store, for the store cards', async () => {
    prisma.store.findMany.mockResolvedValue([
      storeFixture(),
      storeFixture({
        id: 'store-2',
        slug: 'zerno',
        brand: { name: 'Зерно', logoUrl: 'https://cdn.takeaway.md/zerno.png' },
      }),
    ]);
    const result = await service.listStores({});
    expect(result.map((s) => [s.brandName, s.logoUrl])).toEqual([
      ['takeAway Coffee', null],
      ['Зерно', 'https://cdn.takeaway.md/zerno.png'],
    ]);
    expect(prisma.store.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({ brand: { select: { name: true, logoUrl: true } } }),
      }),
    );
  });

  describe('store kinds and photo', () => {
    it("sends what each store sells, an empty list reading as coffee, with the store's own photo", async () => {
      prisma.store.findMany.mockResolvedValue([
        storeFixture({ kinds: ['COFFEE', 'FOOD'], heroImageUrl: 'https://cdn.takeaway.md/stores/marina.jpg' }),
        storeFixture({ id: 'store-2', slug: 'burgers', kinds: ['FOOD'] }),
        storeFixture({ id: 'store-3', slug: 'old', kinds: [] }),
      ]);
      const result = await service.listStores({});
      expect(result.map((s) => [s.id, s.kinds, s.heroImageUrl])).toEqual([
        ['store-1', ['COFFEE', 'FOOD'], 'https://cdn.takeaway.md/stores/marina.jpg'],
        ['store-2', ['FOOD'], null],
        ['store-3', ['COFFEE'], null],
      ]);
    });

    it('filters the list by kind, counting a store without kinds as coffee', async () => {
      prisma.store.findMany.mockResolvedValue([]);
      await service.listStores({ kind: 'FOOD' });
      expect(prisma.store.findMany.mock.calls[0]?.[0].where).toEqual(
        expect.objectContaining({ kinds: { has: 'FOOD' } }),
      );

      await service.listStores({ kind: 'COFFEE' });
      expect(prisma.store.findMany.mock.calls[1]?.[0].where).toEqual(
        expect.objectContaining({ OR: [{ kinds: { has: 'COFFEE' } }, { kinds: { isEmpty: true } }] }),
      );

      await service.listStores({});
      expect(prisma.store.findMany.mock.calls[2]?.[0].where).not.toHaveProperty('kinds');
      expect(prisma.store.findMany.mock.calls[2]?.[0].where).not.toHaveProperty('OR');
    });

    it('carries kinds, the photo and the brand logo fallback on the store page', async () => {
      prisma.store.findFirst.mockResolvedValue(
        storeFixture({
          kinds: ['FOOD'],
          brand: {
            id: 'brand-1',
            slug: 'b',
            name: 'B',
            logoUrl: 'https://cdn.takeaway.md/b.png',
            themeOverrides: null,
          },
        }),
      );
      const store = await service.getStore('dubai-marina');
      expect(store.kinds).toEqual(['FOOD']);
      expect(store.heroImageUrl).toBeNull();
      expect(store.logoUrl).toBe('https://cdn.takeaway.md/b.png');
      expect(store.brand.logoUrl).toBe('https://cdn.takeaway.md/b.png');
    });
  });

  it('computes distance and filters by radius when lat/lng provided', async () => {
    prisma.store.findMany.mockResolvedValue([
      storeFixture({ id: 'near', latitude: 25.078, longitude: 55.141 }),
      storeFixture({ id: 'far', slug: 'far', latitude: 55.75, longitude: 37.61 }),
    ]);
    const result = await service.listStores({ lat: 25.079, lng: 55.14, radius: 5000 });
    expect(result.map((s) => s.id)).toEqual(['near']);
    expect(result[0]?.distanceMeters).toBeGreaterThan(0);
    expect(result[0]?.distanceMeters).toBeLessThan(5000);
  });

  it("adds a typical order's cooking to the «N мин» every storefront shows (item 9)", async () => {
    prisma.productStore.findMany.mockResolvedValue([
      { storeId: 'store-1', productId: 'espresso', product: { prepTimeSeconds: 60 } },
      { storeId: 'store-1', productId: 'latte', product: { prepTimeSeconds: 180 } },
      { storeId: 'store-1', productId: 'raf', product: { prepTimeSeconds: 300 } },
    ]);
    prisma.store.findMany.mockResolvedValue([storeFixture()]);
    const [store] = await service.listStores({});
    // Base 6 minutes + the median of 1, 3 and 5 minutes.
    expect(store?.currentEtaSeconds).toBe(360 + 180);
  });

  describe('availability (kitchen policy 2026-10-14)', () => {
    // 07:00–22:00 every day, Dubai time (UTC+4, no DST).
    const dayShift = Array.from({ length: 7 }, (_, weekday) => ({
      weekday,
      opensAt: 7 * 60,
      closesAt: 22 * 60,
      isClosed: false,
    }));
    const clock = (iso: string) => jest.useFakeTimers({ now: new Date(iso), doNotFake: ['nextTick', 'setImmediate'] });

    afterEach(() => jest.useRealTimers());

    it('says a paused store takes no ASAP order until the pause ends, with the reason, and pre-orders still', async () => {
      clock('2026-09-22T08:00:00Z'); // 12:00 local
      const pausedUntil = new Date('2026-09-22T08:30:00Z');
      prisma.store.findMany.mockResolvedValue([
        storeFixture({ workingHours: dayShift, pausedUntil, pauseReason: 'EQUIPMENT' }),
      ]);
      const [store] = await service.listStores({});
      expect(store).toMatchObject({
        openNow: false,
        acceptingOrders: true,
        asapBlockedReason: 'PAUSED',
        pausedUntil: '2026-09-22T08:30:00.000Z',
        pauseReason: 'EQUIPMENT',
      });

      clock('2026-09-22T08:31:00Z');
      const [after] = await service.listStores({});
      expect(after).toMatchObject({ openNow: true, pausedUntil: null, pauseReason: null });
    });

    it('stops ASAP orders the kitchen would not make before the closing (CLOSING_SOON)', async () => {
      clock('2026-09-22T17:55:00Z'); // 21:55 local, closing at 22:00 with a six-minute base
      prisma.store.findMany.mockResolvedValue([storeFixture({ workingHours: dayShift })]);
      const [store] = await service.listStores({});
      expect(store).toMatchObject({
        openNow: false,
        acceptingOrders: true,
        asapBlockedReason: 'CLOSING_SOON',
        closesAt: '2026-09-22T18:00:00.000Z',
      });
    });

    it('is open now inside working hours with a shift, and says when it closes', async () => {
      clock('2026-09-22T08:00:00Z'); // 12:00 local
      prisma.store.findMany.mockResolvedValue([storeFixture({ workingHours: dayShift })]);
      const [store] = await service.listStores({});
      expect(store).toMatchObject({
        openNow: true,
        acceptingOrders: true,
        asapBlockedReason: null,
        opensAt: null,
        closesAt: '2026-09-22T18:00:00.000Z',
      });
    });

    it('is not open now after hours though a shift is running — the hours win — but takes pre-orders', async () => {
      clock('2026-09-22T19:46:00Z'); // 23:46 local
      prisma.store.findMany.mockResolvedValue([storeFixture({ workingHours: dayShift })]);
      const [store] = await service.listStores({});
      expect(store).toMatchObject({
        status: 'OPEN',
        openNow: false,
        acceptingOrders: true,
        asapBlockedReason: 'OUTSIDE_HOURS',
        opensAt: '2026-09-23T03:00:00.000Z',
        closesAt: null,
      });
    });

    it('is open now after hours while the kitchen extended the shift', async () => {
      clock('2026-09-22T18:10:00Z'); // 22:10 local
      prisma.store.findMany.mockResolvedValue([
        storeFixture({ workingHours: dayShift, shifts: [{ extendedUntil: new Date('2026-09-22T18:30:00Z') }] }),
      ]);
      const [store] = await service.listStores({});
      expect(store?.openNow).toBe(true);
    });

    it('takes pre-orders inside working hours when no shift is open', async () => {
      clock('2026-09-22T08:00:00Z');
      prisma.store.findMany.mockResolvedValue([storeFixture({ workingHours: dayShift, shifts: [] })]);
      const [store] = await service.listStores({});
      expect(store).toMatchObject({ openNow: false, acceptingOrders: true, asapBlockedReason: 'SHIFT_CLOSED' });
    });

    it('takes nothing when the store is switched off, shift or not', async () => {
      prisma.store.findMany.mockResolvedValue([storeFixture({ status: 'CLOSED', workingHours: dayShift })]);
      const [store] = await service.listStores({});
      expect(store).toMatchObject({ openNow: false, acceptingOrders: false, asapBlockedReason: null });
    });

    it('treats a store with no hours on file as open around the clock', async () => {
      prisma.store.findMany.mockResolvedValue([storeFixture({ workingHours: [] })]);
      const [store] = await service.listStores({});
      expect(store).toMatchObject({ openNow: true, acceptingOrders: true, closesAt: null, opensAt: null });
    });

    it('reports a queue too long for ASAP and keeps the store taking pre-orders', async () => {
      // 6 minutes of base plus 6000 s of work due now over two hands: 56 minutes, past the 45-minute limit.
      prisma.order.groupBy.mockResolvedValue([{ storeId: 'store-1', status: 'PAID', _sum: { workSeconds: 6000 } }]);
      prisma.store.findMany.mockResolvedValue([storeFixture({ workingHours: [] })]);
      const [store] = await service.listStores({});
      expect(store).toMatchObject({ openNow: false, acceptingOrders: true, asapBlockedReason: 'QUEUE_FULL' });
    });

    it('is reported on the store page too', async () => {
      clock('2026-09-22T08:00:00Z');
      prisma.store.findFirst.mockResolvedValue({
        ...storeFixture({ workingHours: dayShift, shifts: [] }),
        brand: { id: 'brand-1', slug: 'takeaway', name: 'takeAway', logoUrl: null, themeOverrides: null },
      });
      const store = await service.getStore('store-1');
      expect(store).toMatchObject({ openNow: false, acceptingOrders: true, asapBlockedReason: 'SHIFT_CLOSED' });
    });
  });

  describe('pickup slots', () => {
    it("counts the cart's kitchen work when a cart of this store is passed, and ignores another store's", async () => {
      prisma.store.findFirst.mockResolvedValue({ id: 'store-1' });
      const kitchen = (service as unknown as { kitchen: KitchenLoadService }).kitchen;
      const slots = jest.spyOn(kitchen, 'pickupSlots').mockResolvedValue([]);

      prisma.cart.findUnique.mockResolvedValue({ storeId: 'store-1', items: [{ quantity: 2, unitPrepSeconds: 150 }] });
      await service.getPickupSlots('store-1', 'cart-1');
      expect(slots).toHaveBeenLastCalledWith('store-1', { workSeconds: 300 });

      prisma.cart.findUnique.mockResolvedValue({ storeId: 'store-2', items: [{ quantity: 2, unitPrepSeconds: 150 }] });
      await service.getPickupSlots('store-1', 'cart-1');
      expect(slots).toHaveBeenLastCalledWith('store-1', { workSeconds: 0 });
    });

    it('still sends capacity, always 0, for the app builds that require it', async () => {
      prisma.store.findFirst.mockResolvedValue({ id: 'store-1' });
      const kitchen = (service as unknown as { kitchen: KitchenLoadService }).kitchen;
      const at = new Date('2026-11-06T09:00:00.000Z');
      jest
        .spyOn(kitchen, 'pickupSlots')
        .mockResolvedValue([{ startsAt: at, endsAt: new Date(at.getTime() + 900_000), taken: 12, available: true }]);

      expect(await service.getPickupSlots('store-1')).toEqual([
        {
          startsAt: '2026-11-06T09:00:00.000Z',
          endsAt: '2026-11-06T09:15:00.000Z',
          taken: 12,
          capacity: 0,
          available: true,
        },
      ]);
    });
  });

  it('throws 404 when store not found', async () => {
    prisma.store.findFirst.mockResolvedValue(null);
    await expect(service.getStore('nope')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('flags products on stop-list in the menu', async () => {
    prisma.store.findFirst.mockResolvedValue({ id: 'store-1', slug: 'dubai-marina', brandId: 'brand-1' });
    prisma.stopListEntry.findMany.mockResolvedValue([{ productId: 'p-latte' }]);
    prisma.category.findMany.mockResolvedValue([
      {
        id: 'c-coffee',
        slug: 'coffee',
        name: 'Coffee',
        description: null,
        iconUrl: null,
        sortOrder: 0,
        availableFrom: null,
        availableTo: null,
        products: [
          {
            id: 'p-latte',
            categoryId: 'c-coffee',
            slug: 'latte',
            name: 'Latte',
            description: null,
            basePriceCents: 450,
            prepTimeSeconds: 180,
            caffeineLevel: 2,
            calories: 150,
            proteinsGrams: null,
            fatsGrams: null,
            carbsGrams: null,
            allergens: ['milk'],
            dietTags: [],
            imageUrls: [],
            sortOrder: 0,
          },
        ],
      },
    ]);

    const menu = await service.getMenu('dubai-marina');
    expect(menu.categories[0]?.products[0]?.onStopList).toBe(true);
  });

  // The clients pick a product's placeholder and the add-on groups from these.
  it('tells the kind of every category, and of its products', async () => {
    prisma.store.findFirst.mockResolvedValue({ id: 'store-1', slug: 'shawarma', brandId: 'brand-1' });
    const product = (id: string) => ({
      id,
      categoryId: 'c',
      slug: id,
      name: id,
      description: null,
      basePriceCents: 100,
      prepTimeSeconds: 900,
      caffeineLevel: null,
      calories: null,
      proteinsGrams: null,
      fatsGrams: null,
      carbsGrams: null,
      allergens: [],
      dietTags: [],
      imageUrls: [],
      sortOrder: 0,
    });
    prisma.category.findMany.mockResolvedValue([
      { id: 'c-food', slug: 'food', name: 'Шаурма', kind: 'FOOD', products: [product('classic')] },
      { id: 'c-hot', slug: 'coffee', name: 'Кофе', kind: 'HOT_DRINKS', products: [product('latte')] },
    ]);

    const menu = await service.getMenu('shawarma');

    expect(menu.categories.map((c) => [c.id, c.kind])).toEqual([
      ['c-food', 'FOOD'],
      ['c-hot', 'HOT_DRINKS'],
    ]);
    expect(menu.categories.map((c) => c.products[0]?.categoryKind)).toEqual(['FOOD', 'HOT_DRINKS']);
  });

  // Retired on 2026-11-05: the columns keep their data, the apps no longer get it.
  it('leaves caffeine, allergens and diet tags out of the menu and the product', async () => {
    prisma.store.findFirst.mockResolvedValue({ id: 'store-1', slug: 'cafe', brandId: 'brand-1' });
    const row = {
      id: 'p-latte',
      categoryId: 'c-hot',
      brandId: 'brand-1',
      slug: 'latte',
      name: 'Латте',
      description: null,
      basePriceCents: 450,
      prepTimeSeconds: 180,
      caffeineLevel: 2,
      calories: 150,
      proteinsGrams: 5,
      fatsGrams: 6,
      carbsGrams: 12,
      allergens: ['MILK'],
      dietTags: ['VEGETARIAN'],
      imageUrls: [],
      sortOrder: 0,
    };
    prisma.category.findMany.mockResolvedValue([
      { id: 'c-hot', slug: 'coffee', name: 'Кофе', kind: 'HOT_DRINKS', products: [row] },
    ]);
    prisma.product.findFirst.mockResolvedValue({
      ...row,
      category: { kind: 'HOT_DRINKS' },
    });

    const listed = (await service.getMenu('cafe')).categories[0]?.products[0];
    const detail = await service.getProduct('latte');

    for (const product of [listed, detail]) {
      expect(product).not.toHaveProperty('caffeineLevel');
      expect(product).not.toHaveProperty('allergens');
      expect(product).not.toHaveProperty('dietTags');
    }
  });

  // Calories and nutrition are a meal's since 2026-11-06: a coffee, a lemonade,
  // a croissant or an OTHER product sends none, whatever it has stored.
  it('sends calories and nutrition for a meal only', async () => {
    prisma.store.findFirst.mockResolvedValue({ id: 'store-1', slug: 'cafe', brandId: 'brand-1' });
    const row = (id: string, categoryId: string) => ({
      id,
      categoryId,
      brandId: 'brand-1',
      slug: id,
      name: id,
      description: null,
      basePriceCents: 450,
      prepTimeSeconds: 180,
      calories: 150,
      proteinsGrams: 5,
      fatsGrams: 6,
      carbsGrams: 12,
      imageUrls: [],
      sortOrder: 0,
    });
    const kinds = ['FOOD', 'HOT_DRINKS', 'COLD_DRINKS', 'BAKERY', 'OTHER'] as const;
    prisma.category.findMany.mockResolvedValue(
      kinds.map((kind) => ({
        id: `c-${kind}`,
        slug: kind,
        name: kind,
        kind,
        products: [row(`p-${kind}`, `c-${kind}`)],
      })),
    );

    const menu = await service.getMenu('cafe');
    const listed = Object.fromEntries(menu.categories.map((c) => [c.kind, c.products[0]]));
    const full = { calories: 150, proteinsGrams: 5, fatsGrams: 6, carbsGrams: 12 };
    const none = { calories: null, proteinsGrams: null, fatsGrams: null, carbsGrams: null };
    expect(listed['FOOD']).toMatchObject(full);
    for (const kind of kinds.filter((k) => k !== 'FOOD')) expect(listed[kind]).toMatchObject(none);

    for (const kind of kinds) {
      prisma.product.findFirst.mockResolvedValueOnce({
        ...row(`p-${kind}`, `c-${kind}`),
        category: { kind },
      });
      expect(await service.getProduct(`p-${kind}`)).toMatchObject(kind === 'FOOD' ? full : none);
    }
  });

  it('sends the category kind with a product, and reads nothing but the category with it', async () => {
    prisma.product.findFirst.mockResolvedValue({
      id: 'p-shawarma',
      categoryId: 'c-food',
      brandId: 'brand-1',
      slug: 'shawarma',
      name: 'Шаурма',
      description: null,
      basePriceCents: 100,
      prepTimeSeconds: 900,
      calories: null,
      proteinsGrams: null,
      fatsGrams: null,
      carbsGrams: null,
      imageUrls: [],
      sortOrder: 0,
      category: { kind: 'FOOD' },
    });

    const product = await service.getProduct('shawarma');

    expect(product.categoryKind).toBe('FOOD');
    expect(product.variations).toEqual([]);
    expect(product.modifiers).toEqual([]);
    expect(prisma.product.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ include: { category: { select: { kind: true } } } }),
    );
  });

  // One brand, a burger bar and a pizzeria: each store's menu holds only
  // what that store sells, and a category left empty there is not shown.
  it('shows only the products the store sells, and drops categories left empty', async () => {
    prisma.store.findFirst.mockResolvedValue({ id: 'pizza', slug: 'pizzeria', brandId: 'brand-1' });
    const category = (id: string, products: Array<Record<string, unknown>>) => ({
      id,
      slug: id,
      name: id,
      description: null,
      iconUrl: null,
      sortOrder: 0,
      availableFrom: null,
      availableTo: null,
      products,
    });
    prisma.category.findMany.mockResolvedValue([
      category('burgers', []),
      category('pizza', [
        {
          id: 'p-margherita',
          categoryId: 'pizza',
          slug: 'margherita',
          name: 'Маргарита',
          description: null,
          basePriceCents: 9000,
          prepTimeSeconds: 600,
          caffeineLevel: null,
          calories: null,
          proteinsGrams: null,
          fatsGrams: null,
          carbsGrams: null,
          allergens: [],
          dietTags: [],
          imageUrls: [],
          sortOrder: 0,
        },
      ]),
    ]);

    const menu = await service.getMenu('pizzeria');

    expect(menu.categories.map((c) => c.id)).toEqual(['pizza']);
    expect(prisma.category.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: {
          products: expect.objectContaining({
            where: { visible: true, brandId: 'brand-1', stores: { some: { storeId: 'pizza' } } },
          }),
        },
      }),
    );
  });

  // NoName's 21 «Дополнительные ингредиенты» from Poster are add-ons: the
  // category is left out of every client's menu (they all read this one).
  it('leaves hidden and add-ons-only categories out of the menu', async () => {
    prisma.store.findFirst.mockResolvedValue({ id: 'cafe', slug: 'cafe', brandId: 'brand-1' });
    prisma.category.findMany.mockResolvedValue([]);

    await service.getMenu('cafe');

    expect(prisma.category.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { brandId: 'brand-1', visible: true, addOnsOnly: false } }),
    );
  });

  it('does not open a product the menu leaves out with its category', async () => {
    prisma.product.findFirst.mockResolvedValue(null);

    await expect(service.getProduct('syrup-vanilla')).rejects.toBeInstanceOf(NotFoundException);

    expect(prisma.product.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ category: { visible: true, addOnsOnly: false } }),
      }),
    );
  });

  // Opened from a store: a product that store does not sell is not found.
  it('looks a product up as the browsed store sells it', async () => {
    prisma.store.findFirst.mockResolvedValue({ id: 'pizza', brandId: 'brand-1' });
    prisma.product.findFirst.mockResolvedValue({
      id: 'p-latte',
      categoryId: 'c-coffee',
      brandId: 'brand-1',
      slug: 'latte',
      name: 'Latte',
      description: null,
      basePriceCents: 100,
      prepTimeSeconds: 60,
      calories: null,
      proteinsGrams: null,
      fatsGrams: null,
      carbsGrams: null,
      imageUrls: [],
      sortOrder: 0,
      category: { kind: 'HOT_DRINKS' },
    });

    await service.getProduct('latte', 'pizzeria');

    const query = prisma.product.findFirst.mock.calls[0]?.[0];
    expect(query.where).toMatchObject({ brandId: 'brand-1', stores: { some: { storeId: 'pizza' } } });
  });

  // A product opened by its own URL carries no store. The cart rejects an
  // item whose brand differs from the store's, so the client has to be able
  // to pick a store that can actually make it.
  it('tells the client which brand a product belongs to', async () => {
    prisma.product.findFirst.mockResolvedValue({
      id: 'p-test',
      categoryId: 'c-coffee',
      brandId: 'brand-7',
      slug: 'test',
      name: 'Test',
      description: null,
      basePriceCents: 100,
      prepTimeSeconds: 60,
      caffeineLevel: null,
      calories: null,
      proteinsGrams: null,
      fatsGrams: null,
      carbsGrams: null,
      allergens: [],
      dietTags: [],
      imageUrls: [],
      sortOrder: 0,
      category: { kind: 'OTHER' },
    });

    const product = await service.getProduct('test');

    expect(product.brandId).toBe('brand-7');
  });

  // Two brands can both have a `latte`: the store being browsed decides.
  it("looks a product slug up inside the browsed store's brand", async () => {
    prisma.store.findFirst.mockResolvedValue({ brandId: 'brand-2' });
    prisma.product.findFirst.mockResolvedValue(null);

    await expect(service.getProduct('latte', 'noname-balka')).rejects.toBeInstanceOf(NotFoundException);

    expect(prisma.store.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { OR: [{ id: 'noname-balka' }, { slug: 'noname-balka' }] } }),
    );
    expect(prisma.product.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ OR: [{ id: 'latte' }, { slug: 'latte' }], brandId: 'brand-2' }),
      }),
    );
  });

  it('refuses a product lookup in a store that does not exist', async () => {
    prisma.store.findFirst.mockResolvedValue(null);

    await expect(service.getProduct('latte', 'nowhere')).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.product.findFirst).not.toHaveBeenCalled();
  });
});
