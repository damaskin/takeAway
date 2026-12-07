import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import type { CategoryKind, StoreFulfillment } from '@prisma/client';
import { needsOptionChoice, offersVariantAndAddon, showsNutrition } from '@takeaway/utils';
import type { StoreOnlinePayment } from '@takeaway/shared-types';

import { FeatureFlagsService } from '../config/feature-flags.service';
import { KitchenLoadService, type PickupSlot } from '../kitchen/kitchen-load.service';
import { QueuePolicyService } from '../kitchen/queue-policy.service';
import { StoreAvailabilityService, type StoreAvailabilityView } from '../kitchen/store-availability.service';
import { ProductOptionGroupsService } from '../option-groups/product-option-groups.service';
import { NO_ONLINE_PAYMENT, PaymentTerminalsService } from '../payments/terminals/payment-terminals.service';
import { PrismaService } from '../prisma/prisma.service';
import { activeStopWhere } from './option-availability';
import { SOLD_ON_ITS_OWN } from './product-listing';
import { busyMeterOf } from './store-availability';
import { storeKinds, storeKindWhere } from './store-kinds';
import { ListStoresQueryDto } from './dto/list-stores-query.dto';
import type { PickupSlotDto } from './dto/pickup-slot.dto';
import type { ReadyWindowDto } from './dto/ready-window.dto';
import type { MenuDto } from './dto/product.dto';
import type { ProductDetailDto } from './dto/product.dto';
import type { StoreDetailDto, StoreListItemDto } from './dto/store.dto';

const EARTH_RADIUS_METERS = 6371000;

/** A store's open shift, if any, with the extension past the working hours. */
const OPEN_SHIFT = { where: { closedAt: null }, select: { extendedUntil: true }, take: 1 } as const;

/** The availability fields of the store DTOs. */
function availabilityFields(view: StoreAvailabilityView | undefined) {
  return {
    acceptingOrders: view?.acceptingOrders ?? false,
    openNow: view?.openNow ?? false,
    asapBlockedReason: view?.asapBlockedReason ?? null,
    opensAt: view?.opensAt?.toISOString() ?? null,
    closesAt: view?.closesAt?.toISOString() ?? null,
    pausedUntil: view?.pausedUntil?.toISOString() ?? null,
    pauseReason: view?.pauseReason ?? null,
  };
}

/** A slot on the wire. No count cap since 2026-11-06; `capacity` stays for the app builds that require it. */
function toPickupSlotDto(slot: PickupSlot): PickupSlotDto {
  return {
    startsAt: slot.startsAt.toISOString(),
    endsAt: slot.endsAt.toISOString(),
    taken: slot.taken,
    capacity: 0,
    available: slot.available,
  };
}

@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly flags: FeatureFlagsService,
    private readonly kitchen: KitchenLoadService,
    private readonly availability: StoreAvailabilityService,
    private readonly optionGroups: ProductOptionGroupsService,
    /** Always provided by KitchenModule; unit tests written before the queue policy leave it out (= off). */
    @Optional() private readonly queue?: QueuePolicyService,
    /** Always provided by PaymentHoldsModule; unit tests that predate `onlinePayment` leave it out (field omitted). */
    @Optional() private readonly terminals?: PaymentTerminalsService,
  ) {}

  /**
   * How each store's customers can pay online — its brand's own terminal
   * (docs/agroprombank-payments.md §13.3); QR only in a currency the QR
   * payment takes. Neither: the store's orders are paid at the store.
   */
  private async onlinePaymentOf(
    stores: ReadonlyArray<{ id: string; brandId: string; currency: string }>,
  ): Promise<Map<string, StoreOnlinePayment> | null> {
    if (!this.terminals) return null;
    return this.terminals.onlinePaymentByStore(stores);
  }

  /**
   * Whether the store sells to customers: where the deployment takes
   * payments online, only with an online payment at its brand's own terminal
   * (owner, 2026-12-07 — {@link PaymentTerminalsService.sells}). Unit tests
   * that predate the terminals leave them out: every store sells.
   */
  private sells(online: Map<string, StoreOnlinePayment> | null, storeId: string): boolean {
    if (!online || !this.terminals) return true;
    return this.terminals.sells(online.get(storeId) ?? NO_ONLINE_PAYMENT);
  }

  /** 404 for a store that does not sell, as for one that does not exist. */
  private async assertSells(store: { id: string; brandId: string; currency: string }): Promise<void> {
    if (this.terminals && !(await this.terminals.storeSells(store))) throw new NotFoundException('Store not found');
  }

  /**
   * Strip `DELIVERY` from a store's advertised fulfillment modes when the
   * delivery module is globally disabled. Single gate at the catalog
   * response layer — web/TMA toggles, checkout validators, and anything
   * that reads `store.fulfillmentTypes` automatically see the right set.
   */
  private filterFulfillment(types: StoreFulfillment[]): StoreFulfillment[] {
    if (this.flags.deliveryEnabled) return types;
    return types.filter((t) => t !== 'DELIVERY');
  }

  async listStores(query: ListStoresQueryDto): Promise<StoreListItemDto[]> {
    const candidates = await this.prisma.store.findMany({
      where: {
        status: { not: 'CLOSED' },
        brand: { moderationStatus: 'APPROVED' },
        ...storeKindWhere(query.kind),
      },
      include: {
        workingHours: { select: { weekday: true, opensAt: true, closesAt: true, isClosed: true } },
        brand: { select: { name: true, logoUrl: true } },
        shifts: OPEN_SHIFT,
      },
      orderBy: [{ name: 'asc' }],
    });

    // A couple of grouped queries for every store's live queue and slots,
    // rather than a few per pin. `currentEtaSeconds` on the wire is a
    // computed figure: the store's fixed overhead plus what the queue owes
    // (and the busy wait while the kitchen has pressed «Загружены») plus a
    // typical order's cooking, pushed to the first slot with room.
    // A store whose brand takes no online payment is left out altogether.
    const online = await this.onlinePaymentOf(candidates);
    const stores = candidates.filter((s) => this.sells(online, s.id));
    const availability = await this.availability.evaluate(stores);

    const hasPoint = typeof query.lat === 'number' && typeof query.lng === 'number';
    const radius = query.radius ?? 5000;

    return stores
      .map((s) => {
        const view = availability.get(s.id);
        const currentEtaSeconds = view?.currentEtaSeconds ?? s.baseEtaSeconds;
        return {
          id: s.id,
          brandId: s.brandId,
          brandName: s.brand.name,
          logoUrl: s.brand.logoUrl,
          slug: s.slug,
          name: s.name,
          addressLine: s.addressLine,
          city: s.city,
          country: s.country,
          latitude: s.latitude,
          longitude: s.longitude,
          status: s.status,
          fulfillmentTypes: this.filterFulfillment(s.fulfillmentTypes),
          pickupPointType: s.pickupPointType,
          busyMeter: busyMeterOf(s),
          currentEtaSeconds,
          ...availabilityFields(view),
          taxRateBps: s.taxRateBps,
          taxIncludedInPrice: s.taxIncludedInPrice,
          currency: s.currency,
          timezone: s.timezone,
          heroImageUrl: s.heroImageUrl,
          kinds: storeKinds(s.kinds),
          distanceMeters: hasPoint ? haversineMeters(query.lat!, query.lng!, s.latitude, s.longitude) : null,
          ...(online ? { onlinePayment: online.get(s.id) ?? NO_ONLINE_PAYMENT } : {}),
        };
      })
      .filter((s) => !hasPoint || (s.distanceMeters ?? Infinity) <= radius)
      .sort((a, b) => {
        if (a.distanceMeters !== null && b.distanceMeters !== null) return a.distanceMeters - b.distanceMeters;
        return a.currentEtaSeconds - b.currentEtaSeconds;
      });
  }

  /**
   * Scheduled pickup windows a customer may actually choose over the next
   * 24 hours. Resolves the slug first so the public API keeps taking either
   * form. With `cartId`, a slot counts as full when that cart's kitchen
   * work would not fit it any more; a cart of another store is ignored.
   */
  async getPickupSlots(idOrSlug: string, cartId?: string): Promise<PickupSlotDto[]> {
    const store = await this.findOrderableStore(idOrSlug);

    // Under the queue policy the slots are read off the free windows, for
    // the app builds that predate them (docs/queue-policy.md 2.4).
    if (this.queue?.enabled) {
      const basket = await this.queueBasket(store.id, cartId);
      return (await this.queue.pickupSlots(store.id, basket)).map(toPickupSlotDto);
    }

    let workSeconds = 0;
    if (cartId) {
      const cart = await this.prisma.cart.findUnique({
        where: { id: cartId },
        select: { storeId: true, items: { select: { quantity: true, unitPrepSeconds: true } } },
      });
      if (cart?.storeId === store.id) workSeconds = this.kitchen.timings(cart.items).workSeconds;
    }

    const slots = await this.kitchen.pickupSlots(store.id, { workSeconds });
    return slots.map(toPickupSlotDto);
  }

  /**
   * The times a basket can be pre-ordered for over the next 24 hours, as
   * runs of whole minutes (`GET /stores/:id/ready-windows`, queue policy):
   * the cart's basket with `cartId` (a cart of another store is ignored),
   * else one position of the store's typical preparation time. With
   * `QUEUE_POLICY_ENABLED` off the free 15-minute slot starts come back as
   * one-minute windows — what the order path books then.
   */
  async getReadyWindows(idOrSlug: string, cartId?: string): Promise<ReadyWindowDto[]> {
    const store = await this.findOrderableStore(idOrSlug);
    if (!this.queue?.enabled) {
      const slots = await this.getPickupSlots(store.id, cartId);
      return slots.filter((s) => s.available).map((s) => ({ from: s.startsAt, to: s.startsAt }));
    }
    const basket = await this.queueBasket(store.id, cartId);
    const windows = await this.queue.readyWindows(store.id, basket);
    return windows.map((w) => ({ from: new Date(w.from).toISOString(), to: new Date(w.to).toISOString() }));
  }

  /** A store a customer may order from (not switched off, its brand approved and selling), by id or slug. */
  private async findOrderableStore(idOrSlug: string): Promise<{ id: string }> {
    const store = await this.prisma.store.findFirst({
      where: {
        OR: [{ id: idOrSlug }, { slug: idOrSlug }],
        status: { not: 'CLOSED' },
        brand: { moderationStatus: 'APPROVED' },
      },
      select: { id: true, brandId: true, currency: true },
    });
    if (!store) throw new NotFoundException('Store not found');
    await this.assertSells(store);
    return { id: store.id };
  }

  /** The queue positions of the customer's cart at this store, else one typical position. */
  private async queueBasket(storeId: string, cartId: string | undefined) {
    const queue = this.queue;
    if (!queue) return [];
    if (cartId) {
      const cart = await this.prisma.cart.findUnique({
        where: { id: cartId },
        select: { storeId: true, items: { select: { productId: true, quantity: true } } },
      });
      if (cart?.storeId === storeId && cart.items.length > 0) return queue.basket(cart.items);
    }
    const typical = await this.kitchen.typicalPrepByStore([storeId]);
    return [{ prepSeconds: typical.get(storeId) ?? 0 }];
  }

  async getStore(idOrSlug: string): Promise<StoreDetailDto> {
    const store = await this.prisma.store.findFirst({
      where: {
        OR: [{ id: idOrSlug }, { slug: idOrSlug }],
        brand: { moderationStatus: 'APPROVED' },
      },
      include: {
        workingHours: { orderBy: { weekday: 'asc' } },
        shifts: OPEN_SHIFT,
        brand: { select: { id: true, slug: true, name: true, logoUrl: true } },
      },
    });
    if (!store) throw new NotFoundException('Store not found');
    const online = await this.onlinePaymentOf([store]);
    if (!this.sells(online, store.id)) throw new NotFoundException('Store not found');

    const view = (await this.availability.evaluate([store])).get(store.id);
    const currentEtaSeconds = view?.currentEtaSeconds ?? store.baseEtaSeconds;

    return {
      id: store.id,
      brandId: store.brandId,
      brandName: store.brand.name,
      logoUrl: store.brand.logoUrl,
      slug: store.slug,
      name: store.name,
      addressLine: store.addressLine,
      city: store.city,
      country: store.country,
      latitude: store.latitude,
      longitude: store.longitude,
      status: store.status,
      fulfillmentTypes: this.filterFulfillment(store.fulfillmentTypes),
      pickupPointType: store.pickupPointType,
      busyMeter: busyMeterOf(store),
      currentEtaSeconds,
      ...availabilityFields(view),
      taxRateBps: store.taxRateBps,
      taxIncludedInPrice: store.taxIncludedInPrice,
      currency: store.currency,
      heroImageUrl: store.heroImageUrl,
      kinds: storeKinds(store.kinds),
      distanceMeters: null,
      ...(online ? { onlinePayment: online.get(store.id) ?? NO_ONLINE_PAYMENT } : {}),
      timezone: store.timezone,
      phone: store.phone,
      email: store.email,
      minOrderCents: store.minOrderCents,
      galleryUrls: store.galleryUrls,
      workingHours: store.workingHours.map((h) => ({
        weekday: h.weekday,
        opensAt: h.opensAt,
        closesAt: h.closesAt,
        isClosed: h.isClosed,
      })),
      brand: {
        id: store.brand.id,
        slug: store.brand.slug,
        name: store.brand.name,
        logoUrl: store.brand.logoUrl,
        // One takeAway look for every brand (owner decision, 2026-10-11):
        // a brand's colours are no longer handed to the storefronts. The
        // column stays, so this line is the rollback; the field stays on
        // the wire as null for the app builds that read it.
        themeOverrides: null,
      },
    };
  }

  async getMenu(storeIdOrSlug: string): Promise<MenuDto> {
    const store = await this.prisma.store.findFirst({
      where: {
        OR: [{ id: storeIdOrSlug }, { slug: storeIdOrSlug }],
        brand: { moderationStatus: 'APPROVED' },
      },
      select: { id: true, slug: true, brandId: true, currency: true },
    });
    if (!store) throw new NotFoundException('Store not found');
    await this.assertSells(store);

    const stopListEntries = await this.prisma.stopListEntry.findMany({
      where: { storeId: store.id, ...activeStopWhere() },
      select: { productId: true },
    });
    const stopList = new Set(stopListEntries.map((e) => e.productId));

    // Equal positions (everything created before ordering existed sits at 0)
    // fall back to creation order, the same tie-break the admin editor shows.
    // Only the products this store sells (ProductStore); a category left
    // with none of them is not shown in this store at all. Nor is one that
    // holds add-ons, which are not ordered on their own.
    const categories = await this.prisma.category.findMany({
      where: { brandId: store.brandId, ...SOLD_ON_ITS_OWN },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: {
        products: {
          where: { visible: true, brandId: store.brandId, stores: { some: { storeId: store.id } } },
          orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
        },
      },
    });

    // A tile adds in one tap unless the product's catalog groups need a
    // look first (a size to pick). One batch for the whole menu. A product
    // without a variant and an add-on is not shown at all (owner,
    // 2026-11-18), and a category left without products goes with it.
    const optionGroups = await this.optionGroups.forProducts(
      categories.flatMap((c) => c.products.map((p) => p.id)),
      { brandId: store.brandId, storeId: store.id },
    );
    const shown = categories.map((c) => ({
      ...c,
      products: c.products.filter((p) => offersVariantAndAddon(optionGroups.get(p.id) ?? [])),
    }));

    return {
      storeId: store.id,
      storeSlug: store.slug,
      categories: shown
        .filter((c) => c.products.length > 0)
        .map((c) => ({
          id: c.id,
          slug: c.slug,
          name: c.name,
          description: c.description,
          iconUrl: c.iconUrl,
          sortOrder: c.sortOrder,
          availableFrom: c.availableFrom,
          availableTo: c.availableTo,
          kind: c.kind,
          products: c.products.map((p) => ({
            id: p.id,
            categoryId: p.categoryId,
            slug: p.slug,
            name: p.name,
            description: p.description,
            basePriceCents: p.basePriceCents,
            prepTimeSeconds: p.prepTimeSeconds,
            ...nutritionOf(p, c.kind),
            imageUrls: p.imageUrls,
            sortOrder: p.sortOrder,
            onStopList: stopList.has(p.id),
            hasRequiredOptions: needsOptionChoice(optionGroups.get(p.id) ?? []),
            categoryKind: c.kind,
          })),
        })),
    };
  }

  /**
   * A product slug is unique within its brand only, and slugs are now made
   * from names, so two cafés selling «Латте» both have `latte`. The client
   * passes the store the customer is browsing and the lookup stays inside
   * that store's brand; without one, the oldest match wins so an old link
   * at least resolves the same way every time.
   */
  async getProduct(idOrSlug: string, storeIdOrSlug?: string): Promise<ProductDetailDto> {
    let store: { id: string; brandId: string } | undefined;
    if (storeIdOrSlug) {
      const found = await this.prisma.store.findFirst({
        where: { OR: [{ id: storeIdOrSlug }, { slug: storeIdOrSlug }] },
        select: { id: true, brandId: true, currency: true },
      });
      if (!found) throw new NotFoundException('Store not found');
      await this.assertSells(found);
      store = found;
    }
    const now = new Date();
    // With a store: only a product that store sells. Never one the menu
    // leaves out with its category (hidden, or add-ons only).
    const product = await this.prisma.product.findFirst({
      where: {
        OR: [{ id: idOrSlug }, { slug: idOrSlug }],
        visible: true,
        category: SOLD_ON_ITS_OWN,
        brand: { moderationStatus: 'APPROVED' },
        ...(store ? { brandId: store.brandId, stores: { some: { storeId: store.id } } } : {}),
      },
      orderBy: { createdAt: 'asc' },
      include: { category: { select: { kind: true } } },
    });
    if (!product) throw new NotFoundException('Product not found');

    // Its catalog groups are its only options; without a variant and an
    // add-on the product is not shown, and its page answers as one that is
    // not there — like a hidden product (owner, 2026-11-18).
    const optionGroups = await this.optionGroups.forProduct(product.id, {
      brandId: product.brandId,
      storeId: store?.id ?? null,
      now,
    });
    if (!offersVariantAndAddon(optionGroups)) throw new NotFoundException('Product not found');

    return {
      id: product.id,
      categoryId: product.categoryId,
      brandId: product.brandId,
      slug: product.slug,
      name: product.name,
      description: product.description,
      basePriceCents: product.basePriceCents,
      prepTimeSeconds: product.prepTimeSeconds,
      ...nutritionOf(product, product.category.kind),
      imageUrls: product.imageUrls,
      sortOrder: product.sortOrder,
      categoryKind: product.category.kind,
      hasRequiredOptions: needsOptionChoice(optionGroups),
      optionGroups,
      // For app builds from before 2026-11-18 that read them; nothing fills them.
      variations: [],
      modifiers: [],
    };
  }
}

interface Nutrition {
  calories: number | null;
  proteinsGrams: number | null;
  fatsGrams: number | null;
  carbsGrams: number | null;
}

/**
 * Calories and nutrition as the storefronts get them: for a meal (FOOD)
 * only, since 2026-11-06. A drink or a pastry may still have figures
 * stored from before; they stay in the database and are not sent.
 */
function nutritionOf(product: Nutrition, kind: CategoryKind): Nutrition {
  if (!showsNutrition(kind)) return { calories: null, proteinsGrams: null, fatsGrams: null, carbsGrams: null };
  return {
    calories: product.calories,
    proteinsGrams: product.proteinsGrams,
    fatsGrams: product.fatsGrams,
    carbsGrams: product.carbsGrams,
  };
}

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number): number => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * EARTH_RADIUS_METERS * Math.asin(Math.sqrt(a)));
}
