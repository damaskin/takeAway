import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:takeaway_api/takeaway_api.dart';
import 'package:takeaway_mobile/app/router.dart';
import 'package:takeaway_mobile/core/format/time.dart';
import 'package:takeaway_mobile/features/auth/sign_in_sheet.dart';
import 'package:takeaway_mobile/features/checkout/checkout_sections.dart';
import 'package:takeaway_mobile/features/menu/menu_widgets.dart';
import 'package:takeaway_mobile/features/menu/product_card.dart';
import 'package:takeaway_mobile/features/stores/stores_screen.dart';
import 'package:takeaway_mobile/shared/widgets/chips.dart';

import '../helpers/fake_api.dart';
import '../helpers/harness.dart';

/// Opens a folded option group of the product screen by tapping its name.
Future<void> _unfold(WidgetTester tester, String group) async {
  await tester.ensureVisible(find.text(group));
  await settle(tester, const Duration(milliseconds: 300));
  await tester.tap(find.text(group));
  await settle(tester, const Duration(milliseconds: 500));
}

void main() {
  testWidgets('menu shows the store, categories and prices in the store currency', (tester) async {
    final h = await pumpApp(tester);

    expect(find.textContaining('Иван'), findsWidgets, reason: 'greeting uses the first name');
    expect(find.text('NoName Coffee'), findsOneWidget, reason: 'the business plate names the brand');
    expect(find.textContaining('NoName — центр'), findsOneWidget);
    expect(find.text('Кофе'), findsWidgets);
    expect(find.text('Латте'), findsOneWidget);
    expect(find.text('20 MDL'), findsOneWidget);
    expect(find.textContaining(r'$'), findsNothing, reason: 'no dollar prices for an MDL store');

    await h.unmount(tester);
  });

  testWidgets('a milk that ran out is out of stock the next time the latte is opened', (tester) async {
    final h = await pumpApp(tester);

    await tester.tap(find.text('Латте'));
    await settle(tester);
    expect(find.text('· Коровье'), findsOneWidget, reason: 'the milk is folded on its default');
    await _unfold(tester, 'Молоко');
    expect(find.text('Овсяное'), findsOneWidget);
    expect(find.text('Нет в наличии'), findsNothing);
    await tester.tap(find.byIcon(Icons.close_rounded));
    await settle(tester);

    h.api.soldOut.add('o_latte_oat');
    await tester.tap(find.text('Латте'));
    await settle(tester);

    await _unfold(tester, 'Молоко');
    expect(find.text('Нет в наличии'), findsOneWidget, reason: 'fetched again, the oat milk is greyed out');
    expect(find.text('Размер'), findsOneWidget, reason: 'the latte itself stays on the menu');
    await tester.ensureVisible(find.text('Овсяное'));
    await tester.tap(find.text('Овсяное'));
    await settle(tester, const Duration(milliseconds: 300));
    await tester.tap(find.text('В корзину'));
    await settle(tester);
    expect(h.api.added.single.options, toOptionSelections({'o_latte_s': 1, 'o_latte_cow': 1}));
    await h.unmount(tester);
  });

  testWidgets('a milk this store ran out of is not offered here', (tester) async {
    final h = await pumpApp(tester);
    h.api.soldOutAt['st_1'] = {'o_latte_oat'};

    await tester.tap(find.text('Латте'));
    await settle(tester);

    expect(h.api.productStores.last, 'st_1', reason: 'the product is fetched as the browsed store sells it');
    await _unfold(tester, 'Молоко');
    expect(find.text('Нет в наличии'), findsOneWidget);
    expect(find.text('Размер'), findsOneWidget, reason: 'the latte itself stays on the menu');
    await h.unmount(tester);
  });

  testWidgets('customising a latte updates the price and sends the chosen options to the cart', (tester) async {
    final h = await pumpApp(tester);

    await tester.tap(find.text('Латте'));
    await settle(tester);

    expect(find.text('Размер'), findsOneWidget);
    expect(find.text('20 MDL'), findsWidgets);

    await _unfold(tester, 'Размер');
    await _unfold(tester, 'Молоко');
    await tester.ensureVisible(find.text('Овсяное'));
    await settle(tester, const Duration(milliseconds: 300));
    await tester.tap(find.text('M'));
    await tester.tap(find.text('Овсяное'));
    await settle(tester, const Duration(milliseconds: 600));
    // 20 + 5 (M) + 8 (oat milk)
    expect(find.text('33 MDL'), findsOneWidget);

    await tester.tap(find.text('В корзину'));
    await settle(tester);

    final sent = h.api.added.single;
    expect(sent.productId, 'p_latte');
    expect(sent.options, toOptionSelections({'o_latte_m': 1, 'o_latte_oat': 1}));
    expect(sent.quantity, 1);

    // Back on the menu the cart bar acknowledges the add — no snackbar over
    // it — then settles into the summary.
    expect(find.text('Латте в корзине'), findsOneWidget);
    expect(find.byType(SnackBar), findsNothing);
    await settle(tester, const Duration(seconds: 3));
    expect(find.textContaining('1 позиция'), findsOneWidget);
    await h.unmount(tester);
  });

  Finder addButtonOf(String product) => find.descendant(
    of: find.ancestor(
      of: find.text(product),
      matching: find.byWidgetPredicate((w) => w is ProductCard || w is ProductRow),
    ),
    matching: find.byIcon(Icons.add_rounded),
  );

  /// Brings a product card into the middle of the menu, clear of the tab bar.
  Future<void> scrollMenuTo(WidgetTester tester, String product) async {
    await tester.dragUntilVisible(find.text(product), find.byType(CustomScrollView).first, const Offset(0, -150));
    await tester.drag(find.byType(CustomScrollView).first, const Offset(0, -250));
    await settle(tester, const Duration(milliseconds: 500));
  }

  testWidgets('quick add puts an item without options straight into the cart', (tester) async {
    final h = await pumpApp(tester);

    await scrollMenuTo(tester, 'Круассан');
    await tester.tap(addButtonOf('Круассан'));
    await settle(tester);

    expect(h.api.added.single.productId, 'p_croissant');
    expect(find.text('Круассан в корзине'), findsOneWidget);
    expect(find.byType(SnackBar), findsNothing, reason: 'a snackbar would cover the cart bar');
    await h.unmount(tester);
  });

  testWidgets('a guest adding to the cart is asked to sign in first', (tester) async {
    final h = await pumpApp(tester, signedIn: false);

    await scrollMenuTo(tester, 'Круассан');
    await tester.tap(addButtonOf('Круассан'));
    await settle(tester);

    expect(find.byType(SignInSheet), findsOneWidget);
    expect(h.api.added, isEmpty);
    await h.unmount(tester);
  });

  testWidgets('a closed store shows no menu, and neither the cart nor checkout takes the order', (tester) async {
    final api = FakeApi(flags: const FeatureFlags(agroprombankEnabled: true))
      ..boundCards = [FakeApi.card()]
      ..storeOpenNow = false
      ..seedCart(FakeApi.croissant());
    final h = await pumpApp(tester, api: api);

    expect(find.byType(StoreClosedState), findsOneWidget);
    expect(find.text('Точка закрыта'), findsOneWidget);
    expect(find.text('Латте'), findsNothing, reason: 'nothing to browse that cannot be ordered');
    expect(find.byType(ProductCard), findsNothing);
    expect(find.byType(ProductRow), findsNothing);
    expect(find.byType(CartBar), findsNothing);
    expect(find.byType(EtaChip), findsNothing, reason: 'no ETA promised for a closed store');
    expect(find.text('Закрыто'), findsOneWidget);

    // A cart filled before closing time cannot go to checkout…
    unawaited(h.container.read(routerProvider).push(Routes.cart));
    await settle(tester);
    expect(find.textContaining('Точка сейчас закрыта'), findsOneWidget);
    await tester.tap(find.textContaining('К оформлению'));
    await settle(tester);
    expect(find.text('Оформление'), findsNothing);

    // …and checkout reached anyway sends nothing.
    unawaited(h.container.read(routerProvider).push(Routes.checkout));
    await settle(tester);
    expect(find.text('Оформление'), findsOneWidget);
    expect(find.textContaining('Точка сейчас закрыта'), findsOneWidget);
    await tester.tap(find.textContaining('Оплатить'));
    await settle(tester);
    expect(h.api.created, isEmpty, reason: 'a closed store takes no order, ASAP or later');

    await h.unmount(tester);
  });

  testWidgets('the closed store points to another one', (tester) async {
    final api = FakeApi()..storeOpenNow = false;
    final h = await pumpApp(tester, api: api);

    await tester.tap(find.text('Выбрать другую точку'));
    await settle(tester);
    expect(find.byType(StoresScreen), findsOneWidget);
    expect(find.text('Заказать здесь'), findsNothing);

    await h.unmount(tester);
  });

  testWidgets('the menu opens once staff start the shift', (tester) async {
    final api = FakeApi()..storeOpenNow = false;
    final h = await pumpApp(tester, api: api);
    expect(find.byType(StoreClosedState), findsOneWidget);

    api.storeOpenNow = true;
    h.realtime.handleStoreAvailability({'storeId': 'st_1', 'brandId': 'br_1', 'acceptingOrders': true});
    await settle(tester);

    expect(find.byType(StoreClosedState), findsNothing);
    expect(find.text('Латте'), findsOneWidget);
    await h.unmount(tester);
  });

  testWidgets('checkout places an ASAP order and opens the live order screen', (tester) async {
    final api = FakeApi(flags: const FeatureFlags(agroprombankEnabled: true))
      ..boundCards = [FakeApi.card()]
      ..seedCart(FakeApi.croissant(), quantity: 2);
    final h = await pumpApp(tester, api: api);

    await tester.tap(find.textContaining('2 позиции'));
    await settle(tester);
    expect(find.text('Ваш заказ'), findsOneWidget);
    expect(find.text('30 MDL'), findsWidgets);

    await tester.tap(find.textContaining('К оформлению'));
    await settle(tester);
    expect(find.text('Оформление'), findsOneWidget);
    expect(find.textContaining('9104 **** **** 1234'), findsOneWidget);
    expect(find.text('Оплата на месте'), findsNothing, reason: 'orders are paid by card only');

    await tester.tap(find.textContaining('Оплатить'));
    await settle(tester, const Duration(seconds: 2));

    final order = h.api.created.single;
    expect(order.cartId, 'cart_1');
    expect(order.pickupMode, PickupMode.asap);
    expect(order.customerName, 'Иван Дамаскин', reason: 'contact is prefilled from the profile');
    expect(h.api.paid.single, {'orderId': 'ord_1', 'cardId': 'card_1'});

    expect(find.text('Заказ #4821'), findsOneWidget);
    expect(find.text('4821'), findsWidgets);
    expect(find.text('Заказ получен'), findsOneWidget);
    await h.unmount(tester);
  });

  testWidgets('scheduled checkout needs a slot and sends it', (tester) async {
    final api = FakeApi(flags: const FeatureFlags(agroprombankEnabled: true))
      ..boundCards = [FakeApi.card()]
      ..seedCart(FakeApi.croissant());
    final h = await pumpApp(tester, api: api);

    await tester.tap(find.textContaining('1 позиция'));
    await settle(tester);
    await tester.tap(find.textContaining('К оформлению'));
    await settle(tester);

    await tester.tap(find.text('Позже'));
    await settle(tester);

    final slots = await api.pickupSlots('st_1');
    // The first free window is the first chip; tap it by its time label,
    // formatted the way the app formats it ("0:30" in Russian, not "00:30").
    final label = formatClock(tester.element(find.byType(SlotPicker)), slots.first.startsAt);
    await tester.tap(find.textContaining(label).first);
    await settle(tester);

    await tester.tap(find.textContaining('Оплатить'));
    await settle(tester, const Duration(seconds: 2));

    final order = h.api.created.single;
    expect(order.pickupMode, PickupMode.scheduled);
    expect(order.pickupAt, slots.first.startsAt);
    await h.unmount(tester);
  });
}
