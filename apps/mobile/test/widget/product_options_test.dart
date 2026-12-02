import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:takeaway_api/takeaway_api.dart';
import 'package:takeaway_mobile/app/router.dart';
import 'package:takeaway_mobile/features/cart/cart_line.dart';
import 'package:takeaway_mobile/features/menu/menu_search_screen.dart';
import 'package:takeaway_mobile/features/menu/product_card.dart';
import 'package:takeaway_mobile/features/product/catalog_options.dart';
import 'package:takeaway_mobile/features/product/product_screen.dart';
import 'package:takeaway_mobile/shared/store_kinds.dart';
import 'package:takeaway_mobile/shared/widgets/product_image.dart';
import 'package:takeaway_mobile/shared/widgets/store_map.dart';

import '../helpers/catalog_fixtures.dart';
import '../helpers/fake_api.dart';
import '../helpers/harness.dart';

/// A coffee shop menu with kinds: a cappuccino with a size and syrups,
/// bakery (one item sold out, a muffin with a size to pick) and a sandwich
/// with a sauce. With [photos] the cappuccino and the croissant have one;
/// nothing else does.
FakeApi _api({bool photos = false}) {
  Map<String, dynamic> pictured(Map<String, dynamic> json) => photos
      ? {
          ...json,
          'imageUrls': ['https://cdn.takeaway.md/products/${json['id']}.jpg'],
        }
      : json;
  final api = FakeApi();
  api.menuCategories = [
    {
      ...FakeApi.categoryJson('cat_coffee', 'Кофе', [
        pictured(FakeApi.productJson('p_capp', 'Капучино', 3000)),
        FakeApi.productJson('p_latte', 'Латте', 2000),
      ]),
      'kind': 'HOT_DRINKS',
    },
    {
      ...FakeApi.categoryJson('cat_bakery', 'Выпечка', [
        pictured(FakeApi.productJson('p_croissant', 'Круассан', 1500, category: 'cat_bakery')),
        {...FakeApi.productJson('p_eclair', 'Эклер', 1700, category: 'cat_bakery'), 'onStopList': true},
        FakeApi.productJson('p_muffin', 'Маффин', 1800, category: 'cat_bakery'),
      ], sortOrder: 1),
      'kind': 'BAKERY',
    },
    {
      ...FakeApi.categoryJson('cat_food', 'Еда', [
        FakeApi.productJson('p_sandwich', 'Сэндвич', 4500, category: 'cat_food'),
      ], sortOrder: 2),
      'kind': 'FOOD',
    },
  ];
  api.products['p_capp'] = ProductDetail.fromJson({
    ...pictured(FakeApi.productJson('p_capp', 'Капучино', 3000)),
    'categoryKind': 'HOT_DRINKS',
    'brandId': 'br_1',
    'optionGroups': [
      groupJson(
        'g_capp_size',
        'Размер',
        [optionJson('o_capp_s', 'Малый', isDefault: true), optionJson('o_capp_m', 'Средний', price: 300)],
        kind: 'VARIANT',
        minSelect: 1,
        maxSelect: 1,
      ),
      groupJson(
        'g_syrups',
        'Сиропы',
        [optionJson('o_vanilla', 'Ваниль', price: 500), optionJson('o_caramel', 'Карамель', price: 500)],
        minSelect: 0,
        maxSelect: 2,
      ),
    ],
  });
  api.products['p_sandwich'] = ProductDetail.fromJson({
    ...FakeApi.productJson('p_sandwich', 'Сэндвич', 4500, category: 'cat_food'),
    'categoryKind': 'FOOD',
    'brandId': 'br_1',
    // As an API build from before 2026-11-05 still sends them: the app no
    // longer shows caffeine or allergens.
    'caffeineLevel': 2,
    'allergens': ['GLUTEN', 'EGGS', 'кунжут'],
    'proteinsGrams': 21,
    'fatsGrams': 14.5,
    'carbsGrams': 48,
    'optionGroups': [
      groupJson(
        'g_bread',
        'Хлеб',
        [optionJson('o_white', 'Белый', isDefault: true), optionJson('o_rye', 'Ржаной')],
        kind: 'VARIANT',
        minSelect: 1,
        maxSelect: 1,
      ),
      groupJson(
        'g_sauce',
        'Соус',
        [optionJson('o_ketchup', 'Кетчуп', isDefault: true), optionJson('o_cheese', 'Сырный', price: 700)],
        minSelect: 1,
        maxSelect: 1,
      ),
      groupJson('g_remove', 'Убрать', [optionJson('o_no_onion', 'Без лука')], type: 'B'),
    ],
  });
  api.products['p_muffin'] = ProductDetail.fromJson({
    ...FakeApi.productJson('p_muffin', 'Маффин', 1800, category: 'cat_bakery'),
    'categoryKind': 'BAKERY',
    'brandId': 'br_1',
    'optionGroups': [
      groupJson(
        'g_muffin_size',
        'Размер',
        [optionJson('o_mini', 'Мини'), optionJson('o_big', 'Большой', price: 500)],
        kind: 'VARIANT',
        minSelect: 1,
        maxSelect: 1,
      ),
      groupJson('g_muffin_extras', 'Добавки', [optionJson('o_chocolate', 'Шоколад', price: 200)], type: 'B'),
    ],
  });
  return api;
}

/// The harness sizes the surface to a phone but leaves MediaQuery at the test
/// default; the product screen sizes its photo from MediaQuery.
void _phone(WidgetTester tester) {
  tester.view
    ..physicalSize = const Size(412, 915)
    ..devicePixelRatio = 1;
  addTearDown(tester.view.reset);
}

Future<void> _openProduct(WidgetTester tester, Harness h, String id) async {
  unawaited(h.container.read(routerProvider).push(Routes.product(id)));
  await settle(tester);
}

Future<void> _reveal(WidgetTester tester, Finder finder) async {
  await tester.scrollUntilVisible(finder, 200, scrollable: find.byType(Scrollable).first);
  await tester.ensureVisible(finder);
  await settle(tester, const Duration(milliseconds: 400));
}

/// Opens a folded option group by tapping its name.
Future<void> _unfold(WidgetTester tester, String group) async {
  await _reveal(tester, find.text(group));
  await tester.tap(find.text(group));
  await settle(tester, const Duration(milliseconds: 500));
}

/// Any SVG picture. The app draws none: stand-in art for a product without a
/// photo got it rejected by App Review (Guideline 2.1(a)).
final _anySvg = find.byWidgetPredicate((w) => w.runtimeType.toString().contains('Svg'));

Finder _menuItem(String name) =>
    find.ancestor(of: find.text(name), matching: find.byWidgetPredicate((w) => w is ProductCard || w is ProductRow));

void main() {
  testWidgets('a drink: variants and add-ons with prices, no calories, a barista note, food to go with it', (
    tester,
  ) async {
    _phone(tester);
    final h = await pumpApp(tester, api: _api());
    await _openProduct(tester, h, 'p_capp');

    expect(find.text('Размер'), findsOneWidget);
    // Both groups have several options: folded on what is picked.
    expect(find.text('· Малый'), findsOneWidget, reason: 'the default size');
    expect(find.text('· не выбрано'), findsOneWidget, reason: 'no syrup yet');
    expect(find.text('Средний'), findsNothing);
    await _unfold(tester, 'Размер');
    await _unfold(tester, 'Сиропы');
    expect(find.text('+3\u00a0MDL'), findsOneWidget, reason: 'a variant shows what it adds');
    expect(find.text('+5\u00a0MDL'), findsNWidgets(2), reason: 'an add-on shows its price');
    expect(find.text('180 ккал'), findsNothing, reason: 'calories are shown for meals only since 2026-11-06');
    expect(find.byTooltip('Кофеин'), findsNothing, reason: 'caffeine left the menu on 2026-11-05');

    await _reveal(tester, find.text('Ваниль'));
    await tester.tap(find.text('Ваниль'));
    await settle(tester, const Duration(milliseconds: 500));
    expect(find.text('Малый · Ваниль'), findsNWidgets(2), reason: 'under the title and by the button');
    expect(find.text('35\u00a0MDL'), findsOneWidget, reason: '30 + 5 for the syrup');

    await _reveal(tester, find.text('Средний'));
    await tester.tap(find.text('Средний'));
    await settle(tester, const Duration(milliseconds: 500));
    expect(find.text('38\u00a0MDL'), findsOneWidget, reason: '30 + 3 + 5');

    await _reveal(tester, find.text('Пожелание бариста'));
    expect(find.text('Комментарий к заказу'), findsNothing);
    await _reveal(tester, find.text('К этому напитку'));
    expect(find.text('Круассан'), findsOneWidget);
    expect(find.text('Эклер'), findsNothing, reason: 'nothing sold out is suggested');

    await tester.tap(find.text('В корзину'));
    await settle(tester);
    expect(h.api.added.single.options, toOptionSelections({'o_capp_m': 1, 'o_vanilla': 1}));
    await h.unmount(tester);
  });

  // Maxim 2026-11-25: the customer picks its variants and add-ons first.
  testWidgets('the «+» under a drink opens the product instead of adding it', (tester) async {
    _phone(tester);
    final h = await pumpApp(tester, api: _api());
    await _openProduct(tester, h, 'p_capp');
    await _reveal(tester, find.text('Круассан'));

    await tester.tap(
      find.descendant(of: find.byKey(const ValueKey('p_croissant')), matching: find.byIcon(Icons.add_rounded)),
    );
    await settle(tester);

    expect(h.api.added, isEmpty);
    expect(
      h.container.read(routerProvider).routerDelegate.currentConfiguration.last.matchedLocation,
      Routes.product('p_croissant'),
    );
    await h.unmount(tester);
  });

  testWidgets('food: calories and macros, its defaults, an order comment', (tester) async {
    _phone(tester);
    final h = await pumpApp(tester, api: _api());
    await _openProduct(tester, h, 'p_sandwich');

    expect(find.text('180 ккал'), findsOneWidget, reason: 'a meal shows its calories');
    expect(find.text('Белки 21 г · Жиры 14.5 г · Углеводы 48 г'), findsOneWidget);
    expect(find.byTooltip('Кофеин'), findsNothing);
    expect(find.textContaining('Содержит'), findsNothing);
    expect(find.textContaining('глютен'), findsNothing);
    expect(find.text('Белый · Кетчуп'), findsNWidgets(2), reason: 'the defaults, under the title and by the button');

    await _reveal(tester, find.text('Комментарий к заказу'));
    expect(find.text('Пожелание бариста'), findsNothing);
    expect(find.text('К этому напитку'), findsNothing, reason: 'pairing is offered under drinks');

    await tester.tap(find.text('В корзину'));
    await settle(tester);
    expect(h.api.added.single.options, toOptionSelections({'o_white': 1, 'o_ketchup': 1}));
    await h.unmount(tester);
  });

  testWidgets('a product the API does not sell says it is not on the menu, from a menu card too', (tester) async {
    _phone(tester);
    // A menu saved before the product was hidden still lists it; the product
    // has a size but no add-on, so the API answers 404 (since 2026-11-18).
    final api = _api();
    api.menuCategories!.first['products'] = [
      ...api.menuCategories!.first['products'] as List<Map<String, dynamic>>,
      FakeApi.productJson('p_raf', 'Раф', 3500),
    ];
    api.products['p_raf'] = ProductDetail.fromJson({
      ...FakeApi.productJson('p_raf', 'Раф', 3500),
      'brandId': 'br_1',
      'optionGroups': [
        groupJson('g_raf_size', 'Размер', [optionJson('o_raf_m', 'M', isDefault: true)], kind: 'VARIANT'),
      ],
    });
    final h = await pumpApp(tester, api: api);

    await _openProduct(tester, h, 'p_raf');
    expect(find.text('Этой позиции сейчас нет в меню.'), findsOneWidget);
    expect(find.text('В корзину'), findsNothing);
    h.container.read(routerProvider).pop();
    await settle(tester);

    await tester.dragUntilVisible(find.text('Раф'), find.byType(CustomScrollView).first, const Offset(0, -200));
    await tester.tap(find.text('Раф'));
    await settle(tester);
    expect(find.byType(ProductScreen), findsOneWidget);
    expect(find.text('Этой позиции сейчас нет в меню.'), findsOneWidget, reason: 'not a skeleton for ever');
    expect(find.text('В корзину'), findsNothing);
    h.container.read(routerProvider).pop();
    await settle(tester);

    // Taken off sale while the customer looks at it: the cart answers 404.
    await _openProduct(tester, h, 'p_capp');
    api.products['p_capp'] = api.products['p_raf']!;
    await tester.tap(find.text('В корзину'));
    await settle(tester);
    expect(api.added, hasLength(1), reason: 'sent, and refused');
    expect(find.text('Этой позиции сейчас нет в меню.'), findsWidgets, reason: 'said in the app language');
    expect(find.textContaining('not found'), findsNothing);
    expect(find.text('В корзину'), findsNothing, reason: 'fetched again, the screen says it is gone');
    await h.unmount(tester);
  });

  testWidgets('under any product, what its customers bought with it is «Часто берут вместе»', (tester) async {
    _phone(tester);
    final api = _api()..suggestionsAnswer = const StoreSuggestions(productIds: ['p_latte'], source: 'copurchase');
    final h = await pumpApp(tester, api: api);
    await _openProduct(tester, h, 'p_sandwich');

    await _reveal(tester, find.text('Часто берут вместе'));
    expect(api.suggestionAsks, ['p_sandwich']);
    expect(find.byKey(const ValueKey('p_latte')), findsOneWidget);
    expect(find.text('К этому напитку'), findsNothing);
    await h.unmount(tester);
  });

  testWidgets('the menu grids the products with a photo and lists the rest under them as text rows', (tester) async {
    _phone(tester);
    final h = await pumpApp(tester, api: _api(photos: true));

    expect(tester.widget(_menuItem('Капучино')), isA<ProductCard>());
    final latte = _menuItem('Латте');
    expect(tester.widget(latte), isA<ProductRow>());
    expect(find.descendant(of: latte, matching: find.byType(ProductImage)), findsNothing);
    expect(find.descendant(of: latte, matching: find.text('Двойной эспрессо и молоко.')), findsOneWidget);
    expect(find.descendant(of: latte, matching: find.text('20 MDL')), findsOneWidget);
    expect(find.descendant(of: latte, matching: find.byIcon(Icons.add_rounded)), findsOneWidget);
    expect(
      tester.getTopLeft(latte).dy,
      greaterThan(tester.getBottomLeft(_menuItem('Капучино')).dy),
      reason: 'rows come after the grid of photos',
    );
    expect(tester.getSize(latte).width, greaterThan(tester.getSize(_menuItem('Капучино')).width * 1.5));

    // A sold-out row says so instead of offering the «+».
    await tester.dragUntilVisible(find.text('Эклер'), find.byType(CustomScrollView).first, const Offset(0, -200));
    await settle(tester, const Duration(milliseconds: 300));
    final eclair = _menuItem('Эклер');
    expect(tester.widget(eclair), isA<ProductRow>());
    expect(find.descendant(of: eclair, matching: find.text('Закончилось')), findsOneWidget);
    expect(find.descendant(of: eclair, matching: find.byIcon(Icons.add_rounded)), findsNothing);

    // A category without a single photo is rows only.
    await tester.dragUntilVisible(find.text('Сэндвич'), find.byType(CustomScrollView).first, const Offset(0, -200));
    await settle(tester, const Duration(milliseconds: 300));
    expect(tester.widget(_menuItem('Сэндвич')), isA<ProductRow>());
    expect(_anySvg, findsNothing);

    // A row opens its product like a card does.
    await tester.tap(find.text('Сэндвич'));
    await settle(tester);
    expect(find.byType(ProductScreen), findsOneWidget);
    await h.unmount(tester);
  });

  testWidgets('a menu with no photos at all is rows only, with no stand-in art', (tester) async {
    _phone(tester);
    final h = await pumpApp(tester);
    expect(find.byType(ProductRow), findsWidgets);
    expect(find.byType(ProductCard), findsNothing);
    expect(find.byType(ProductImage), findsNothing);
    expect(_anySvg, findsNothing);
    await h.unmount(tester);
  });

  testWidgets('search shows a thumbnail only for a product with a photo', (tester) async {
    _phone(tester);
    final h = await pumpApp(tester, api: _api(photos: true));
    await tester.tap(find.byIcon(Icons.search_rounded));
    await settle(tester);
    expect(find.byType(MenuSearchScreen), findsOneWidget);

    await tester.enterText(find.byType(TextField), 'Капучино');
    await settle(tester, const Duration(milliseconds: 300));
    expect(find.byType(ProductImage), findsOneWidget);

    await tester.enterText(find.byType(TextField), 'Латте');
    await settle(tester, const Duration(milliseconds: 300));
    expect(find.descendant(of: find.byType(ListView), matching: find.text('Латте')), findsOneWidget);
    expect(find.byType(ProductImage), findsNothing);
    expect(_anySvg, findsNothing);
    await h.unmount(tester);
  });

  testWidgets('a product without a photo opens on its name, with no picture block', (tester) async {
    _phone(tester);
    final h = await pumpApp(tester, api: _api());
    await _openProduct(tester, h, 'p_capp');

    expect(find.byType(FlexibleSpaceBar), findsNothing);
    expect(find.byType(ProductImage), findsNothing);
    expect(find.byWidgetPredicate((w) => w is Hero && w.tag == productHeroTag('p_capp')), findsNothing);
    final title = tester.getRect(find.text('Капучино').last);
    final close = tester.getRect(find.byIcon(Icons.close_rounded));
    expect(title.top, greaterThanOrEqualTo(close.bottom), reason: 'the name is not under the close button');
    expect(title.top, lessThan(140), reason: 'and starts right under the bar, not after an empty block');
    await h.unmount(tester);
  });

  testWidgets('a product with a photo opens on the photo, carried over from the menu card', (tester) async {
    _phone(tester);
    final h = await pumpApp(tester, api: _api(photos: true));
    await tester.tap(find.text('Капучино'));
    await settle(tester);

    expect(find.byType(ProductScreen), findsOneWidget);
    expect(find.byType(FlexibleSpaceBar), findsOneWidget);
    expect(find.byWidgetPredicate((w) => w is Hero && w.tag == productHeroTag('p_capp')), findsOneWidget);
    expect(find.descendant(of: find.byType(FlexibleSpaceBar), matching: find.byType(ProductImage)), findsOneWidget);
    final title = find.descendant(of: find.byType(ProductScreen), matching: find.text('Капучино'));
    expect(tester.getTopLeft(title).dy, greaterThan(300), reason: 'the photo comes first');
    await h.unmount(tester);
  });

  group('cart suggestions', () {
    Future<void> openCart(WidgetTester tester) async {
      await tester.tap(find.textContaining('позици'));
      await settle(tester);
    }

    testWidgets('a drink alone gets bakery and food to go with it, gone once something to eat is in', (tester) async {
      _phone(tester);
      final api = _api()..seedCart(FakeApi.latte());
      final h = await pumpApp(tester, api: api);
      await openCart(tester);

      expect(find.text('Добавить к напитку?'), findsOneWidget);
      expect(find.text('Круассан'), findsOneWidget);
      expect(find.text('Маффин'), findsOneWidget);
      expect(find.text('Сэндвич'), findsOneWidget);
      expect(find.text('Эклер'), findsNothing, reason: 'sold out');
      expect(find.text('Латте'), findsOneWidget, reason: 'only the cart line, not a suggestion');
      expect(find.byType(ProductImage), findsNothing, reason: 'no photos here: lines and cards are text only');
      expect(
        find.descendant(of: find.byKey(const ValueKey('p_muffin')), matching: find.text('Двойной эспрессо и молоко.')),
        findsOneWidget,
        reason: 'a text card says what it is instead',
      );
      expect(_anySvg, findsNothing);

      await tester.tap(
        find.descendant(of: find.byKey(const ValueKey('p_croissant')), matching: find.byIcon(Icons.add_rounded)),
      );
      await settle(tester);
      expect(api.added.single.productId, 'p_croissant');
      expect(find.text('Добавить к напитку?'), findsNothing);
      await h.unmount(tester);
    });

    testWidgets('with any photo only pictured products are suggested; cart lines show a photo when there is one', (
      tester,
    ) async {
      _phone(tester);
      final api = _api(photos: true)..seedCart(FakeApi.latte());
      final h = await pumpApp(tester, api: api);
      await openCart(tester);

      final croissant = find.byKey(const ValueKey('p_croissant'));
      expect(find.descendant(of: croissant, matching: find.byType(ProductImage)), findsOneWidget);
      expect(find.byKey(const ValueKey('p_muffin')), findsNothing, reason: 'no photo, next to one with a photo');
      expect(find.text('Сэндвич'), findsNothing);
      Finder lineOf(String name) => find.ancestor(of: find.text(name), matching: find.byType(CartLine));
      expect(find.descendant(of: lineOf('Латте'), matching: find.byType(ProductImage)), findsNothing);

      await tester.tap(find.descendant(of: croissant, matching: find.byIcon(Icons.add_rounded)));
      await settle(tester);
      expect(find.descendant(of: lineOf('Круассан'), matching: find.byType(ProductImage)), findsOneWidget);
      expect(_anySvg, findsNothing);
      await h.unmount(tester);
    });

    testWidgets('the «+» of something with choices opens it instead', (tester) async {
      _phone(tester);
      final api = _api()..seedCart(FakeApi.latte());
      final h = await pumpApp(tester, api: api);
      await openCart(tester);

      await tester.tap(
        find.descendant(of: find.byKey(const ValueKey('p_muffin')), matching: find.byIcon(Icons.add_rounded)),
      );
      await settle(tester);
      expect(find.byType(ProductScreen), findsOneWidget);
      expect(find.descendant(of: find.byType(OptionGroupSection), matching: find.text('Мини')), findsOneWidget);
      expect(api.added, isEmpty);
      await h.unmount(tester);
    });

    testWidgets("what customers bought together comes under «Часто берут вместе», in the store's order", (
      tester,
    ) async {
      _phone(tester);
      final api = _api()
        ..seedCart(FakeApi.latte())
        ..suggestionsAnswer = const StoreSuggestions(
          productIds: ['p_croissant', 'p_eclair', 'p_gone', 'p_latte', 'p_capp'],
          source: 'copurchase',
        );
      final h = await pumpApp(tester, api: api);
      await openCart(tester);

      expect(api.suggestionAsks, ['p_latte']);
      expect(find.text('Часто берут вместе'), findsOneWidget);
      expect(find.text('Добавить к напитку?'), findsNothing);
      final croissant = find.byKey(const ValueKey('p_croissant'));
      final capp = find.byKey(const ValueKey('p_capp'));
      expect(tester.getTopLeft(croissant).dx, lessThan(tester.getTopLeft(capp).dx), reason: "the store's order");
      expect(find.byKey(const ValueKey('p_eclair')), findsNothing, reason: 'sold out');
      expect(find.byKey(const ValueKey('p_latte')), findsNothing, reason: 'already in the cart');
      expect(find.byKey(const ValueKey('p_sandwich')), findsNothing, reason: 'not bought with a latte');

      // Something to eat in the cart does not end what goes together.
      await tester.tap(find.descendant(of: croissant, matching: find.byIcon(Icons.add_rounded)));
      await settle(tester);
      expect(api.added.single.productId, 'p_croissant');
      expect(api.suggestionAsks.last, 'p_croissant,p_latte');
      expect(find.text('Часто берут вместе'), findsOneWidget);
      expect(find.byKey(const ValueKey('p_capp')), findsOneWidget);
      expect(find.byKey(const ValueKey('p_croissant')), findsNothing);
      await h.unmount(tester);
    });

    testWidgets('a store with too few orders keeps «Добавить к напитку?»', (tester) async {
      _phone(tester);
      final api = _api()
        ..seedCart(FakeApi.latte())
        ..suggestionsAnswer = const StoreSuggestions(productIds: ['p_croissant'], source: 'rule');
      final h = await pumpApp(tester, api: api);
      await openCart(tester);

      expect(find.text('Добавить к напитку?'), findsOneWidget);
      expect(find.text('Часто берут вместе'), findsNothing);
      expect(find.text('Сэндвич'), findsOneWidget, reason: 'the menu rule, worked out here');
      await h.unmount(tester);
    });

    testWidgets('nothing is suggested next to food, or by an API without kinds', (tester) async {
      _phone(tester);
      final withFood = _api()
        ..seedCart(FakeApi.latte())
        ..seedCart(FakeApi.croissant());
      var h = await pumpApp(tester, api: withFood);
      await openCart(tester);
      expect(find.text('Добавить к напитку?'), findsNothing);
      await h.unmount(tester);

      h = await pumpApp(tester, api: FakeApi()..seedCart(FakeApi.latte()));
      await openCart(tester);
      expect(find.text('Латте'), findsOneWidget);
      expect(find.text('Добавить к напитку?'), findsNothing);
      await h.unmount(tester);
    });
  });

  group('checkout codes', () {
    Future<void> openCheckout(WidgetTester tester) async {
      await tester.tap(find.textContaining('позици'));
      await settle(tester);
      await tester.tap(find.textContaining('К оформлению'));
      await settle(tester);
    }

    Future<void> enter(WidgetTester tester, String label, String code) async {
      final field = find.widgetWithText(TextField, label);
      await _reveal(tester, field);
      await tester.enterText(field, code);
      await tester.testTextInput.receiveAction(TextInputAction.done);
      await settle(tester);
    }

    testWidgets('a refused promo code or gift card is worded in the app language', (tester) async {
      _phone(tester);
      final api = FakeApi()
        ..boundCards = [FakeApi.card()]
        ..flags = const FeatureFlags(agroprombankEnabled: true)
        ..seedCart(FakeApi.latte())
        ..promoAnswer = {
          'valid': false,
          'reason': 'This code is for customers who have not ordered for a while',
          'reasonCode': 'PROMO_NOT_ELIGIBLE',
          'discountCents': 0,
          'pointsMultiplier': 1,
        }
        ..giftCardRefusal = 'Gift card has expired';
      final h = await pumpApp(tester, api: api);
      await openCheckout(tester);

      await enter(tester, 'Промокод', 'BACK10');
      expect(find.text('Этот промокод вам недоступен'), findsOneWidget);
      expect(find.textContaining('have not ordered'), findsNothing);

      await enter(tester, 'Подарочная карта', 'GIFT1');
      expect(find.text('Срок действия карты истёк'), findsOneWidget);
      expect(find.textContaining('Gift card'), findsNothing);
      await h.unmount(tester);
    });

    testWidgets('a promo with a minimum order names the amount', (tester) async {
      _phone(tester);
      final api = FakeApi()
        ..boundCards = [FakeApi.card()]
        ..flags = const FeatureFlags(agroprombankEnabled: true)
        ..seedCart(FakeApi.latte())
        ..promoAnswer = {
          'valid': false,
          'reason': 'Minimum order is 50.00 MDL',
          'reasonCode': 'PROMO_MIN_ORDER',
          'minOrderCents': 5000,
          'currency': 'MDL',
          'discountCents': 0,
          'pointsMultiplier': 1,
        };
      final h = await pumpApp(tester, api: api);
      await openCheckout(tester);

      await enter(tester, 'Промокод', 'BIG');
      expect(find.text('Промокод действует при заказе от 50\u00a0MDL'), findsOneWidget);
      await h.unmount(tester);
    });
  });

  testWidgets('the order screen pictures its lines when they have photos and pins the store by what it sells', (
    tester,
  ) async {
    _phone(tester);
    Finder lineOf(String name) => find.ancestor(of: find.text(name), matching: find.byType(Row)).first;
    for (final photos in [true, false]) {
      final api = _api(photos: photos)
        ..storeKinds = ['FOOD']
        ..currentOrder = FakeApi.sampleOrder(storeLatitude: 46.84, storeLongitude: 29.63);
      final h = await pumpApp(tester, api: api);
      unawaited(h.container.read(routerProvider).push(Routes.order('ord_1')));
      await settle(tester);

      await _reveal(tester, find.text('Круассан'));
      expect(
        find.descendant(of: lineOf('Круассан'), matching: find.byType(ProductImage)),
        photos ? findsOneWidget : findsNothing,
        reason: photos ? 'the photo from the menu' : 'no photo, no thumbnail — and no stand-in',
      );
      expect(_anySvg, findsNothing);
      if (photos) {
        await _reveal(tester, find.byType(StorePin));
        expect(tester.widget<StorePin>(find.byType(StorePin)).kinds, {StoreKind.food});
      }
      await h.unmount(tester);
    }
  });
}
