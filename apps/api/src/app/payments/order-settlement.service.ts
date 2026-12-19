import { Injectable, Logger, Optional } from '@nestjs/common';
import type { Order, OrderEventType, Prisma } from '@prisma/client';

import { BOARD_INCLUDE, toBoardRow } from '../kds/kds-row';
import { QueuePolicyService } from '../kitchen/queue-policy.service';
import { NotificationsService } from '../notifications/notifications.service';
import { OrdersService } from '../orders/orders.service';
import { QueueRecomputeService } from '../orders/queue-recompute.service';
import { PosService } from '../pos/pos.service';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';

export interface SettlePaidOrderOptions {
  /** Order event recorded in the same transaction as the status flip. */
  event: { type: OrderEventType; payload: Prisma.InputJsonValue };
  /**
   * Payment-row update to apply atomically with the order status flip, so a
   * crash can never leave a SUCCEEDED payment against an unpaid order.
   */
  paymentUpdate?: Prisma.PaymentUpdateManyArgs;
  /**
   * The order already reached the board and staff when its hold (or its
   * deferred charge) was placed — see {@link OrderSettlementService.announceHeld}
   * — so the capture on accept must not page them about a "new" order again.
   */
  announced?: boolean;
}

/**
 * Everything that must happen once money has actually moved for an order.
 *
 * Provider-agnostic on purpose: Stripe webhooks and the Agroprombank
 * card-charge path both land here, so the KDS board, customer/staff push,
 * loyalty credit, POS push and receipt mail behave identically no matter who
 * took the payment.
 */
@Injectable()
export class OrderSettlementService {
  private readonly logger = new Logger(OrderSettlementService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
    private readonly orders: OrdersService,
    private readonly notifications: NotificationsService,
    private readonly pos: PosService,
    // Always provided by KitchenModule and OrdersModule; unit tests written
    // before the queue policy leave them out, which reads as the flag off.
    @Optional() private readonly queue?: QueuePolicyService,
    @Optional() private readonly recompute?: QueueRecomputeService,
  ) {}

  /**
   * Flips a CREATED order to PAID and fans out the side effects. Orders in any
   * other status keep it (a late webhook must not resurrect a cancelled
   * order), but the event is still recorded.
   *
   * Returns the updated order, or `null` when the order no longer exists.
   */
  async settlePaidOrder(orderId: string, options: SettlePaidOrderOptions): Promise<Order | null> {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) return null;

    const becomesPaid = order.status === 'CREATED';
    const orderUpdate = this.prisma.order.update({
      where: { id: order.id },
      data: {
        status: becomesPaid ? 'PAID' : order.status,
        // A paid order is on the board: the acceptance clock starts here
        // unless its hold already started it.
        ...(becomesPaid && !order.kitchenVisibleAt ? { kitchenVisibleAt: new Date() } : {}),
        events: { create: { type: options.event.type, payload: options.event.payload } },
      },
    });

    let updatedOrder: Order;
    if (options.paymentUpdate) {
      const [, result] = await this.prisma.$transaction([
        this.prisma.payment.updateMany(options.paymentUpdate),
        orderUpdate,
      ]);
      updatedOrder = result;
    } else {
      updatedOrder = await orderUpdate;
    }

    this.broadcastStatus(updatedOrder);
    if (updatedOrder.status === 'PAID') {
      await this.pushToKds(updatedOrder);
      this.notifyAndFulfil(updatedOrder, { notifyStaff: !options.announced });
      await this.creditLoyalty(updatedOrder);
      // MailService swallows transport errors, so fire-and-forget is safe.
      void this.orders.sendPaymentMail(updatedOrder.id);
    }
    return updatedOrder;
  }

  /**
   * Counts down to the handover time we already promised this customer,
   * rather than re-reading a store-wide figure. They were told 08:42; the
   * live timer has to agree with that, not with the queue's average.
   */
  private broadcastStatus(order: Order): void {
    const etaSeconds = Math.max(0, Math.round((order.pickupAt.getTime() - Date.now()) / 1000));
    this.realtime.emitOrderStatusChanged(
      {
        orderId: order.id,
        status: order.status,
        etaSeconds,
        occurredAt: new Date().toISOString(),
      },
      order.userId,
    );
  }

  /**
   * A card hold — or a charge put off until the accept — is in place: the
   * order is now the kitchen's to accept.
   *
   * Such an order never passes through PAID before the kitchen takes it, and
   * it is not announced when it is created either, because nobody has paid
   * for it at that point. This is the moment the board and the staff alerts
   * should hear about it; the capture on accept then stays quiet.
   */
  async announceHeld(orderId: string, options: { notifyCustomerPaid?: boolean } = {}): Promise<void> {
    // The acceptance clock starts with the hold; a second hold on the same
    // order (a retried payment) does not restart it.
    await this.prisma.order.updateMany({
      where: { id: orderId, status: 'CREATED', kitchenVisibleAt: null },
      data: { kitchenVisibleAt: new Date() },
    });
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order || order.status !== 'CREATED') return;
    await this.pushToKds(order);
    void this.notifications.notifyBrandStaffNewOrder(orderLike(order), { paid: false });
    if (options.notifyCustomerPaid) {
      void this.notifications.notifyOrderPaid(orderLike(order));
    }
  }

  /**
   * A new PAID order should appear on the KDS board without waiting for the
   * 5s polling tick, so we load the fresh row (with items) and broadcast it.
   */
  private async pushToKds(order: Order): Promise<void> {
    const kdsRow = await this.prisma.order.findUnique({ where: { id: order.id }, include: BOARD_INCLUDE });
    if (!kdsRow) return;
    // Under the queue policy the order joins the queue now (T is when it
    // reached the kitchen): the estimates behind it move, and its row
    // carries its place.
    const queue = this.queue?.enabled ? this.queue : null;
    if (queue) await this.recompute?.run(order.storeId);
    const plans = queue ? await queue.plans([order.storeId]) : null;
    this.realtime.emitKdsOrderChanged({
      storeId: order.storeId,
      kind: 'created',
      orderId: order.id,
      order: toBoardRow(kdsRow, plans?.get(order.id)),
    });
  }

  private notifyAndFulfil(order: Order, options: { notifyStaff: boolean }): void {
    // Brand-staff push — BRAND_ADMIN + STORE_MANAGER/STAFF assigned to the
    // store, so they aren't waiting on the polling dashboard.
    if (options.notifyStaff) void this.notifications.notifyBrandStaffNewOrder(orderLike(order), { paid: true });
    // Push the order downstream to the connected POS (iiko / Poster).
    // Best-effort: the queue handles retries internally and the brand admin
    // gets a Telegram alert if the push exhausts its retry budget. Never
    // blocks the payment path.
    void this.pos.enqueueOrderPushIfApplicable(order.id).catch((err: unknown) => {
      this.logger.error(`[pos] failed to enqueue order push for order=${order.id}: ${messageOf(err)}`);
    });
  }

  /** A ledger hiccup must not roll back a successful payment. */
  private async creditLoyalty(order: Order): Promise<void> {
    try {
      await this.orders.creditLoyaltyForPayment(order.id);
    } catch (err) {
      this.logger.error(`[loyalty] failed to credit points for order=${order.id}: ${messageOf(err)}`);
    }
  }
}

function orderLike(order: Order) {
  return {
    id: order.id,
    userId: order.userId,
    orderCode: order.orderCode,
    storeId: order.storeId,
    fulfillmentType: order.fulfillmentType,
  };
}

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
