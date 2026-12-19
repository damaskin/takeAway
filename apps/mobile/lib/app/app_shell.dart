import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../core/auth/session_manager.dart';
import '../core/providers.dart';
import '../core/push/push_service.dart';
import '../core/realtime/realtime_service.dart';
import '../core/storage/app_prefs.dart';
import '../core/theme/tokens.dart';
import '../features/cart/cart_controller.dart';
import '../features/catalog/catalog_providers.dart';
import '../features/checkout/qr_payment.dart';
import '../features/checkout/web_payment.dart';
import '../features/inbox/inbox_providers.dart';
import '../features/orders/orders_providers.dart';
import '../features/profile/profile_providers.dart';
import '../l10n/app_localizations.dart';
import '../shared/widgets/state_views.dart';
import 'router.dart';

/// What a tapped push opens, bottom to top: the order it is about; the
/// inbox item over «Уведомления», so back leads to the rest of them; the
/// list alone for a campaign push without an item (an admin's test push).
/// Empty for anything else.
@visibleForTesting
List<String> pushRoutes(PushMessage message) {
  final orderId = message.orderId;
  if (orderId != null) return [Routes.order(orderId)];
  if (!message.isInbox) return const [];
  final id = message.notificationId;
  return [Routes.inbox, if (id != null) Routes.inboxItem(id)];
}

/// Bottom-tab frame around the four main sections (stores, menu, orders,
/// profile — in the order of the branches in `router.dart`). Also the one place that
/// reacts to app-wide events: notification taps, foreground pushes, an
/// expired session, and coming back to the foreground.
class AppShell extends ConsumerStatefulWidget {
  const AppShell({required this.shell, super.key});

  final StatefulNavigationShell shell;

  @override
  ConsumerState<AppShell> createState() => _AppShellState();
}

class _AppShellState extends ConsumerState<AppShell> {
  final _subscriptions = <StreamSubscription<Object?>>[];
  late final AppLifecycleListener _lifecycle;

  /// Re-reads the stores while a screen that shows whether they are open is
  /// up: a shift started at the counter shows here within a minute even
  /// without the socket (guests have none).
  Timer? _storesPoll;
  static const storesPollInterval = Duration(seconds: 60);

  static const _storeTabs = {0, 1};

  @override
  void initState() {
    super.initState();
    final push = ref.read(pushServiceProvider);
    _subscriptions
      ..add(push.opened.listen(_openFromPush))
      ..add(push.foreground.listen(_showForegroundPush))
      ..add(ref.read(sessionManagerProvider).ended.listen(_onSessionEnded))
      ..add(ref.read(webPaymentPlatformProvider).links.listen(_onLink, onError: (Object _) {}));
    _lifecycle = AppLifecycleListener(onResume: _onResume);
    _storesPoll = Timer.periodic(storesPollInterval, (_) => _pollStores());
  }

  bool get _showsStores {
    if (!mounted || !_storeTabs.contains(widget.shell.currentIndex)) return false;
    // Only while the tab itself is on top, not the cart or an order over it.
    final location = GoRouter.of(context).routerDelegate.currentConfiguration.uri.path;
    return location == Routes.stores || location == Routes.menu;
  }

  void _pollStores() {
    final state = WidgetsBinding.instance.lifecycleState;
    if (state != null && state != AppLifecycleState.resumed) return;
    if (_showsStores) ref.invalidate(storesProvider);
  }

  /// Staff opened or closed a store: re-read the stores, and the menu and
  /// details of that store if the customer is on it.
  void _onStoreAvailability(StoreAvailabilityEvent event) {
    ref.invalidate(storesProvider);
    if (ref.read(activeStoreIdProvider) == event.storeId) {
      ref
        ..invalidate(menuProvider(event.storeId))
        ..invalidate(storeDetailProvider(event.storeId));
    }
  }

  @override
  void dispose() {
    for (final sub in _subscriptions) {
      unawaited(sub.cancel());
    }
    _lifecycle.dispose();
    _storesPoll?.cancel();
    super.dispose();
  }

  Uri _topUri(GoRouter router) {
    final config = router.routerDelegate.currentConfiguration;
    final last = config.lastOrNull;
    if (last is ImperativeRouteMatch) return last.matches.uri;
    return config.uri;
  }

  /// Opens [orderId] after a push tap or a bank return link without stacking a
  /// duplicate screen: refreshes in place when already on that order, and
  /// replaces or pops that order's QR payment screen when returning from it.
  void _showOrder(String orderId, {bool watchPayment = false, bool celebrate = false}) {
    final router = GoRouter.of(context);
    // The top-most route, pushed ones included (`uri` only has the base).
    final top = router.routerDelegate.currentConfiguration.lastOrNull?.matchedLocation;
    if (top == '/order/$orderId') {
      final notifier = ref.read(orderProvider(orderId).notifier);
      unawaited(watchPayment ? notifier.watchPayment() : notifier.refresh());
      return;
    }
    if (top == '/order/$orderId/qr') {
      final fromCheckout = _topUri(router).queryParameters['placed'] == '1';
      if (fromCheckout) {
        unawaited(router.pushReplacement(Routes.order(orderId, placed: celebrate)));
      } else if (router.canPop()) {
        router.pop(celebrate);
        final notifier = ref.read(orderProvider(orderId).notifier);
        unawaited(watchPayment ? notifier.watchPayment() : notifier.refresh());
      } else {
        router.go(Routes.order(orderId));
      }
      return;
    }
    unawaited(router.push(Routes.order(orderId)));
  }

  void _openFromPush(PushMessage message) {
    if (!ref.read(isSignedInProvider)) return;
    final orderId = message.orderId;
    if (orderId != null) {
      ref.invalidate(ordersProvider);
      final qrPaid = message.kind == 'order_paid';
      if (qrPaid) unawaited(ref.read(qrPaidOrdersProvider).add(orderId));
      _showOrder(orderId, watchPayment: qrPaid, celebrate: qrPaid);
      return;
    }
    final routes = pushRoutes(message);
    if (routes.isEmpty) return;
    final router = GoRouter.of(context);
    // Already on «Уведомления»: the message opens over it.
    final top = router.routerDelegate.currentConfiguration.lastOrNull?.matchedLocation;
    _pushInTurn(router, routes.length > 1 && top == routes.first ? routes.sublist(1) : routes);
  }

  /// Pushes [locations] one frame apart: a push builds on the stack as the
  /// router last settled it.
  void _pushInTurn(GoRouter router, List<String> locations) {
    if (locations.isEmpty || !mounted) return;
    unawaited(router.push(locations.first));
    if (locations.length > 1) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _pushInTurn(router, locations.sublist(1)));
    }
  }

  /// A message came in or was read elsewhere: the badges and, when it is on
  /// screen, the list are read again. So are the bonuses: the welcome push
  /// is such a message, and a bonus runs out while the app sleeps.
  void _refreshInbox() {
    unawaited(ref.read(inboxUnreadProvider.notifier).refresh());
    ref
      ..invalidate(inboxProvider)
      ..invalidate(bonusesProvider);
  }

  /// `takeaway://pay?orderId=…&status=…`: the bank is done with the
  /// customer. Close its page and show the order, re-read — the payment
  /// may have settled while the app was in the background.
  void _onLink(Uri uri) {
    final payment = PaymentReturn.parse(uri);
    if (payment == null || !mounted) return;
    unawaited(ref.read(webPaymentPlatformProvider).close());
    if (!ref.read(isSignedInProvider)) return;
    ref.invalidate(ordersProvider);

    _showOrder(payment.orderId, watchPayment: true, celebrate: payment.status != PaymentReturnStatus.fail);
    if (payment.status == PaymentReturnStatus.fail) {
      Snack.show(context, AppLocalizations.of(context).webPaymentFailed, icon: Icons.error_outline_rounded);
    }
  }

  void _showForegroundPush(PushMessage message) {
    if (message.isInbox) _refreshInbox();
    // A push about an order that is already on screen (or on its QR screen)
    // would be noise.
    final config = GoRouter.of(context).routerDelegate.currentConfiguration;
    final top = config.lastOrNull?.matchedLocation ?? config.uri.path;
    if (message.orderId != null && (top == '/order/${message.orderId}' || top == '/order/${message.orderId}/qr')) {
      return;
    }
    final text = [message.title, message.body].whereType<String>().join(' · ');
    if (text.isEmpty) return;
    final l10n = AppLocalizations.of(context);
    final actionLabel = message.orderId != null
        ? l10n.viewCart
        : message.isInbox
        ? l10n.inboxOpen
        : null;
    Snack.show(
      context,
      text,
      icon: Icons.notifications_active_outlined,
      actionLabel: actionLabel,
      onAction: actionLabel == null ? null : () => _openFromPush(message),
    );
  }

  void _onSessionEnded(SessionEndReason reason) {
    if (reason == SessionEndReason.expired && mounted) {
      Snack.show(context, AppLocalizations.of(context).sessionExpired, icon: Icons.lock_clock_outlined);
    }
  }

  void _onResume() {
    // Orders move while the app sleeps; menus and ETAs drift.
    ref
      ..invalidate(ordersProvider)
      ..invalidate(storesProvider);
    final storeId = ref.read(activeStoreProvider)?.id;
    if (storeId != null) unawaited(ref.read(cartProvider(storeId).notifier).reload());
    // Campaigns that arrived while the app slept.
    _refreshInbox();
    // A token iOS could not hand out at the first try is asked for again;
    // notifications turned on or off in the phone's settings register or
    // detach the device.
    unawaited(ref.read(pushServiceProvider).refresh());
  }

  void _onTab(int index) {
    HapticFeedback.selectionClick();
    // Coming to the stores or the menu, show whether stores are open now,
    // not as they were when the app started.
    if (_storeTabs.contains(index) && index != widget.shell.currentIndex) ref.invalidate(storesProvider);
    widget.shell.goBranch(index, initialLocation: index == widget.shell.currentIndex);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final brand = context.brand;
    final activeOrders = ref.watch(activeOrdersProvider).length;
    ref.listen(storeAvailabilityEventsProvider, (_, next) {
      final event = next.valueOrNull;
      if (event != null) _onStoreAvailability(event);
    });

    return Scaffold(
      body: widget.shell,
      bottomNavigationBar: DecoratedBox(
        decoration: BoxDecoration(
          border: Border(top: BorderSide(color: brand.borderLight)),
        ),
        child: NavigationBar(
          selectedIndex: widget.shell.currentIndex,
          onDestinationSelected: _onTab,
          labelBehavior: NavigationDestinationLabelBehavior.alwaysShow,
          destinations: [
            NavigationDestination(
              icon: const Icon(Icons.storefront_outlined),
              selectedIcon: const Icon(Icons.storefront_rounded),
              label: l10n.navStores,
            ),
            NavigationDestination(
              icon: const Icon(Icons.local_cafe_outlined),
              selectedIcon: const Icon(Icons.local_cafe_rounded),
              label: l10n.navMenu,
            ),
            NavigationDestination(
              icon: Badge.count(
                count: activeOrders,
                isLabelVisible: activeOrders > 0,
                backgroundColor: brand.caramel,
                child: const Icon(Icons.receipt_long_outlined),
              ),
              selectedIcon: Badge.count(
                count: activeOrders,
                isLabelVisible: activeOrders > 0,
                backgroundColor: brand.caramel,
                child: const Icon(Icons.receipt_long_rounded),
              ),
              label: l10n.navOrders,
            ),
            NavigationDestination(
              icon: const Icon(Icons.person_outline_rounded),
              selectedIcon: const Icon(Icons.person_rounded),
              label: l10n.navProfile,
            ),
          ],
        ),
      ),
    );
  }
}
