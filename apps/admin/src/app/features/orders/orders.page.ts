import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LocaleFormatService } from '@takeaway/i18n';

import { AdminOrdersApi, type AdminOrderSummary, type OrderStatusString } from '../../core/orders/orders.service';
import { OrderDetailPanelComponent } from './order-detail-panel.component';

type OrderStatus = OrderStatusString;
type StatusFilter = OrderStatus | 'ALL';

/**
 * Admin Orders — pencil C3 (tWSda).
 *
 * Lives on GET /admin/orders (M4). Filter sidebar re-queries the endpoint
 * so counts reflect what the backend actually has for the current filter.
 */
@Component({
  selector: 'app-admin-orders',
  standalone: true,
  imports: [TranslatePipe, OrderDetailPanelComponent],
  template: `
    <div
      class="flex items-center justify-between flex-wrap"
      style="min-height: 64px; padding: 12px clamp(12px, 3vw, 24px); background: var(--color-foam); border-bottom: 1px solid var(--color-border-light); gap: 12px"
    >
      <div class="flex items-center" style="gap: 16px">
        <h1
          style="font-family: var(--font-display); font-size: 22px; font-weight: 700; color: var(--color-espresso); margin: 0"
        >
          {{ 'admin.orders.title' | translate }}
        </h1>
        <span style="font-family: var(--font-sans); font-size: 13px; color: var(--color-text-tertiary)">{{
          'admin.orders.count' | translate: { count: filtered().length }
        }}</span>
      </div>
      <div class="flex items-center" style="gap: 8px">
        <div
          class="flex items-center"
          style="height: 36px; padding: 0 12px; background: var(--color-foam); border: 1px solid var(--color-border-light); border-radius: var(--radius-button); gap: 8px"
        >
          <span style="color: var(--color-text-tertiary); font-size: 14px">🔍</span>
          <input
            type="search"
            [placeholder]="'admin.orders.searchPlaceholder' | translate"
            (input)="onSearch($event)"
            class="outline-none bg-transparent"
            style="width: 100%; max-width: 280px; min-width: 140px; font-family: var(--font-sans); font-size: 13px; color: var(--color-text-primary)"
          />
        </div>
        <button
          type="button"
          (click)="refresh()"
          [disabled]="loading()"
          class="flex items-center"
          style="height: 36px; padding: 0 14px; background: var(--color-foam); border: 1px solid var(--color-border-light); border-radius: var(--radius-button); font-family: var(--font-sans); font-size: 13px; color: var(--color-text-secondary)"
        >
          {{ (loading() ? 'common.refreshing' : 'common.refresh') | translate }}
        </button>
      </div>
    </div>

    <section
      class="orders-shell"
      style="padding: clamp(16px, 3vw, 24px); display: grid; grid-template-columns: minmax(0, 1fr) minmax(200px, 240px); gap: 24px; align-items: start"
    >
      <!-- Orders table -->
      <article
        class="orders-box flex flex-col"
        style="background: var(--color-foam); border: 1px solid var(--color-border-light); border-radius: 20px; overflow: hidden; min-width: 0; overflow-x: auto"
      >
        @if (loading() && orders().length === 0) {
          <p
            class="text-center"
            style="padding: 40px; font-family: var(--font-sans); font-size: 13px; color: var(--color-text-secondary)"
          >
            {{ 'common.loading' | translate }}
          </p>
        } @else if (filtered().length === 0) {
          <p
            class="text-center"
            style="padding: 40px; font-family: var(--font-sans); font-size: 13px; color: var(--color-text-secondary)"
          >
            {{ 'admin.orders.empty' | translate }}
          </p>
        } @else {
          <table class="ot" style="width: 100%; border-collapse: collapse; font-family: var(--font-sans)">
            <thead style="background: var(--color-cream)">
              <tr>
                <th
                  style="text-align: left; font-size: 11px; font-weight: 600; color: var(--color-text-tertiary); letter-spacing: 0.5px; text-transform: uppercase"
                >
                  {{ 'admin.orders.columns.code' | translate }}
                </th>
                <th
                  style="text-align: left; font-size: 11px; font-weight: 600; color: var(--color-text-tertiary); letter-spacing: 0.5px; text-transform: uppercase"
                >
                  {{ 'admin.orders.columns.store' | translate }}
                </th>
                <th
                  style="text-align: left; font-size: 11px; font-weight: 600; color: var(--color-text-tertiary); letter-spacing: 0.5px; text-transform: uppercase"
                >
                  {{ 'admin.orders.columns.items' | translate }}
                </th>
                <th
                  style="text-align: left; font-size: 11px; font-weight: 600; color: var(--color-text-tertiary); letter-spacing: 0.5px; text-transform: uppercase"
                >
                  {{ 'admin.orders.columns.pickup' | translate }}
                </th>
                <th
                  style="text-align: right; font-size: 11px; font-weight: 600; color: var(--color-text-tertiary); letter-spacing: 0.5px; text-transform: uppercase"
                >
                  {{ 'admin.orders.columns.total' | translate }}
                </th>
                <th
                  style="text-align: center; font-size: 11px; font-weight: 600; color: var(--color-text-tertiary); letter-spacing: 0.5px; text-transform: uppercase"
                >
                  {{ 'admin.orders.columns.status' | translate }}
                </th>
                <th
                  style="text-align: right; font-size: 11px; font-weight: 600; color: var(--color-text-tertiary); letter-spacing: 0.5px; text-transform: uppercase"
                >
                  {{ 'admin.orders.columns.placed' | translate }}
                </th>
              </tr>
            </thead>
            <tbody>
              @for (o of filtered(); track o.id) {
                <tr
                  style="border-top: 1px solid var(--color-border-light); cursor: pointer"
                  (click)="openOrder(o.id)"
                  [style.background]="selectedOrderId() === o.id ? 'var(--color-caramel-light)' : 'transparent'"
                >
                  <td
                    style="font-family: var(--font-mono); font-size: 13px; font-weight: 700; color: var(--color-caramel)"
                  >
                    {{ o.orderCode }}
                  </td>
                  <td style="font-size: 13px; color: var(--color-text-primary)">
                    {{ o.storeName }}
                  </td>
                  <td style="font-size: 13px; color: var(--color-text-secondary)">
                    {{ o.itemCount }}
                  </td>
                  <td style="font-size: 12px; color: var(--color-text-secondary)">
                    {{
                      (o.pickupMode === 'ASAP' ? 'admin.orders.pickup.asap' : 'admin.orders.pickup.scheduled')
                        | translate
                    }}
                    · {{ formatTime(o.pickupAt, o.storeTimezone) }}
                  </td>
                  <td
                    data-testid="order-amount"
                    style="font-size: 14px; font-weight: 600; color: var(--color-text-primary); text-align: right"
                  >
                    {{ price(o.totalCents + funded(o), o.currency) }}
                    @if (funded(o) > 0) {
                      <span
                        data-testid="order-funded"
                        style="display: block; margin-top: 2px; font-size: 11px; font-weight: 400; color: var(--color-text-tertiary); white-space: nowrap"
                        >{{
                          'admin.orders.fundedLine'
                            | translate: { paid: price(o.totalCents, o.currency), funded: price(funded(o), o.currency) }
                        }}</span
                      >
                    }
                    @if (brandDiscount(o) > 0) {
                      <span
                        data-testid="order-brand-discount"
                        style="display: block; margin-top: 2px; font-size: 11px; font-weight: 400; color: var(--color-text-tertiary); white-space: nowrap"
                        >{{
                          'admin.orders.brandDiscountLine'
                            | translate
                              : {
                                  menu: price(o.subtotalCents ?? o.totalCents, o.currency),
                                  discount: price(brandDiscount(o), o.currency),
                                }
                        }}</span
                      >
                    }
                    @if (refunded(o) > 0) {
                      <span
                        data-testid="order-refunded"
                        style="display: block; margin-top: 2px; font-size: 11px; font-weight: 600; color: var(--color-berry); white-space: nowrap"
                        >{{
                          'admin.orders.refundedLine' | translate: { refunded: price(refunded(o), o.currency) }
                        }}</span
                      >
                    }
                  </td>
                  <td style="text-align: center">
                    <span
                      [style.background]="statusBg(o.status)"
                      [style.color]="statusColor(o.status)"
                      style="padding: 4px 10px; border-radius: 9999px; font-family: var(--font-sans); font-size: 11px; font-weight: 700; white-space: nowrap"
                      >{{ statusLabel(o.status) | translate }}</span
                    >
                  </td>
                  <td
                    data-testid="order-placed"
                    style="font-size: 12px; color: var(--color-text-secondary); text-align: right; white-space: nowrap"
                  >
                    {{ placedAt(o) }}
                    <span style="display: block; margin-top: 2px; font-size: 11px; color: var(--color-text-tertiary)">{{
                      timeAgo(o.createdAt)
                    }}</span>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        }
      </article>

      <!-- Filter rail -->
      <aside
        class="flex flex-col"
        style="background: var(--color-foam); border: 1px solid var(--color-border-light); border-radius: 20px; padding: 20px; gap: 16px"
      >
        <div class="flex flex-col" style="gap: 8px">
          <h3
            style="font-family: var(--font-sans); font-size: 11px; font-weight: 600; color: var(--color-text-tertiary); letter-spacing: 1px; margin: 0"
          >
            {{ 'admin.orders.columns.status' | translate }}
          </h3>
          <div class="flex flex-col" style="gap: 4px">
            @for (f of visibleFilters(); track f.key) {
              <button
                type="button"
                (click)="setStatus(f.key)"
                class="flex items-center justify-between"
                [style.background]="activeStatus() === f.key ? 'var(--color-caramel-light)' : 'transparent'"
                [style.color]="activeStatus() === f.key ? 'var(--color-caramel)' : 'var(--color-text-primary)'"
                style="height: 38px; padding: 0 12px; border-radius: 10px; font-family: var(--font-sans); font-size: 13px; font-weight: 500"
              >
                <span>{{ f.label | translate }}</span>
                <span style="font-size: 12px; color: var(--color-text-tertiary)">{{ statusCount(f.key) }}</span>
              </button>
            }
          </div>
        </div>
      </aside>
    </section>

    @if (selectedOrderId(); as id) {
      <app-order-detail-panel
        [orderId]="id"
        [takeawayFundedCents]="selectedFunded()"
        (closed)="selectedOrderId.set(null)"
        (refunded)="refresh()"
      />
    }
  `,
  styles: [
    `
      @media (max-width: 900px) {
        .orders-shell {
          grid-template-columns: 1fr !important;
        }
      }
      /* Beside the sidebar and the status rail a 1280px laptop leaves the
         table under 700px: the cells tighten instead of pushing the last
         columns past the edge. */
      .orders-box {
        container-type: inline-size;
      }
      .ot th,
      .ot td {
        padding: 12px;
      }
      .ot th:first-child,
      .ot td:first-child,
      .ot th:last-child,
      .ot td:last-child {
        padding: 12px 16px;
      }
      @container (max-width: 760px) {
        .ot th,
        .ot td {
          padding: 10px 6px;
        }
        .ot th:first-child,
        .ot td:first-child {
          padding-left: 12px;
        }
        .ot th:last-child,
        .ot td:last-child {
          padding-right: 12px;
        }
        .ot th {
          letter-spacing: 0 !important;
        }
      }
    `,
  ],
})
export class AdminOrdersPage implements OnInit {
  private readonly api = inject(AdminOrdersApi);
  private readonly translate = inject(TranslateService);
  private readonly fmt = inject(LocaleFormatService);

  readonly activeStatus = signal<StatusFilter>('ALL');
  readonly search = signal('');
  readonly loading = signal(false);
  readonly orders = signal<AdminOrderSummary[]>([]);
  /** Which order's detail drawer is open, if any. */
  readonly selectedOrderId = signal<string | null>(null);
  /** What takeAway funds on the open order, as the list knows it — the panel splits out the points with it. */
  readonly selectedFunded = computed(() => {
    const id = this.selectedOrderId();
    const order = id ? this.orders().find((o) => o.id === id) : undefined;
    return order?.takeawayFundedCents ?? null;
  });

  /** `rare` ones are listed only while the list has such orders. */
  readonly statusFilters: Array<{ key: StatusFilter; label: string; rare?: boolean }> = [
    { key: 'ALL', label: 'admin.orders.filters.all' },
    { key: 'CREATED', label: 'admin.orders.status.CREATED', rare: true },
    { key: 'PAID', label: 'admin.orders.status.PAID' },
    { key: 'ACCEPTED', label: 'admin.orders.status.ACCEPTED' },
    { key: 'IN_PROGRESS', label: 'admin.orders.status.IN_PROGRESS' },
    { key: 'READY', label: 'admin.orders.status.READY' },
    { key: 'PICKED_UP', label: 'admin.orders.status.PICKED_UP' },
    { key: 'OUT_FOR_DELIVERY', label: 'admin.orders.status.OUT_FOR_DELIVERY', rare: true },
    { key: 'DELIVERED', label: 'admin.orders.status.DELIVERED', rare: true },
    { key: 'CANCELLED', label: 'admin.orders.status.CANCELLED' },
    { key: 'EXPIRED', label: 'admin.orders.status.EXPIRED' },
  ];

  /** Every status the list has is here, so the counts add up to «Все заказы». */
  readonly visibleFilters = computed(() =>
    this.statusFilters.filter((f) => !f.rare || this.activeStatus() === f.key || this.statusCount(f.key) > 0),
  );

  readonly filtered = computed(() => {
    const list = this.orders();
    const status = this.activeStatus();
    const q = this.search().toLowerCase().trim();
    return list.filter((o) => {
      if (status !== 'ALL' && o.status !== status) return false;
      if (q && !this.matches(o, q)) return false;
      return true;
    });
  });

  ngOnInit(): void {
    this.refresh();
  }

  refresh(): void {
    this.loading.set(true);
    this.api.list({ take: 200 }).subscribe({
      next: (list) => {
        this.orders.set(list);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  setStatus(s: StatusFilter): void {
    this.activeStatus.set(s);
  }

  openOrder(id: string): void {
    this.selectedOrderId.set(id);
  }

  statusCount(key: StatusFilter): number {
    if (key === 'ALL') return this.orders().length;
    return this.orders().filter((o) => o.status === key).length;
  }

  onSearch(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  /** Returns a translation key — resolved in the template via | translate. */
  statusLabel(status: OrderStatus): string {
    return `admin.orders.status.${status}`;
  }

  statusBg(status: OrderStatus): string {
    if (status === 'READY') return '#7BC4A433';
    if (status === 'IN_PROGRESS') return 'var(--color-caramel-light)';
    if (status === 'ACCEPTED' || status === 'CREATED' || status === 'PAID') return '#E9A84B33';
    if (status === 'PICKED_UP') return 'var(--color-surface-variant)';
    if (status === 'CANCELLED' || status === 'EXPIRED') return '#D94B5E22';
    return 'var(--color-surface-variant)';
  }

  statusColor(status: OrderStatus): string {
    if (status === 'READY') return '#3E8868';
    if (status === 'IN_PROGRESS') return 'var(--color-caramel)';
    if (status === 'ACCEPTED' || status === 'CREATED' || status === 'PAID') return '#8A6720';
    if (status === 'PICKED_UP') return 'var(--color-text-secondary)';
    if (status === 'CANCELLED' || status === 'EXPIRED') return '#8F2F3C';
    return 'var(--color-text-secondary)';
  }

  price(cents: number, currency: string): string {
    return this.fmt.money(cents, currency);
  }

  /**
   * What takeAway compensates on the order (its promo, points). The business
   * is credited with the guest's payment plus this, and takeAway's
   * commission is on that full amount (Maxim's list, 2026-11-14, item 4).
   */
  funded(order: AdminOrderSummary): number {
    return Math.max(0, order.takeawayFundedCents ?? 0);
  }

  /**
   * The brand's own promo discount: the row shows the full menu price next to
   * it, since takeAway does not compensate that one (Maxim's list 7, item 4).
   */
  brandDiscount(order: AdminOrderSummary): number {
    return Math.max(0, order.brandDiscountCents ?? 0);
  }

  /**
   * What went back to the guest. The amount above stays as charged and a
   * picked-up order keeps its status, so without this line the column does
   * not add up to «Всего оплачено картами» in «Расчёты» (Maxim, 2026-12-22).
   */
  refunded(order: AdminOrderSummary): number {
    return Math.max(0, order.refundedCents ?? 0);
  }

  /** On the store's clock: that is the time the barista and the customer agreed on. */
  formatTime(iso: string, timeZone?: string | null): string {
    return this.fmt.time(iso, timeZone);
  }

  /**
   * «21 дек., 13:35» on the store's clock — the clock the days of «Расчёты»
   * run on. «1 дн назад» alone cannot say whether an order is in a period.
   */
  placedAt(order: AdminOrderSummary): string {
    const tz = order.storeTimezone;
    return `${this.fmt.dayMonth(order.createdAt, tz)}, ${this.fmt.time(order.createdAt, tz)}`;
  }

  timeAgo(iso: string): string {
    const diff = Date.now() - new Date(iso).getTime();
    const min = Math.round(diff / 60_000);
    if (min < 1) return this.translate.instant('common.timeAgo.justNow');
    if (min < 60) return this.translate.instant('common.timeAgo.minutes', { n: min });
    const h = Math.round(min / 60);
    if (h < 24) return this.translate.instant('common.timeAgo.hours', { n: h });
    return this.translate.instant('common.timeAgo.days', { n: Math.round(h / 24) });
  }

  private matches(o: AdminOrderSummary, q: string): boolean {
    return (
      o.orderCode.toLowerCase().includes(q) ||
      o.storeName.toLowerCase().includes(q) ||
      o.status.toLowerCase().includes(q) ||
      this.translate.instant(this.statusLabel(o.status)).toLowerCase().includes(q)
    );
  }
}
