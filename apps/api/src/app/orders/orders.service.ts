import { randomBytes, randomInt } from 'node:crypto';

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ORDER_REVIEWABLE_STATUSES,
  type AsapBlockedReason,
  type KitchenOrderRemovedReason,
  type OrderItemSnapshot,
  type OrderNotCancellableBody,
} from '@takeaway/shared-types';
import { type QueueItem, computeTax, describeOrderItemOptions, readOrderItemSnapshot } from '@takeaway/utils';
import type {
  Order,
  OrderCancelMoney,
  OrderCancelReason,
  OrderCanceller,
  Payment,
  PaymentProvider,
  PaymentStatus,
  Prisma,
} from '@prisma/client';

import { checkoutError } from '../common/http/checkout-error';
import { codedConflict } from '../common/http/coded-conflict';
import { FeatureFlagsService } from '../config/feature-flags.service';
import { DeliveryFeeService } from '../delivery/delivery-fee.service';
import { CartService, storeProductInclude, type CheckoutLine } from '../cart/cart.service';
import { closingBoundary } from '../catalog/store-availability';
import { GiftCardsService } from '../gift-cards/gift-cards.service';
import { BOARD_INCLUDE, toBoardRow } from '../kds/kds-row';
import { KitchenLoadService } from '../kitchen/kitchen-load.service';
import { QueuePolicyService, asapVerdict, basketOf } from '../kitchen/queue-policy.service';
import type { StoreAvailabilityView } from '../kitchen/store-availability.service';
import { LoyaltyService, ledgerPoints } from '../loyalty/loyalty.service';
import { MailService } from '../mail/mail.service';
import { ReceiptPdfService } from '../mail/receipt-pdf.service';
import { ReferralsService } from '../referrals/referrals.service';
import { NotificationsService } from '../notifications/notifications.service';
import { customerCancelledMessage } from '../notifications/store-team-messages';
import { PaymentHoldsService } from '../payments/agroprombank/payment-holds.service';
import { isCardProvider, releaseOutcome } from '../payments/card-providers';
import { PrismaService } from '../prisma/prisma.service';
import { PromoService } from '../promo/promo.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { TakeawayPromoService } from '../takeaway-promos/takeaway-promo.service';
import {
  TAKEAWAY_LINE_SELECT,
  type TakeawayLineSource,
  toTakeawayPromoLine,
} from '../takeaway-promos/takeaway-promo-view';
import type { CreateOrderDto } from './dto/create-order.dto';
import type { CustomerLocationDto, CustomerLocationResultDto } from './dto/customer-location.dto';
import type { AdminOrderDetailDto } from './dto/admin-order-detail.dto';
import type {
  AdminOrderSummaryDto,
  CustomerOrderSummaryDto,
  OrderDto,
  OrderItemDto,
  OrderPaymentDto,
  OrderPaymentState,
  OrderSummaryDto,
} from './dto/order.dto';
import { withoutCoordinates } from './order-event-payload';
import { QueueRecomputeService } from './queue-recompute.service';

/**
 * 400 `ASAP_UNAVAILABLE`: the store takes no order for now. The times name
 * what the client says: «перерыв до 12:30», «закрывается в 21:00».
 */
function asapUnavailable(availability: StoreAvailabilityView, reason: AsapBlockedReason | null) {
  const boundary = closingBoundary(availability);
  return checkoutError(
    'ASAP_UNAVAILABLE',
    'The store takes no orders for right now; a pre-order for later still works',
    {
      reason,
      opensAt: availability.opensAt?.toISOString() ?? null,
      pausedUntil: reason === 'PAUSED' ? (availability.pausedUntil?.toISOString() ?? null) : null,
      closesAt: reason === 'CLOSING_SOON' ? (boundary?.toISOString() ?? null) : null,
    },
  );
}

/** B and «Готовится параллельно» of a line under the queue policy, for the order line. */
function queueSnapshot(item: QueueItem | undefined): { prepSeconds: number; prepParallel: boolean } {
  return { prepSeconds: item?.prepSeconds ?? 0, prepParallel: item?.parallel ?? false };
}

const ORDER_CODE_MAX_ATTEMPTS = 8;
/** Orders one customer may have waiting for payment at once (`ORDER_MAX_UNPAID_PER_USER`). */
const DEFAULT_MAX_UNPAID_ORDERS = 2;
/**
 * The customer cancels only before the kitchen accepts the order, and only
 * while no money was charged for it (owner decision 2026-10-20) — see
 * {@link cancelRefusal}.
 */
const CANCELLABLE_STATUSES = new Set<string>(['CREATED', 'PAID']);
/** Statuses the kitchen has taken the order to: a customer's cancel is refused with reason ACCEPTED. */
const ACCEPTED_OR_LATER = new Set<string>([
  'ACCEPTED',
  'IN_PROGRESS',
  'READY',
  'OUT_FOR_DELIVERY',
  'PICKED_UP',
  'DELIVERED',
]);
/** Payment states that mean the money was taken from the card. */
const CAPTURED: PaymentStatus[] = ['SUCCEEDED', 'PARTIALLY_REFUNDED'];
const RECEIPT_RESEND_STATUSES = new Set<string>([
  'PAID',
  'ACCEPTED',
  'IN_PROGRESS',
  'READY',
  'PICKED_UP',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
]);
/** What a cancellation reads back: everything the customer's order view needs. */
const CANCELLED_ORDER_INCLUDE = {
  items: true,
  store: { select: { name: true, latitude: true, longitude: true, addressLine: true, timezone: true } },
  payments: {
    orderBy: { createdAt: 'desc' },
    include: { cardToken: { select: { maskedPan: true } } },
  },
} satisfies Prisma.OrderInclude;

export type CancelledOrder = Prisma.OrderGetPayload<{ include: typeof CANCELLED_ORDER_INCLUDE }>;
/** Distance buckets for the "I'm here" geofence, in meters. */
const NEARBY_RADIUS_M = 300;
const HERE_RADIUS_M = 60;
/** Statuses where a location ping still makes sense — terminal states reject. */
const LOCATION_TRACKABLE_STATUSES = new Set<string>([
  'CREATED',
  'PAID',
  'ACCEPTED',
  'IN_PROGRESS',
  'READY',
  'OUT_FOR_DELIVERY',
]);

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
    private readonly promo: PromoService,
    private readonly loyalty: LoyaltyService,
    private readonly config: ConfigService,
    private readonly notifications: NotificationsService,
    private readonly flags: FeatureFlagsService,
    private readonly deliveryFee: DeliveryFeeService,
    private readonly mail: MailService,
    private readonly receiptPdf: ReceiptPdfService,
    private readonly giftCards: GiftCardsService,
    private readonly referrals: ReferralsService,
    private readonly kitchen: KitchenLoadService,
    private readonly cart: CartService,
    private readonly holds: PaymentHoldsService,
    private readonly takeawayPromos: TakeawayPromoService,
    // Always provided by KitchenModule and this module; unit tests written
    // before the queue policy leave them out, which reads as the flag off.
    @Optional() private readonly queue?: QueuePolicyService,
    @Optional() private readonly recompute?: QueueRecomputeService,
  ) {}

  async create(userId: string, dto: CreateOrderDto): Promise<OrderDto> {
    // The store decides what is on sale (its listing, its own stops), so it
    // is read first and the lines are loaded as that store sells them.
    const head = await this.prisma.cart.findUnique({ where: { id: dto.cartId }, select: { storeId: true } });
    if (!head) throw new NotFoundException('Cart not found');
    const cart = await this.prisma.cart.findUnique({
      where: { id: dto.cartId },
      include: {
        items: { include: { product: { include: storeProductInclude(head.storeId) } } },
        store: true,
      },
    });
    if (!cart) throw new NotFoundException('Cart not found');
    if (cart.userId !== userId) throw new ForbiddenException('Cart does not belong to the current user');
    if (cart.items.length === 0) throw checkoutError('CART_EMPTY', 'Cart is empty');
    await this.assertUnpaidOrdersBelowLimit(userId);
    // Some order has to be possible at all (`acceptingOrders`); whether an
    // ASAP one is, is decided with the pickup time below.
    const { availability } = await this.cart.assertStoreTakesOrders(cart.storeId);

    const fulfillmentType = dto.fulfillmentType ?? 'PICKUP';

    // Validate delivery payload BEFORE pricing so a missing address returns
    // a clean 400 instead of half-creating an order.
    if (fulfillmentType === 'DELIVERY') {
      // Hard gate: even if a store has DELIVERY in its fulfillmentTypes
      // (legacy seed data), refuse new orders while the module is off. The
      // catalog layer already strips DELIVERY from public responses, so a
      // client should never see the UI — this guard catches direct API calls.
      if (!this.flags.deliveryEnabled) {
        throw checkoutError('DELIVERY_UNAVAILABLE', 'Delivery is not available at this time');
      }
      if (!dto.deliveryAddressLine || !dto.deliveryCity) {
        throw checkoutError(
          'DELIVERY_ADDRESS_REQUIRED',
          'deliveryAddressLine and deliveryCity are required for DELIVERY orders',
        );
      }
      // Reject DELIVERY for a store that hasn't opted in.
      if (!cart.store.fulfillmentTypes.includes('DELIVERY')) {
        throw checkoutError('DELIVERY_UNAVAILABLE', 'This store does not support delivery');
      }
    }

    // An item can go on the stop-list between the customer filling their
    // basket and tapping pay. Re-check here, not just on add-to-cart.
    await this.cart.assertNotOnStopList(
      cart.storeId,
      cart.items.map((i) => i.productId),
    );

    // The cart remembers what each line cost when it went in; the charge
    // and the kitchen ticket have to follow the menu as it is now. Throws a
    // 409 (and fixes the cart up) if the two have drifted apart.
    const lines = await this.cart.repriceForCheckout(cart);

    const { prepSeconds, workSeconds } = this.kitchen.timings(lines);
    // Under the queue policy the order's positions are its products' own B
    // and «Готовится параллельно» (docs/queue-policy.md), snapshotted on
    // the lines below.
    const queue = this.queue?.enabled ? this.queue : null;
    const products = new Map(cart.items.map((item) => [item.productId, item.product]));
    const basket = queue ? basketOf(lines, products) : [];
    const pickupAt = queue
      ? await this.resolveQueuedPickupAt(queue, cart.storeId, availability, basket, dto)
      : await this.resolvePickupAt(cart.storeId, availability, { prepSeconds, workSeconds }, dto);

    const subtotalCents = lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
    if (subtotalCents < cart.store.minOrderCents) {
      throw checkoutError('BELOW_MIN_ORDER', 'Cart total below store minimum', {
        minOrderCents: cart.store.minOrderCents,
        currency: cart.store.currency,
      });
    }

    // Delivery fee — distance-based when the client sends customer coords,
    // flat fallback otherwise (see DeliveryFeeService).
    let deliveryFeeCents = 0;
    let deliveryDistanceM: number | null = null;
    if (fulfillmentType === 'DELIVERY') {
      const quote = this.deliveryFee.quote({
        storeLatitude: cart.store.latitude,
        storeLongitude: cart.store.longitude,
        customerLatitude: dto.deliveryLatitude ?? null,
        customerLongitude: dto.deliveryLongitude ?? null,
        storeOverrides: {
          deliveryFeeBaseCents: cart.store.deliveryFeeBaseCents,
          deliveryFeePerKmCents: cart.store.deliveryFeePerKmCents,
          deliveryFreeRadiusM: cart.store.deliveryFreeRadiusM,
          deliveryMaxRadiusM: cart.store.deliveryMaxRadiusM,
        },
      });
      if (!quote.deliverable) {
        throw checkoutError('DELIVERY_OUT_OF_RANGE', 'Delivery address is outside the serviceable radius');
      }
      deliveryFeeCents = quote.feeCents;
      deliveryDistanceM = quote.distanceM;
    }

    // Resolve the code (if any) BEFORE the transaction — validation is cheap
    // and catching a bad code here keeps our transaction tight. A brand's
    // promo is locked in via applyAndRedeem() inside the tx below, a takeAway
    // promo's budget taken via reserveForOrder() there.
    const promoResult = dto.couponCode
      ? await this.promo.validate(userId, dto.couponCode, cart.store.brandId, subtotalCents, new Date(), {
          currency: cart.store.currency,
        })
      : null;
    if (promoResult && !promoResult.valid) {
      await this.exhaustTakeawayIfShort(promoResult.reasonCode, dto.couponCode, subtotalCents);
      throw checkoutError(promoResult.reasonCode ?? 'PROMO_UNKNOWN', promoResult.reason ?? 'Promo code invalid', {
        minOrderCents: promoResult.minOrderCents,
        currency: promoResult.currency,
      });
    }

    // Any promo code — the brand's own, a takeAway promo or the welcome
    // bonus — and loyalty points do not go on the same order (the loyalty
    // spec: one or the other; docs/takeaway-promos.md §2.2). The clients
    // switch points off once a code is applied. A gift card still combines.
    if (promoResult && (dto.pointsToSpend ?? 0) > 0) {
      throw checkoutError('PROMO_WITH_POINTS', 'Loyalty points do not combine with a promo code');
    }

    // A takeAway promo (docs/takeaway-promos.md): D comes off the menu price
    // like any discount, and takeAway owes it to the venue.
    const takeaway = promoResult?.source === 'TAKEAWAY' ? (promoResult.takeawayPromo ?? null) : null;

    const promoDiscountCents = promoResult?.discountCents ?? 0;
    const takeawayDiscountCents = takeaway ? promoDiscountCents : 0;
    const pointsMultiplier = promoResult?.pointsMultiplier ?? 1;

    // Loyalty points, quoted against what is still payable after the promo.
    // Treated as a discount, not a payment: the merchant is reducing the
    // price, so it reduces the taxable base — unlike a gift card, which was
    // bought with money and only settles what is owed.
    const pointsQuote = await this.loyalty.quoteRedemption(
      userId,
      dto.pointsToSpend ?? 0,
      Math.max(0, subtotalCents - promoDiscountCents),
    );
    const discountCents = promoDiscountCents + pointsQuote.discountCents;

    // Gift card — applied AFTER promo discount and BEFORE delivery fee, so a
    // promo never expands the gift card draw. Validation throws on a bad
    // code so the customer sees a clean 400.
    let giftCardCents = 0;
    let giftCardId: string | null = null;
    let normalizedGiftCode: string | null = null;
    if (dto.giftCardCode) {
      const remainingPayable = Math.max(0, subtotalCents - discountCents);
      const validated = await this.giftCards.validateForOrder({
        code: dto.giftCardCode,
        brandId: cart.store.brandId,
        subtotalCents: remainingPayable,
        currency: cart.store.currency,
      });
      giftCardCents = validated.amountCents;
      giftCardId = validated.giftCardId;
      normalizedGiftCode = dto.giftCardCode.toUpperCase().replace(/[^A-Z0-9]/g, '');
    }

    // Tax is settled before the gift card: a gift card is a way of paying,
    // and paying with one does not make the sale tax-free.
    const { taxCents, totalCents } = computeTax({
      subtotalCents,
      discountCents,
      deliveryFeeCents,
      giftCardCents,
      taxRateBps: cart.store.taxRateBps,
      taxIncludedInPrice: cart.store.taxIncludedInPrice,
    });

    // Checkout may send no name — the field is optional and the Mini App
    // never asks for one. The customer is signed in, though, and has a name
    // on the profile; without it the kitchen board says «Клиент» and the
    // admin «Без имени».
    const customerName = dto.customerName?.trim() || (await this.profileName(userId));

    // Paid online before the kitchen sees it — when the brand takes online
    // payment at its own terminal — or paid at the store (§13.3).
    const payOnline = await this.holds.paymentRequired({
      totalCents,
      currency: cart.store.currency,
      brandId: cart.store.brandId,
    });

    const placed = await this.withUniqueOrderCode((orderCode) =>
      this.prisma.$transaction(async (tx) => {
        // The queue policy books under the store's lock: the check above may
        // be stale by now, and two customers must not both take the last
        // free stretch (or the same place in the queue).
        const promisedAt = queue
          ? await this.bookQueued(tx, queue, cart.storeId, availability, basket, dto, pickupAt)
          : pickupAt;
        const created = await tx.order.create({
          data: {
            userId,
            storeId: cart.storeId,
            status: 'CREATED',
            fulfillmentType,
            pickupMode: dto.pickupMode,
            pickupAt: promisedAt,
            prepSeconds,
            workSeconds,
            // L of the queue policy: «Загружены» when the order was placed.
            placedUnderLoad: cart.store.status === 'OVERLOADED',
            // Nothing to pay online: the order is the kitchen's to accept
            // right away (and paid at the store when it costs anything).
            // Otherwise the clock starts when the payment lands.
            kitchenVisibleAt: payOnline ? null : new Date(),
            payAtCounter: !payOnline && totalCents > 0,
            subtotalCents,
            discountCents,
            takeawayDiscountCents,
            taxCents,
            totalCents,
            currency: cart.store.currency,
            orderCode,
            qrToken: randomBytes(16).toString('hex'),
            customerName,
            customerPhone: dto.customerPhone,
            notes: dto.notes,
            couponCode: takeaway ? takeaway.code : dto.couponCode,
            giftCardCode: normalizedGiftCode,
            giftCardCents,
            pointsSpent: pointsQuote.points,
            pointsDiscountCents: pointsQuote.discountCents,
            // Delivery bits — nullable / 0 when the order is PICKUP.
            deliveryAddressLine: dto.deliveryAddressLine ?? null,
            deliveryCity: dto.deliveryCity ?? null,
            deliveryLatitude: dto.deliveryLatitude ?? null,
            deliveryLongitude: dto.deliveryLongitude ?? null,
            deliveryNotes: dto.deliveryNotes ?? null,
            deliveryFeeCents,
            deliveryDistanceM,
            items: {
              create: lines.map((l, i) => ({
                productSnapshot: this.snapshotItem(l),
                quantity: l.quantity,
                unitPriceCents: l.unitPriceCents,
                totalCents: l.unitPriceCents * l.quantity,
                ...(queue ? queueSnapshot(basket[i]) : {}),
              })),
            },
            events: {
              create: {
                type: 'STATUS_CHANGED',
                actorId: userId,
                payload: { to: 'CREATED' } satisfies Prisma.InputJsonValue,
              },
            },
          },
          include: { items: true, store: true },
        });

        // Record promo redemption in the same transaction so cart conversion,
        // promo use and points multiplier are all-or-nothing.
        if (takeaway) {
          await this.takeawayPromos.reserveForOrder(tx, {
            promoId: takeaway.id,
            code: takeaway.code,
            percent: takeaway.percent,
            isWelcome: takeaway.isWelcome,
            userId,
            orderId: created.id,
            brandId: cart.store.brandId,
            storeId: cart.storeId,
            currency: cart.store.currency,
            menuTotalCents: subtotalCents,
            discountCents: takeawayDiscountCents,
          });
        } else if (dto.couponCode && promoResult?.valid) {
          await this.promo.applyAndRedeem(
            {
              code: dto.couponCode,
              brandId: cart.store.brandId,
              subtotalCents,
              userId,
            },
            created.id,
            tx,
          );
        }

        if (pointsQuote.points > 0) {
          // Inside the transaction, so the debit and the order that spends
          // it are all-or-nothing. debit() re-checks the balance, which
          // closes the window between quoting and creating.
          await this.loyalty.debit(
            userId,
            created.id,
            pointsQuote.points,
            `Order ${created.orderCode} · −${ledgerPoints(pointsQuote.points)}`,
            tx,
          );
        }

        if (giftCardId && giftCardCents > 0) {
          await this.giftCards.applyRedemption(tx, {
            giftCardId,
            orderId: created.id,
            amountCents: giftCardCents,
          });
        }

        await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
        await tx.cart.update({
          where: { id: cart.id },
          data: { subtotalCents: 0, etaSeconds: 0 },
        });

        // Stash the effective multiplier in the order payload for later
        // points credit (we do it on PAID transition in PaymentsService).
        await tx.orderEvent.create({
          data: {
            orderId: created.id,
            type: 'NOTE',
            actorId: userId,
            payload: { pointsMultiplier } satisfies Prisma.InputJsonValue,
          },
        });

        return created;
      }),
    ).catch(async (err: unknown) => {
      // The budget could not take this order after all (another checkout got
      // there first): the promo stops for everyone, now that the order's
      // transaction has rolled back (§2.5).
      if (takeaway) await this.exhaustTakeawayIfShort(checkoutErrorCode(err), takeaway.code, subtotalCents);
      throw err;
    });
    const order = {
      ...placed,
      takeawayPromoRedemption: takeaway
        ? {
            code: takeaway.code,
            percent: takeaway.percent,
            menuTotalCents: subtotalCents,
            discountCents: takeawayDiscountCents,
            promo: { name: takeaway.name },
          }
        : null,
    };

    // A new pre-order takes station time, a new order joins the queue: the
    // estimates of the orders behind it may move.
    this.recompute?.touch(order.storeId);

    // An order that has to be paid online reaches the kitchen once its hold
    // is in place — the payment service announces it then. Until that moment
    // it is a basket nobody has paid for. An order with nothing to pay, or one
    // paid at the store (its brand takes no online payment), is announced
    // straight away.
    if (payOnline) return this.toOrderDto(order);

    const row = await this.prisma.order.findUnique({ where: { id: order.id }, include: BOARD_INCLUDE });
    if (row) {
      const plans = queue ? await queue.plans([order.storeId]) : null;
      this.realtime.emitKdsOrderChanged({
        storeId: order.storeId,
        kind: 'created',
        orderId: order.id,
        order: toBoardRow(row, plans?.get(order.id)),
      });
    }

    return this.toOrderDto(order);
  }

  /**
   * A checkout refused with PROMO_LIMIT_REACHED for a takeAway promo: when
   * this order's discount did not fit what is left, the promo is exhausted
   * for everyone (docs/takeaway-promos.md §2.5). Best-effort — the customer
   * gets the refusal either way.
   */
  private async exhaustTakeawayIfShort(
    reasonCode: string | null | undefined,
    code: string | undefined,
    menuTotalCents: number,
  ): Promise<void> {
    if (reasonCode !== 'PROMO_LIMIT_REACHED' || !code) return;
    await this.takeawayPromos.exhaustIfShort(code, menuTotalCents).catch(() => false);
  }

  /**
   * An order nobody has paid for still books a pickup slot — kitchen
   * capacity — until it expires ({@link OrderExpiryService}), so a script
   * placing orders and never paying could keep a store "full" for real
   * customers. A customer may have only a few such orders open at once; the
   * next one is refused with 409 `TOO_MANY_UNPAID_ORDERS` until they pay for
   * or cancel one.
   *
   * "Unpaid" means: still CREATED, costs something, and no card payment has
   * gone through or is held for it. A held or deferred charge sits in
   * REQUIRES_ACTION and does not count; neither does an order that points or
   * a gift card covered in full.
   */
  private async assertUnpaidOrdersBelowLimit(userId: string): Promise<void> {
    const raw = Number(this.config.get<string>('ORDER_MAX_UNPAID_PER_USER'));
    const limit = Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : DEFAULT_MAX_UNPAID_ORDERS;
    const unpaid = await this.prisma.order.count({
      where: {
        userId,
        status: 'CREATED',
        totalCents: { gt: 0 },
        payments: { none: { status: { in: ['REQUIRES_ACTION', 'SUCCEEDED'] } } },
      },
    });
    if (unpaid >= limit) {
      throw codedConflict(
        'TOO_MANY_UNPAID_ORDERS',
        `You already have ${unpaid} unpaid orders. Pay for or cancel one of them before placing a new one.`,
      );
    }
  }

  async getForUser(userId: string, orderId: string): Promise<OrderDto> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        store: { select: { name: true, latitude: true, longitude: true, addressLine: true, timezone: true } },
        payments: {
          orderBy: { createdAt: 'desc' },
          include: { cardToken: { select: { maskedPan: true } } },
        },
        review: { select: { rating: true, comment: true, createdAt: true } },
        takeawayPromoRedemption: { select: TAKEAWAY_LINE_SELECT },
      },
    });
    if (!order || order.userId !== userId) throw new NotFoundException('Order not found');
    return this.toOrderDto(order);
  }

  async listForUser(
    userId: string,
    take = 20,
    statusGroup: 'ACTIVE' | 'HISTORY' | 'ALL' = 'ALL',
  ): Promise<CustomerOrderSummaryDto[]> {
    const activeStatuses = ['CREATED', 'PAID', 'ACCEPTED', 'IN_PROGRESS', 'READY'] as const;
    const historyStatuses = ['PICKED_UP', 'CANCELLED', 'EXPIRED'] as const;
    const where: Prisma.OrderWhereInput = { userId };
    if (statusGroup === 'ACTIVE') where.status = { in: [...activeStatuses] };
    if (statusGroup === 'HISTORY') where.status = { in: [...historyStatuses] };

    const orders = await this.prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: Math.min(100, Math.max(1, take)),
      include: {
        items: { select: { quantity: true } },
        store: { select: { name: true, timezone: true } },
        review: { select: { rating: true } },
      },
    });
    return orders.map((o) => ({
      ...this.toSummary(o),
      canReview: canCustomerReview(o),
      reviewRating: o.review?.rating ?? null,
    }));
  }

  /**
   * Admin feed — brand-wide list with optional status / store filters.
   * Roles are enforced in the controller via @Roles(BRAND_ADMIN|SUPER_ADMIN).
   */
  async listForAdmin(params: {
    brandId?: string;
    /** Brand-level scope for BRAND_ADMIN — intersection with explicit brandId if provided. */
    brandIds?: string[];
    storeId?: string;
    status?: string;
    take?: number;
    /**
     * Store-level access filter. When provided (STORE_MANAGER etc.), the
     * query is narrowed to this allow-list. If the caller also passed an
     * explicit `storeId` that isn't in the scope, the final filter picks
     * the intersection (empty → no results), so a manager fiddling with
     * ?storeId= in a URL can't see stores they shouldn't.
     */
    scopeStoreIds?: string[];
  }): Promise<AdminOrderSummaryDto[]> {
    const where: Prisma.OrderWhereInput = {};
    if (params.scopeStoreIds) {
      if (params.scopeStoreIds.length === 0) return [];
      if (params.storeId) {
        // Intersect the single requested store with the user's scope.
        if (!params.scopeStoreIds.includes(params.storeId)) return [];
        where.storeId = params.storeId;
      } else {
        where.storeId = { in: params.scopeStoreIds };
      }
    } else if (params.storeId) {
      where.storeId = params.storeId;
    }
    // Brand-level scope: BRAND_ADMIN is restricted to their owned brands.
    // If the caller also passed an explicit ?brandId= we intersect the two sets.
    if (params.brandIds) {
      if (params.brandIds.length === 0) return [];
      if (params.brandId) {
        if (!params.brandIds.includes(params.brandId)) return [];
        where.store = { brandId: params.brandId };
      } else {
        where.store = { brandId: { in: params.brandIds } };
      }
    } else if (params.brandId) {
      where.store = { brandId: params.brandId };
    }
    if (params.status) where.status = params.status as Prisma.OrderWhereInput['status'];

    const orders = await this.prisma.order.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: Math.min(200, Math.max(1, params.take ?? 50)),
      include: {
        items: { select: { quantity: true } },
        store: { select: { name: true, timezone: true } },
        payments: { select: { refundedCents: true } },
      },
    });
    return orders.map((o) => ({
      ...this.toSummary(o),
      takeawayFundedCents: takeawayFundedCents(o),
      subtotalCents: o.subtotalCents,
      brandDiscountCents: brandDiscountCents(o),
      refundedCents: o.payments.reduce((sum, p) => sum + p.refundedCents, 0),
    }));
  }

  /**
   * One order, in full, for the admin detail panel. Scope is enforced the
   * same way the list is: a manager who edits the id in the URL gets a 404,
   * not somebody else's customer.
   */
  async getForAdmin(orderId: string, scopeStoreIds?: string[]): Promise<AdminOrderDetailDto> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        payments: { orderBy: { createdAt: 'asc' } },
        events: { orderBy: { createdAt: 'asc' } },
        store: { select: { name: true, timezone: true } },
        user: { select: { email: true } },
        takeawayPromoRedemption: { select: TAKEAWAY_LINE_SELECT },
      },
    });
    if (!order) throw new NotFoundException('Order not found');
    if (scopeStoreIds && !scopeStoreIds.includes(order.storeId)) {
      // Deliberately the same error as "no such order" — confirming that an
      // order exists in a store you cannot see is itself a leak.
      throw new NotFoundException('Order not found');
    }

    const paidCents = order.payments
      .filter((p) => p.status === 'SUCCEEDED' || p.status === 'PARTIALLY_REFUNDED')
      .reduce((sum, p) => sum + p.amountCents, 0);
    const refundedCents = order.payments.reduce((sum, p) => sum + p.refundedCents, 0);

    return {
      id: order.id,
      orderCode: order.orderCode,
      status: order.status,
      fulfillmentType: order.fulfillmentType,
      pickupMode: order.pickupMode,
      pickupAt: order.pickupAt.toISOString(),
      createdAt: order.createdAt.toISOString(),
      storeId: order.storeId,
      storeName: order.store?.name ?? '',
      storeTimezone: order.store?.timezone ?? null,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      customerEmail: order.user?.email ?? null,
      notes: order.notes,
      currency: order.currency,
      subtotalCents: order.subtotalCents,
      discountCents: order.discountCents,
      taxCents: order.taxCents,
      deliveryFeeCents: order.deliveryFeeCents,
      giftCardCents: order.giftCardCents,
      pointsDiscountCents: order.pointsDiscountCents,
      totalCents: order.totalCents,
      couponCode: order.couponCode,
      giftCardCode: order.giftCardCode,
      takeawayPromo: toTakeawayPromoLine(order.takeawayPromoRedemption),
      cancelledAt: order.cancelledAt?.toISOString() ?? null,
      expiredAt: order.expiredAt?.toISOString() ?? null,
      cancelledBy: order.cancelledBy,
      cancelReason: order.cancelReason,
      cancelComment: order.cancelComment,
      cancelMoney: order.cancelMoney,
      refundedCents,
      refundableCents: Math.max(0, paidCents - refundedCents),
      items: order.items.map((i) => {
        const snap = readOrderItemSnapshot(i.productSnapshot);
        return {
          id: i.id,
          name: snap.name || 'Item',
          variations: snap.variations,
          modifierLines: snap.modifierLines,
          optionLines: snap.optionLines,
          notes: snap.notes,
          quantity: i.quantity,
          unitPriceCents: i.unitPriceCents,
          totalCents: i.totalCents,
        };
      }),
      payments: order.payments.map((p) => ({
        id: p.id,
        provider: p.provider,
        status: p.status,
        amountCents: p.amountCents,
        refundedCents: p.refundedCents,
        providerRef: p.providerRef,
        createdAt: p.createdAt.toISOString(),
      })),
      events: order.events.map((e) => ({
        id: e.id,
        type: e.type,
        createdAt: e.createdAt.toISOString(),
        actorId: e.actorId,
        // Arrival pings store where the customer was; the timeline only
        // needs how far from the store, so the coordinates never leave.
        payload: withoutCoordinates(e.payload),
      })),
    };
  }

  private toSummary(o: {
    id: string;
    orderCode: string;
    status: string;
    pickupMode: string;
    pickupAt: Date;
    totalCents: number;
    currency: string;
    storeId: string;
    store: { name: string; timezone: string };
    items: Array<{ quantity: number }>;
    createdAt: Date;
    cancelledBy: OrderCanceller | null;
    cancelReason: OrderCancelReason | null;
  }): OrderSummaryDto {
    return {
      id: o.id,
      orderCode: o.orderCode,
      status: o.status as OrderSummaryDto['status'],
      pickupMode: o.pickupMode as OrderSummaryDto['pickupMode'],
      pickupAt: o.pickupAt.toISOString(),
      totalCents: o.totalCents,
      currency: o.currency as OrderSummaryDto['currency'],
      storeId: o.storeId,
      storeName: o.store.name,
      storeTimezone: o.store.timezone,
      itemCount: o.items.reduce((sum, i) => sum + i.quantity, 0),
      createdAt: o.createdAt.toISOString(),
      cancelledBy: o.cancelledBy,
      cancelReason: o.cancelReason,
    };
  }

  /**
   * Called from PaymentsService when Stripe confirms payment. Credits loyalty
   * points inside a dedicated transaction so a points-ledger failure cannot
   * block the order status transition.
   */
  async creditLoyaltyForPayment(orderId: string): Promise<void> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { events: { where: { type: 'NOTE' }, orderBy: { createdAt: 'asc' } } },
    });
    if (!order) return;

    // Use the pointsMultiplier stamped at order creation (from the promo), or 1×.
    const multiplier =
      order.events
        .map((e) => {
          const p = (e.payload as Record<string, unknown> | null) ?? null;
          return p && typeof p['pointsMultiplier'] === 'number' ? (p['pointsMultiplier'] as number) : null;
        })
        .find((x): x is number => typeof x === 'number') ?? 1;

    await this.prisma.$transaction(async (tx) => {
      await this.loyalty.creditForOrder(order.userId, order.id, order.subtotalCents, multiplier, tx);
      // Referral bonus — fires once per (referee, referrer) pair on the
      // referee's first paid order. Service no-ops if the user wasn't
      // referred or the row is already REWARDED.
      await this.referrals.grantBonusOnFirstPaidOrder({
        userId: order.userId,
        orderId: order.id,
        tx,
      });
    });
  }

  /**
   * Mail fan-out on a successful PAID transition. Always sends a receipt,
   * and additionally a welcome message when this is the user's first paid
   * order (counted by `Order.status='PAID'` siblings excluding this one).
   *
   * Best-effort — MailService swallows transport errors. Intentionally
   * keyed off Order.id (not Payment.id) so a manual /admin retry path
   * still exercises the same logic if we ever wire one.
   */
  /**
   * Re-send the receipt for an order the customer already paid for. Only
   * orders past CREATED qualify — re-sending a receipt for an unpaid or
   * cancelled order would mislead the customer.
   */
  async resendReceipt(userId: string, orderId: string): Promise<{ ok: true }> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, userId: true, status: true },
    });
    if (!order || order.userId !== userId) throw new NotFoundException('Order not found');
    if (!RECEIPT_RESEND_STATUSES.has(order.status)) {
      throw new BadRequestException(`Cannot resend receipt for order in status ${order.status}`);
    }
    await this.sendPaymentMail(orderId);
    return { ok: true };
  }

  async sendPaymentMail(orderId: string): Promise<void> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        store: { select: { name: true, taxIncludedInPrice: true } },
        user: { select: { email: true, name: true } },
      },
    });
    if (!order || !order.user.email) return;

    const receipt = {
      orderCode: order.orderCode,
      storeName: order.store?.name ?? '',
      currency: order.currency,
      subtotalCents: order.subtotalCents,
      discountCents: order.discountCents,
      deliveryFeeCents: order.deliveryFeeCents,
      taxCents: order.taxCents,
      taxIncluded: order.store?.taxIncludedInPrice ?? true,
      totalCents: order.totalCents,
      items: order.items.map((i) => {
        const snap = readOrderItemSnapshot(i.productSnapshot);
        return {
          name: snap.name || 'Item',
          options: describeOrderItemOptions(snap),
          quantity: i.quantity,
          totalCents: i.totalCents,
        };
      }),
    };

    // Render PDF asynchronously and attach when available — falls back to
    // HTML-only when the receipt has non-ASCII content (Cyrillic etc.) that
    // pdfkit's bundled Helvetica can't draw. Don't block the email on a
    // PDF failure.
    const pdf = await this.receiptPdf.render({ ...receipt, issuedAt: order.createdAt.toISOString() }).catch(() => null);
    const attachments = pdf
      ? [{ filename: `receipt-${order.orderCode}.pdf`, content: pdf, contentType: 'application/pdf' }]
      : undefined;
    void this.mail.sendOrderReceipt(order.user.email, receipt, attachments);

    // Welcome message — sent once, on the first paid order. We compare to
    // any earlier PAID order for this user (the current one is already
    // PAID at the call site, so we look for siblings).
    const earlier = await this.prisma.order.count({
      where: {
        userId: order.userId,
        status: { in: ['PAID', 'ACCEPTED', 'IN_PROGRESS', 'READY', 'PICKED_UP', 'OUT_FOR_DELIVERY', 'DELIVERED'] },
        id: { not: order.id },
      },
    });
    if (earlier === 0) {
      void this.mail.sendWelcome(order.user.email, order.user.name);
    }
  }

  /**
   * The customer's own cancel: only while the kitchen has not accepted the
   * order and nothing was charged (a card hold or a charge put off until the
   * accept is fine — it is released or called off). Otherwise 409
   * `ORDER_NOT_CANCELLABLE {reason: 'ACCEPTED' | 'CHARGED'}`: the customer
   * calls the store. Before 2026-10-20 an accepted order could be cancelled
   * and the charged money was never given back.
   *
   * The kitchen hears about it when the order was already on its board —
   * the store team and the owner in Telegram, the board with a notice.
   */
  async cancel(userId: string, orderId: string): Promise<OrderDto> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { payments: { select: { status: true } } },
    });
    if (!order || order.userId !== userId) throw new NotFoundException('Order not found');
    const refusal = cancelRefusal(order);
    if (refusal) throw notCancellable(refusal);

    let updated: CancelledOrder;
    try {
      ({ order: updated } = await this.cancelOrder(order, {
        actorId: userId,
        by: 'customer',
        allowedStatuses: CANCELLABLE_STATUSES,
        nothingCaptured: true,
      }));
    } catch (err) {
      // The kitchen accepted it, or the card was charged, a moment ago.
      if (err instanceof ConflictException) {
        const now = await this.prisma.order.findUnique({
          where: { id: orderId },
          include: { payments: { select: { status: true } } },
        });
        const why = now ? cancelRefusal(now) : null;
        if (why) throw notCancellable(why);
      }
      throw err;
    }

    // No push to the customer: they cancelled it themselves, on the screen
    // they are looking at. The kitchen did not, and may be about to start it.
    if (order.kitchenVisibleAt !== null || order.status === 'PAID') {
      void this.notifications.notifyStoreTeam(
        updated.storeId,
        customerCancelledMessage({ orderCode: updated.orderCode, orderId: updated.id, storeName: updated.store.name }),
        { staff: true, owner: true },
      );
    }

    return this.toOrderDto(updated);
  }

  /**
   * Cancels an order and gives back everything it was holding, whoever
   * called it off — the customer, or the store turning it down.
   *
   * The order is claimed with an update that only matches while it is still
   * in an allowed status, so a cancel racing the kitchen's accept (or two
   * cancels) cannot both hand back the promo, the gift-card balance and the
   * points. The card hold is released after the commit: the bank call cannot
   * join the transaction, and it reports rather than throws — see
   * PaymentHoldsService.
   *
   * Who cancelled, the reason and the comment are written on the order with
   * the status; where the money went (`cancelMoney`) once the hold is dealt
   * with — the outcome the push states — and before anyone is told, so the
   * customer's re-read after `order.statusChanged` already says it all. The
   * order returned is read after that, with its payments as they are now.
   */
  async cancelOrder(
    order: Pick<Order, 'id' | 'status'>,
    options: {
      actorId: string;
      by: 'customer' | 'store';
      allowedStatuses: ReadonlySet<string>;
      /** Only while no payment of the order is captured (the customer's own cancel). */
      nothingCaptured?: boolean;
      reason?: OrderCancelReason;
      /** The kitchen's own words, shown to the customer as is. */
      comment?: string;
      /** What the bank said on a declined card: kept on the event, not shown to the customer. */
      bankMessage?: string;
      /**
       * Gives back a card charge already captured (the store turning down an
       * order paid at checkout) and says how it went: `REFUNDED`, or
       * `PENDING` when the bank refused. Without it a captured charge is left
       * as it is.
       */
      refundCaptured?: (payment: Payment) => Promise<'REFUNDED' | 'PENDING'>;
    },
  ): Promise<{ order: CancelledOrder; money: OrderCancelMoney | null }> {
    if (!options.allowedStatuses.has(order.status)) {
      throw new BadRequestException(`Cannot cancel an order in status ${order.status}`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.order.updateMany({
        where: {
          id: order.id,
          status: { in: [...options.allowedStatuses] as Order['status'][] },
          ...(options.nothingCaptured ? { payments: { none: { status: { in: CAPTURED } } } } : {}),
        },
        data: {
          status: 'CANCELLED',
          cancelledAt: new Date(),
          cancelledBy: options.by === 'customer' ? 'CUSTOMER' : 'STORE',
          cancelReason: options.reason ?? null,
          cancelComment: options.comment ?? null,
        },
      });
      if (claimed.count === 0) throw new ConflictException('The order changed while it was being cancelled');

      // Taken at creation; a cancelled order that keeps them costs the customer twice.
      await this.promo.releaseForOrder(tx, order.id);
      await this.takeawayPromos.releaseForOrder(tx, order.id);
      await this.giftCards.releaseForOrder(tx, order.id);
      await this.loyalty.releaseForOrder(tx, order.id);

      return tx.order.update({
        where: { id: order.id },
        data: {
          events: {
            create: {
              type: 'CANCELLED',
              actorId: options.actorId,
              payload: {
                from: order.status,
                by: options.by,
                ...(options.reason ? { reason: options.reason } : {}),
                ...(options.comment ? { comment: options.comment } : {}),
                ...(options.bankMessage ? { bankMessage: options.bankMessage } : {}),
              } satisfies Prisma.InputJsonValue,
            },
          },
        },
        include: CANCELLED_ORDER_INCLUDE,
      });
    });

    // Off the kitchen board at once, whoever cancelled it; the board says so
    // when the customer did. The money below is no business of the board's.
    const removed: KitchenOrderRemovedReason = options.by === 'customer' ? 'CANCELLED_BY_CUSTOMER' : 'REJECTED';
    this.realtime.emitKdsOrderChanged({
      storeId: updated.storeId,
      kind: 'removed',
      orderId: updated.id,
      order: null,
      reason: removed,
      orderCode: updated.orderCode,
    });

    // Money the customer authorized for an order that will never happen.
    const released = await this.holds.releaseForOrder(order.id, `order-cancelled-by-${options.by}`);
    const cards = updated.payments.filter((p) => isCardProvider(p.provider));
    const hadHold = cards.some((p) => p.status === 'REQUIRES_ACTION');
    const captured = cards.find((p) => p.status === 'SUCCEEDED');
    const money: OrderCancelMoney | null =
      releaseOutcome(released, hadHold) ??
      (captured && options.refundCaptured ? await options.refundCaptured(captured) : null) ??
      // A card declined on the accept took nothing.
      (options.reason === 'CARD_DECLINED' ? 'NOT_CHARGED' : null);
    const settled = await this.prisma.order.update({
      where: { id: order.id },
      data: { cancelMoney: money },
      include: CANCELLED_ORDER_INCLUDE,
    });

    // Its station time is free again: the orders behind it move up.
    this.recompute?.touch(settled.storeId);

    this.realtime.emitOrderStatusChanged(
      {
        orderId: settled.id,
        status: settled.status,
        etaSeconds: 0,
        occurredAt: (settled.cancelledAt ?? new Date()).toISOString(),
      },
      settled.userId,
    );
    return { order: settled, money };
  }

  /**
   * Record a customer-proximity ping. Computes haversine distance to the
   * store, classifies into FAR/NEARBY/HERE, and writes a one-shot
   * `CUSTOMER_NEARBY` / `CUSTOMER_HERE` event when the level escalates.
   * Already-fired levels are silently no-op so the client can ping freely.
   *
   * On HERE we also broadcast a KDS update so the kitchen sees the
   * customer arrived, and Telegram-ping store staff once.
   */
  async recordCustomerLocation(
    userId: string,
    orderId: string,
    dto: CustomerLocationDto,
  ): Promise<CustomerLocationResultDto> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        store: { select: { latitude: true, longitude: true } },
        events: {
          where: { type: { in: ['CUSTOMER_NEARBY', 'CUSTOMER_HERE'] } },
          select: { type: true },
        },
      },
    });
    if (!order || order.userId !== userId) throw new NotFoundException('Order not found');
    if (!LOCATION_TRACKABLE_STATUSES.has(order.status)) {
      throw new BadRequestException(`Cannot report location for order in status ${order.status}`);
    }

    const distanceM = haversineMeters(dto.lat, dto.lng, order.store.latitude, order.store.longitude);
    const level: 'FAR' | 'NEARBY' | 'HERE' =
      dto.iAmHere || distanceM <= HERE_RADIUS_M ? 'HERE' : distanceM <= NEARBY_RADIUS_M ? 'NEARBY' : 'FAR';

    const alreadyHere = order.events.some((e) => e.type === 'CUSTOMER_HERE');
    const alreadyNearby = order.events.some((e) => e.type === 'CUSTOMER_NEARBY');

    let recorded = false;
    if (level === 'HERE' && !alreadyHere) {
      await this.prisma.orderEvent.create({
        data: {
          orderId,
          type: 'CUSTOMER_HERE',
          actorId: userId,
          payload: { distanceM, lat: dto.lat, lng: dto.lng } satisfies Prisma.InputJsonValue,
        },
      });
      recorded = true;
      this.realtime.emitKdsOrderChanged({
        storeId: order.storeId,
        kind: 'updated',
        orderId: order.id,
        order: null,
      });
      void this.notifications.notifyStaffCustomerHere({
        id: order.id,
        userId: order.userId,
        orderCode: order.orderCode,
        storeId: order.storeId,
        fulfillmentType: order.fulfillmentType,
      });
    } else if (level === 'NEARBY' && !alreadyNearby && !alreadyHere) {
      await this.prisma.orderEvent.create({
        data: {
          orderId,
          type: 'CUSTOMER_NEARBY',
          actorId: userId,
          payload: { distanceM, lat: dto.lat, lng: dto.lng } satisfies Prisma.InputJsonValue,
        },
      });
      recorded = true;
      this.realtime.emitKdsOrderChanged({
        storeId: order.storeId,
        kind: 'updated',
        orderId: order.id,
        order: null,
      });
    }

    return { level, distanceM: Math.round(distanceM), recorded };
  }

  // ── Internals ─────────────────────────────────────────────────────────────

  /** The name on the customer's profile, trimmed; null when there is none. */
  private async profileName(userId: string): Promise<string | null> {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
    return user?.name?.trim() || null;
  }

  /**
   * When we promise to hand the order over.
   *
   * ASAP needs the store open for ASAP right now — a shift, within the
   * hours or an extension, not paused, a queue that clears within
   * MAX_ASAP_WAIT_SECONDS — and its own handover (its quote, spill
   * included) no later than the closing (`CLOSING_SOON`), else 400
   * `ASAP_UNAVAILABLE` with the reason and the next opening, so
   * the client can offer a pre-order instead. It is quoted against the live
   * queue rather than the value cached on the cart (four orders may have
   * landed since), and spills into the first slot with room for its work;
   * an ASAP order is never refused for a full slot.
   *
   * A pre-order takes the slot the customer picked if the store hands over
   * then (not during a kitchen pause) and the slot has room for this
   * order's work — with the shift closed too.
   */
  private async resolvePickupAt(
    storeId: string,
    availability: StoreAvailabilityView,
    timings: { prepSeconds: number; workSeconds: number },
    dto: CreateOrderDto,
  ): Promise<Date> {
    if (dto.pickupMode === 'ASAP') {
      const boundary = closingBoundary(availability);
      const unavailable = (reason: AsapBlockedReason | null) => asapUnavailable(availability, reason);
      if (!availability.openNow) throw unavailable(availability.asapBlockedReason);
      const now = new Date();
      const quote = await this.kitchen.quote(storeId, timings.prepSeconds, timings.workSeconds, now);
      // Item 6: the last order for now is one the kitchen can make before the
      // closing. A full queue hands over later than the longest wait.
      const handover = quote.queueFull
        ? now.getTime() + this.kitchen.policy.maxAsapWaitSeconds * 1000
        : quote.pickupAt.getTime();
      if (boundary && handover > boundary.getTime()) throw unavailable('CLOSING_SOON');
      if (quote.queueFull) throw unavailable('QUEUE_FULL');
      return quote.pickupAt;
    }
    if (!dto.pickupAt) {
      throw new BadRequestException('pickupAt is required for SCHEDULED pickup mode');
    }
    await this.kitchen.assertScheduledSlot(storeId, dto.pickupAt, timings.workSeconds);
    return dto.pickupAt;
  }

  /**
   * {@link resolvePickupAt} under the queue policy (docs/queue-policy.md
   * 2.4), before the order's transaction: an order for now is ready at G of
   * its basket placed at the end of the queue — refused with the store's
   * reason, `CLOSING_SOON` when G is after the closing, `QUEUE_FULL` past
   * the longest wait; a pre-order needs station time free for its basket
   * ending at the picked time ({@link QueuePolicyService.assertPreorderTime}).
   * {@link bookQueued} asks again under the store's lock.
   */
  private async resolveQueuedPickupAt(
    queue: QueuePolicyService,
    storeId: string,
    availability: StoreAvailabilityView,
    basket: readonly QueueItem[],
    dto: CreateOrderDto,
  ): Promise<Date> {
    if (dto.pickupMode === 'ASAP') {
      if (!availability.openNow) throw asapUnavailable(availability, availability.asapBlockedReason);
      const now = new Date();
      const quote = await queue.quoteBasket(storeId, basket, now);
      const verdict = asapVerdict(availability, quote.readyAt.getTime(), now.getTime(), queue.maxAsapWaitSeconds);
      if (!verdict.available) throw asapUnavailable(availability, verdict.reason);
      return quote.readyAt;
    }
    if (!dto.pickupAt) {
      throw new BadRequestException('pickupAt is required for SCHEDULED pickup mode');
    }
    await queue.assertPreorderTime(storeId, basket, dto.pickupAt);
    return dto.pickupAt;
  }

  /**
   * The queue policy's booking, inside the order's transaction under the
   * store's advisory lock: the pre-order's time is checked again against
   * the queue as it is now, and an order for now is quoted again — an order
   * placed a moment earlier is in the queue by now — so its promised time
   * is G behind it.
   */
  private async bookQueued(
    tx: Prisma.TransactionClient,
    queue: QueuePolicyService,
    storeId: string,
    availability: StoreAvailabilityView,
    basket: readonly QueueItem[],
    dto: CreateOrderDto,
    pickupAt: Date,
  ): Promise<Date> {
    await queue.lockStore(tx, storeId);
    const now = new Date();
    if (dto.pickupMode !== 'ASAP') {
      await queue.assertPreorderTime(storeId, basket, pickupAt, now, tx);
      return pickupAt;
    }
    const quote = await queue.quoteBasket(storeId, basket, now, tx);
    const verdict = asapVerdict(availability, quote.readyAt.getTime(), now.getTime(), queue.maxAsapWaitSeconds);
    if (!verdict.available) throw asapUnavailable(availability, verdict.reason);
    return quote.readyAt;
  }

  /**
   * The line as it was bought. Names and prices are copied, not referenced:
   * the barista has to see «L, Овсяное · Ваниль» even after the catalog
   * renames the milk or the brand switches the syrup off, and the receipt
   * must keep saying what was charged. The older options' fields are written
   * empty (deleted on 2026-11-18; orders placed before keep theirs).
   */
  private snapshotItem(line: CheckoutLine): OrderItemSnapshot {
    return {
      id: line.productId,
      slug: line.productSlug,
      name: line.productName,
      variationIds: [],
      modifiers: {},
      notes: line.notes,
      unitPrepSeconds: line.unitPrepSeconds,
      variations: [],
      modifierLines: [],
      // Catalog picks with names and prices as bought (docs/option-groups.md).
      optionLines: line.optionLines,
    };
  }

  private async withUniqueOrderCode<T extends Order>(
    fn: (code: string) => Promise<T>,
  ): Promise<T & { items: Array<unknown>; store?: { name?: string } }> {
    for (let attempt = 0; attempt < ORDER_CODE_MAX_ATTEMPTS; attempt++) {
      const code = String(randomInt(0, 10_000)).padStart(4, '0');
      try {
        return (await fn(code)) as T & { items: Array<unknown>; store?: { name?: string } };
      } catch (err) {
        const isUnique =
          typeof err === 'object' && err !== null && 'code' in err && (err as { code?: string }).code === 'P2002';
        if (!isUnique) throw err;
      }
    }
    throw new ConflictException('Could not allocate a unique order code; please retry');
  }

  private toOrderDto(
    order: Order & {
      items: Array<{
        id: string;
        productSnapshot: unknown;
        quantity: number;
        unitPriceCents: number;
        totalCents: number;
      }>;
      store?: {
        name?: string | null;
        latitude?: number | null;
        longitude?: number | null;
        addressLine?: string | null;
        timezone?: string | null;
      } | null;
      payments?: Array<{
        status: PaymentStatus;
        provider?: PaymentProvider;
        amountCents: number;
        updatedAt: Date;
        cardToken?: { maskedPan: string | null } | null;
      }>;
      /** Left out where the order cannot have one yet (just created, just cancelled). */
      review?: { rating: number; comment: string | null; createdAt: Date } | null;
      /** Its takeAway promo; null after a cancel or an expiry, which gave it back. */
      takeawayPromoRedemption?: TakeawayLineSource | null;
    },
  ): OrderDto {
    const review = order.review ?? null;
    return {
      id: order.id,
      orderCode: order.orderCode,
      qrToken: order.qrToken,
      status: order.status,
      pickupMode: order.pickupMode,
      fulfillmentType: order.fulfillmentType,
      pickupAt: order.pickupAt.toISOString(),
      subtotalCents: order.subtotalCents,
      discountCents: order.discountCents,
      taxCents: order.taxCents,
      totalCents: order.totalCents,
      currency: order.currency,
      storeId: order.storeId,
      storeName: order.store?.name ?? '',
      storeTimezone: order.store?.timezone ?? null,
      storeLatitude: order.store?.latitude ?? 0,
      storeLongitude: order.store?.longitude ?? 0,
      storeAddress: order.store?.addressLine ?? null,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      notes: order.notes,
      couponCode: order.couponCode,
      takeawayPromo: toTakeawayPromoLine(order.takeawayPromoRedemption),
      giftCardCode: order.giftCardCode,
      giftCardCents: order.giftCardCents,
      items: order.items.map<OrderItemDto>((i) => ({
        id: i.id,
        productSnapshot: readOrderItemSnapshot(i.productSnapshot),
        quantity: i.quantity,
        unitPriceCents: i.unitPriceCents,
        totalCents: i.totalCents,
      })),
      createdAt: order.createdAt.toISOString(),
      acceptedAt: order.acceptedAt?.toISOString() ?? null,
      startedAt: order.startedAt?.toISOString() ?? null,
      readyAt: order.readyAt?.toISOString() ?? null,
      pickedUpAt: order.pickedUpAt?.toISOString() ?? null,
      cancelledAt: order.cancelledAt?.toISOString() ?? null,
      cancelledBy: order.cancelledBy,
      cancelReason: order.cancelReason,
      cancelComment: order.cancelComment,
      cancelMoney: order.cancelMoney,
      expiredAt: order.expiredAt?.toISOString() ?? null,
      readyEstimateAt: order.readyEstimateAt?.toISOString() ?? null,
      ...(this.queue?.enabled ? { readyFromQueue: true as const } : {}),
      canCancel: canCustomerCancel({ status: order.status, payments: order.payments ?? [] }),
      payAtCounter: order.payAtCounter,
      canReview: canCustomerReview({ status: order.status, review }),
      review: review
        ? { rating: review.rating, comment: review.comment, createdAt: review.createdAt.toISOString() }
        : null,
      deliveryAddressLine: order.deliveryAddressLine,
      deliveryCity: order.deliveryCity,
      deliveryLatitude: order.deliveryLatitude,
      deliveryLongitude: order.deliveryLongitude,
      deliveryNotes: order.deliveryNotes,
      deliveryFeeCents: order.deliveryFeeCents,
      deliveryDistanceM: order.deliveryDistanceM,
      riderId: order.riderId,
      outForDeliveryAt: order.outForDeliveryAt?.toISOString() ?? null,
      deliveredAt: order.deliveredAt?.toISOString() ?? null,
      payment: toPaymentView(order.payments ?? []),
    };
  }
}

/**
 * Why the customer may not cancel the order now: `ACCEPTED` once the kitchen
 * took it on (any status from ACCEPTED on), `CHARGED` while it waits for
 * the kitchen but money was already taken (`AGROPROMBANK_CHARGE_AT_CHECKOUT`,
 * a Web-платёж without preauth). Null when a cancel would go through — and
 * for an order already cancelled or expired, which the cancel itself refuses.
 */
export function cancelRefusal(order: {
  status: string;
  payments: ReadonlyArray<{ status: PaymentStatus }>;
}): OrderNotCancellableBody['reason'] | null {
  if (ACCEPTED_OR_LATER.has(order.status)) return 'ACCEPTED';
  if (!CANCELLABLE_STATUSES.has(order.status)) return null;
  return order.payments.some((p) => CAPTURED.includes(p.status)) ? 'CHARGED' : null;
}

/** `Order.canCancel`: waiting for the kitchen and nothing charged. */
export function canCustomerCancel(order: {
  status: string;
  payments: ReadonlyArray<{ status: PaymentStatus }>;
}): boolean {
  return CANCELLABLE_STATUSES.has(order.status) && cancelRefusal(order) === null;
}

/**
 * `Order.canReview`: the customer has the order (PICKED_UP or DELIVERED) and
 * has not reviewed it. Cancelled and expired orders never can.
 */
export function canCustomerReview(order: { status: string; review?: unknown }): boolean {
  return isHandedOver(order.status) && !order.review;
}

/** The order reached the customer: the only statuses a review is taken for. */
export function isHandedOver(status: string): boolean {
  return (ORDER_REVIEWABLE_STATUSES as readonly string[]).includes(status);
}

function notCancellable(reason: OrderNotCancellableBody['reason']): ConflictException {
  return new ConflictException({
    statusCode: 409,
    error: 'Conflict',
    code: 'ORDER_NOT_CANCELLABLE',
    message:
      reason === 'ACCEPTED'
        ? 'The store has already accepted the order; call the store to cancel it'
        : 'The order is already paid for; call the store to cancel it',
    reason,
  } satisfies OrderNotCancellableBody);
}

/**
 * Collapses an order's payment rows into the one line a customer reads.
 *
 * Newest row wins: a retry after a decline leaves a FAILED row behind it, and
 * what the customer cares about is where their money is now. `REQUIRES_ACTION`
 * is how a preauthorized charge is parked, which is `HELD` in customer terms —
 * authorized, not taken. For a QR payment (`provider` AGROPROMBANK_QR) it is
 * money taken and given back if the store turns the order down.
 */
function toPaymentView(
  payments: Array<{
    status: PaymentStatus;
    provider?: PaymentProvider;
    amountCents: number;
    updatedAt: Date;
    rawJson?: Prisma.JsonValue;
    cardToken?: { maskedPan: string | null } | null;
  }>,
): OrderPaymentDto {
  const latest = payments[0];
  const none: OrderPaymentDto = { state: 'NONE', amountCents: 0, cardMask: null, paidAt: null, provider: null };
  if (!latest) return none;
  // A charge called off before the accept, or a QR invoice closed unpaid:
  // nothing was ever taken.
  if (latest.status === 'FAILED' && (isVoided(latest.rawJson) || isClosedQr(latest))) return none;

  const state: OrderPaymentState = (() => {
    switch (latest.status) {
      case 'SUCCEEDED':
        return 'PAID';
      case 'REQUIRES_ACTION':
        return 'HELD';
      case 'FAILED':
        return 'FAILED';
      case 'REFUNDED':
      case 'PARTIALLY_REFUNDED':
        return 'REFUNDED';
      default:
        return 'PENDING';
    }
  })();

  return {
    state,
    amountCents: latest.amountCents,
    cardMask: latest.cardToken?.maskedPan ?? webCardMask(latest.rawJson),
    paidAt: state === 'PAID' ? latest.updatedAt.toISOString() : null,
    provider: latest.provider ?? null,
  };
}

/** A QR invoice the customer closed, or that lapsed, before anyone paid it — see AgroprombankQrService. */
function isClosedQr(payment: { provider?: PaymentProvider; rawJson?: Prisma.JsonValue }): boolean {
  const raw = payment.rawJson;
  return (
    payment.provider === 'AGROPROMBANK_QR' &&
    !!raw &&
    typeof raw === 'object' &&
    !Array.isArray(raw) &&
    (raw as Record<string, unknown>)['closed'] === true
  );
}

/**
 * A card paid on the Web-платёж page is never bound, so its mask comes from
 * the last four digits the bank reported for the payment.
 */
/** A deferred charge called off before the store accepted the order — see PaymentHoldsService. */
function isVoided(raw: Prisma.JsonValue | undefined): boolean {
  return !!raw && typeof raw === 'object' && !Array.isArray(raw) && (raw as Record<string, unknown>)['voided'] === true;
}

function webCardMask(raw: Prisma.JsonValue | undefined): string | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const digits = (raw as Record<string, unknown>)['lastdgt'];
  return typeof digits === 'string' && /^\d{4}$/.test(digits) ? `•••• ${digits}` : null;
}

/** The stable `code` of a checkout refusal, if `err` is one. */
function checkoutErrorCode(err: unknown): string | null {
  if (!(err instanceof HttpException)) return null;
  const body = err.getResponse();
  return typeof body === 'object' && body !== null && typeof (body as { code?: unknown }).code === 'string'
    ? (body as { code: string }).code
    : null;
}

/** Great-circle distance in meters between two WGS-84 coords. */
function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6_371_000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/**
 * The order's discounts takeAway pays the brand for — its own promo (D) and
 * loyalty points — as docs/settlements.md counts them: nothing once the order
 * was cancelled or expired, since the promo and the points went back then.
 */
export function takeawayFundedCents(o: {
  status: string;
  takeawayDiscountCents: number;
  pointsDiscountCents: number;
}): number {
  if (o.status === 'CANCELLED' || o.status === 'EXPIRED') return 0;
  return Math.max(0, o.takeawayDiscountCents) + Math.max(0, o.pointsDiscountCents);
}

/**
 * The discount of the brand's own promo code: what is left of the order's
 * discount once takeAway's promo and the points are taken out. The brand
 * gives it; takeAway does not compensate it (docs/settlements.md §9.1).
 */
export function brandDiscountCents(o: {
  discountCents: number;
  takeawayDiscountCents: number;
  pointsDiscountCents: number;
}): number {
  return Math.max(0, o.discountCents - Math.max(0, o.takeawayDiscountCents) - Math.max(0, o.pointsDiscountCents));
}
