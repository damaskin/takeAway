import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  Currency,
  FulfillmentType,
  OrderCancelMoney,
  OrderCancelReason,
  OrderCanceller,
  OrderStatus,
  PaymentProvider,
  PickupMode,
} from '@prisma/client';
import type {
  OrderItemModifier,
  OrderItemSnapshot,
  OrderItemVariation,
  OptionLine,
  VariationType,
} from '@takeaway/shared-types';

/** The older per-product variations' types, read from the snapshots of orders placed before 2026-11-18. */
const VARIATION_TYPES: VariationType[] = ['SIZE', 'TEMPERATURE', 'MILK', 'CUP'];
const HISTORY_NOTE = 'Older options, deleted on 2026-11-18: only orders placed before carry them; empty otherwise.';

import { OptionLineDto } from '../../option-groups/dto/option-groups.dto';
import { TakeawayPromoLineDto } from '../../takeaway-promos/dto/takeaway-promo.dto';

export class OrderItemVariationDto implements OrderItemVariation {
  @ApiProperty()
  id!: string;

  @ApiProperty({ enum: VARIATION_TYPES })
  type!: VariationType;

  @ApiProperty({ example: 'L' })
  name!: string;

  @ApiProperty({ description: 'What this variation added to the unit price, in cents.' })
  priceDeltaCents!: number;
}

export class OrderItemModifierDto implements OrderItemModifier {
  @ApiProperty()
  id!: string;

  @ApiProperty({ example: 'Vanilla syrup' })
  name!: string;

  @ApiProperty({ minimum: 1 })
  count!: number;

  @ApiProperty({ description: 'Price of one, in cents; the line pays count × priceCents.' })
  priceCents!: number;
}

/**
 * The line exactly as it was bought, frozen at order creation. Every field
 * is always present in responses.
 *
 * `variations` and `modifierLines` are what the kitchen, the receipt and the
 * order screens show. They are empty on orders placed before options were
 * snapshotted, which carry only the ids; `variationIds` and `modifiers` are
 * kept as they always were.
 */
export class OrderItemSnapshotDto implements OrderItemSnapshot {
  @ApiProperty({ description: 'Product id.' })
  id!: string;

  @ApiProperty()
  slug!: string;

  @ApiProperty({ description: 'Product name at order time.' })
  name!: string;

  @ApiProperty({ type: [String], description: HISTORY_NOTE })
  variationIds!: string[];

  @ApiProperty({
    type: 'object',
    additionalProperties: { type: 'number' },
    description: `Map { modifierId: count }. ${HISTORY_NOTE}`,
  })
  modifiers!: Record<string, number>;

  @ApiProperty({ nullable: true, type: String, description: "The customer's note for this line." })
  notes!: string | null;

  @ApiProperty()
  unitPrepSeconds!: number;

  @ApiProperty({
    type: [OrderItemVariationDto],
    description: `Variations, size first, then milk, temperature, cup. ${HISTORY_NOTE}`,
  })
  variations!: OrderItemVariationDto[];

  @ApiProperty({ type: [OrderItemModifierDto], description: `Extras with a positive count. ${HISTORY_NOTE}` })
  modifierLines!: OrderItemModifierDto[];

  @ApiProperty({
    type: () => [OptionLineDto],
    description: 'Picks from the options catalog, variants first, in page order. Empty on orders before 2026-11-09.',
  })
  optionLines!: OptionLine[];
}

export class OrderItemDto {
  @ApiProperty()
  id!: string;

  @ApiProperty({ type: OrderItemSnapshotDto })
  productSnapshot!: OrderItemSnapshotDto;

  @ApiProperty()
  quantity!: number;

  @ApiProperty()
  unitPriceCents!: number;

  @ApiProperty()
  totalCents!: number;
}

/**
 * What the customer needs to know about the money, in their own terms.
 *
 * `HELD` is the state that matters for the hold-until-accepted flow: the card
 * was authorized at checkout but nothing has been taken yet, and it will be
 * taken when the store accepts the order.
 */
export type OrderPaymentState = 'NONE' | 'PENDING' | 'HELD' | 'PAID' | 'FAILED' | 'REFUNDED';

export class OrderPaymentDto {
  @ApiProperty({
    enum: ['NONE', 'PENDING', 'HELD', 'PAID', 'FAILED', 'REFUNDED'],
    description:
      'NONE when the order carries no card payment yet (a new order before its hold), or never needed one ' +
      '(a zero total; orders from before card-only checkout, paid at the counter).',
  })
  state!: OrderPaymentState;

  @ApiProperty({ description: 'Authorized or captured amount, in minor units. 0 when there is no payment.' })
  amountCents!: number;

  @ApiProperty({ nullable: true, type: String, description: 'Card the payment went to, masked.' })
  cardMask!: string | null;

  @ApiProperty({ nullable: true, type: String, description: 'When the money was captured.' })
  paidAt!: string | null;

  @ApiPropertyOptional({
    enum: PaymentProvider,
    nullable: true,
    description:
      'Who took the payment the state describes; null with NONE. AGROPROMBANK_QR (paid by QR in the bank app) ' +
      'reads differently: HELD is money already taken, given back in full if the store turns the order down; ' +
      'REFUNDED is a reversal. A QR invoice closed unpaid reads NONE.',
  })
  provider?: PaymentProvider | null;
}

/** The customer's review of the order, as their order screen shows it back. */
export class OrderReviewDto {
  @ApiProperty({ minimum: 1, maximum: 5 })
  rating!: number;

  @ApiProperty({ nullable: true, type: String, description: 'Null when the customer wrote nothing.' })
  comment!: string | null;

  @ApiProperty()
  createdAt!: string;
}

export class OrderDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  orderCode!: string;

  @ApiProperty()
  qrToken!: string;

  @ApiProperty({ enum: OrderStatus })
  status!: OrderStatus;

  @ApiProperty({ enum: PickupMode })
  pickupMode!: PickupMode;

  @ApiProperty({ enum: FulfillmentType })
  fulfillmentType!: FulfillmentType;

  @ApiProperty()
  pickupAt!: string;

  @ApiProperty()
  subtotalCents!: number;

  @ApiProperty()
  discountCents!: number;

  @ApiProperty()
  taxCents!: number;

  @ApiProperty()
  totalCents!: number;

  @ApiProperty({ enum: Currency })
  currency!: Currency;

  @ApiProperty()
  storeId!: string;

  @ApiProperty()
  storeName!: string;

  @ApiProperty({
    nullable: true,
    type: String,
    description: "IANA zone of the store — pickup times are shown on the store's clock.",
  })
  storeTimezone!: string | null;

  @ApiProperty({ description: 'Store location — used to render the pickup map.' })
  storeLatitude!: number;

  @ApiProperty()
  storeLongitude!: number;

  @ApiProperty({ nullable: true, type: String })
  storeAddress!: string | null;

  @ApiProperty({ nullable: true, type: String })
  customerName!: string | null;

  @ApiProperty({ nullable: true, type: String })
  customerPhone!: string | null;

  @ApiProperty({ nullable: true, type: String })
  notes!: string | null;

  @ApiProperty({ nullable: true, type: String })
  couponCode!: string | null;

  @ApiPropertyOptional({
    type: () => TakeawayPromoLineDto,
    nullable: true,
    description:
      'The takeAway promo on the order (docs/takeaway-promos.md): the guest paid `paidByGuestCents`, takeAway ' +
      'compensates the venue `discountCents` (also inside `discountCents` above). Null without one, and after a ' +
      'cancel or expiry, which gave it back.',
  })
  takeawayPromo?: TakeawayPromoLineDto | null;

  @ApiProperty({ nullable: true, type: String })
  giftCardCode!: string | null;

  @ApiProperty()
  giftCardCents!: number;

  @ApiProperty({ type: [OrderItemDto] })
  items!: OrderItemDto[];

  @ApiProperty()
  createdAt!: string;

  @ApiProperty({ nullable: true, type: String })
  acceptedAt!: string | null;

  @ApiProperty({ nullable: true, type: String })
  startedAt!: string | null;

  @ApiProperty({ nullable: true, type: String })
  readyAt!: string | null;

  @ApiProperty({ nullable: true, type: String })
  pickedUpAt!: string | null;

  @ApiProperty({ nullable: true, type: String })
  cancelledAt!: string | null;

  @ApiProperty({
    enum: OrderCanceller,
    nullable: true,
    description:
      'Who cancelled the order: the customer, or the store (turned it down, or the card was declined on ' +
      'accept). Null unless CANCELLED, and on orders cancelled before 2026-11-05 whose record did not say.',
  })
  cancelledBy!: OrderCanceller | null;

  @ApiProperty({
    enum: OrderCancelReason,
    nullable: true,
    description:
      "Why the store cancelled it: the kitchen's reason, or CARD_DECLINED. Null for the customer's own cancel.",
  })
  cancelReason!: OrderCancelReason | null;

  @ApiProperty({
    nullable: true,
    type: String,
    maxLength: 200,
    description: "The kitchen's comment when it turned the order down, shown to the customer as is.",
  })
  cancelComment!: string | null;

  @ApiProperty({
    enum: OrderCancelMoney,
    nullable: true,
    description:
      'Where the money of a CANCELLED or EXPIRED order went, recorded when the API called it off — the ' +
      'outcome the push states: NOT_CHARGED (a charge waiting for the accept called off, or a declined card), ' +
      'RELEASED (the card hold came off), REFUNDED (a captured charge is on its way back), PENDING (the bank ' +
      'has not released the hold or taken the refund yet; it comes off by itself). Null while the order is ' +
      'live, when there was no card money to speak of, and on older orders the API could not tell — clients ' +
      'then read `payment` as before.',
  })
  cancelMoney!: OrderCancelMoney | null;

  @ApiProperty({ nullable: true, type: String })
  expiredAt!: string | null;

  @ApiProperty({
    nullable: true,
    type: String,
    description:
      'When the kitchen expects the order ready, set when it accepted or started it too late to make pickupAt ' +
      "(now + the order's own cooking). Clients count down to readyEstimateAt ?? pickupAt; pickupAt stays the " +
      'original promise.',
  })
  readyEstimateAt!: string | null;

  @ApiPropertyOptional({
    description:
      'Present (true) only while the order queue policy runs (QUEUE_POLICY_ENABLED): readyEstimateAt is then the ' +
      "queue's ready time, kept in step as the queue moves, and the clients show «Готов в 12:11 · ≈ 11 мин».",
  })
  readyFromQueue?: true;

  @ApiProperty({
    description:
      'The customer may cancel now: CREATED or PAID and nothing captured (a hold or a charge put off until the ' +
      'accept is fine). Otherwise POST /orders/:id/cancel answers 409 ORDER_NOT_CANCELLABLE.',
  })
  canCancel!: boolean;

  @ApiProperty({
    description:
      'Paid at the store: the order costs something, but its brand took no online payment when it was placed (no ' +
      'terminal of its own), so it went to the kitchen at once. False for orders paid online or with nothing to pay.',
  })
  payAtCounter!: boolean;

  @ApiProperty({
    description:
      'The customer may review the order now: handed over (PICKED_UP or DELIVERED) and not reviewed yet. ' +
      'Otherwise POST /orders/:id/review answers 409.',
  })
  canReview!: boolean;

  @ApiProperty({
    type: () => OrderReviewDto,
    nullable: true,
    description: "The customer's review; null before one. Only the platform team reads reviews.",
  })
  review!: OrderReviewDto | null;

  // ── Delivery fields (null for PICKUP / DINE_IN orders) ──────────────────

  @ApiProperty({ nullable: true, type: String })
  deliveryAddressLine!: string | null;

  @ApiProperty({ nullable: true, type: String })
  deliveryCity!: string | null;

  @ApiProperty({ nullable: true, type: Number })
  deliveryLatitude!: number | null;

  @ApiProperty({ nullable: true, type: Number })
  deliveryLongitude!: number | null;

  @ApiProperty({ nullable: true, type: String })
  deliveryNotes!: string | null;

  @ApiProperty({ description: '0 for PICKUP / DINE_IN orders.' })
  deliveryFeeCents!: number;

  @ApiProperty({ nullable: true, type: Number, description: 'Distance store→customer in metres, when geocoded.' })
  deliveryDistanceM!: number | null;

  @ApiProperty({ nullable: true, type: String, description: 'Assigned rider user id.' })
  riderId!: string | null;

  @ApiProperty({ nullable: true, type: String })
  outForDeliveryAt!: string | null;

  @ApiProperty({ nullable: true, type: String })
  deliveredAt!: string | null;

  @ApiProperty({ type: OrderPaymentDto })
  payment!: OrderPaymentDto;
}

export class OrderSummaryDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  orderCode!: string;

  @ApiProperty({ enum: OrderStatus })
  status!: OrderStatus;

  @ApiProperty({ enum: PickupMode })
  pickupMode!: PickupMode;

  @ApiProperty()
  pickupAt!: string;

  @ApiProperty()
  totalCents!: number;

  @ApiProperty({ enum: Currency })
  currency!: Currency;

  @ApiProperty()
  storeId!: string;

  @ApiProperty()
  storeName!: string;

  @ApiProperty({ description: "IANA zone of the store — pickup times are shown on the store's clock." })
  storeTimezone!: string;

  @ApiProperty()
  itemCount!: number;

  @ApiProperty()
  createdAt!: string;

  @ApiProperty({ enum: OrderCanceller, nullable: true, description: 'See OrderDto.cancelledBy.' })
  cancelledBy!: OrderCanceller | null;

  @ApiProperty({ enum: OrderCancelReason, nullable: true, description: 'See OrderDto.cancelReason.' })
  cancelReason!: OrderCancelReason | null;
}

/** A row of the staff order list (`GET /admin/orders`). */
export class AdminOrderSummaryDto extends OrderSummaryDto {
  @ApiProperty({
    description:
      "The order's discounts takeAway funds — its own promo and loyalty points. The brand gets them as compensation " +
      'and pays commission on them, so for the business the order is worth totalCents + takeawayFundedCents. ' +
      '0 without either, and for a cancelled or expired order.',
  })
  takeawayFundedCents!: number;

  @ApiProperty({ description: 'The menu price of the items, before any discount — the full amount of the order.' })
  subtotalCents!: number;

  @ApiProperty({
    description:
      "The discount of the brand's own promo code (discountCents minus takeAway's promo and the points): the brand " +
      'gives it, takeAway does not compensate it. 0 without one.',
  })
  brandDiscountCents!: number;

  @ApiProperty({
    description:
      'What went back to the guest over the payments of the order. totalCents does not change with a refund, and an ' +
      'order refunded after pickup keeps its status, so this is what tells it apart. 0 without a refund.',
  })
  refundedCents!: number;
}

/** A row of the customer's own order history (`GET /me/orders`). */
export class CustomerOrderSummaryDto extends OrderSummaryDto {
  @ApiProperty({ description: 'See OrderDto.canReview.' })
  canReview!: boolean;

  @ApiProperty({
    nullable: true,
    type: Number,
    description: 'The stars the customer gave the order; null before a review.',
  })
  reviewRating!: number | null;
}
