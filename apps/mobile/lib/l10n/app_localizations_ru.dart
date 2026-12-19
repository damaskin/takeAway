// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Russian (`ru`).
class AppLocalizationsRu extends AppLocalizations {
  AppLocalizationsRu([String locale = 'ru']) : super(locale);

  @override
  String get appName => 'takeAway';

  @override
  String get tagline => 'Предзаказ. Без очередей. Заберите сами.';

  @override
  String get retry => 'Повторить';

  @override
  String get cancel => 'Отмена';

  @override
  String get confirm => 'Подтвердить';

  @override
  String get save => 'Сохранить';

  @override
  String get apply => 'Применить';

  @override
  String get remove => 'Удалить';

  @override
  String get close => 'Закрыть';

  @override
  String get done => 'Готово';

  @override
  String get continueLabel => 'Продолжить';

  @override
  String get undo => 'Вернуть';

  @override
  String get loading => 'Загрузка…';

  @override
  String get genericError => 'Что-то пошло не так. Попробуйте ещё раз.';

  @override
  String get networkError =>
      'Нет соединения. Проверьте интернет и попробуйте снова.';

  @override
  String get sessionExpired => 'Сессия истекла. Войдите снова.';

  @override
  String get subtotal => 'Сумма';

  @override
  String get total => 'Итого';

  @override
  String get tax => 'Налог';

  @override
  String get taxIncluded => 'В т. ч. налог';

  @override
  String get deliveryFee => 'Доставка';

  @override
  String get soldOut => 'Закончилось';

  @override
  String priceFrom(String price) {
    return 'от $price';
  }

  @override
  String minutes(int count) {
    return '$count мин';
  }

  @override
  String readyInMinutes(int count) {
    return 'Готово через ~$count мин';
  }

  @override
  String readyBy(String time) {
    return 'Готово к $time';
  }

  @override
  String get timeJustNow => 'Только что';

  @override
  String timeMinutesAgo(int count) {
    return '$count мин назад';
  }

  @override
  String timeHoursAgo(int count) {
    return '$count ч назад';
  }

  @override
  String get timeYesterday => 'Вчера';

  @override
  String itemsCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count позиции',
      many: '$count позиций',
      few: '$count позиции',
      one: '$count позиция',
    );
    return '$_temp0';
  }

  @override
  String get navMenu => 'Меню';

  @override
  String get navStores => 'Точки';

  @override
  String get navOrders => 'Заказы';

  @override
  String get navProfile => 'Профиль';

  @override
  String get onboardingTitle1 => 'Заказывайте заранее';

  @override
  String get onboardingBody1 =>
      'Кофе или обед — в пару касаний, откуда угодно.';

  @override
  String get onboardingTitle2 => 'Готово к вашему приходу';

  @override
  String get onboardingBody2 =>
      'Выберите «сейчас» или удобное время. Кухня начнёт так, чтобы всё было свежим.';

  @override
  String get onboardingTitle3 => 'Без очереди';

  @override
  String get onboardingBody3 =>
      'Назовите 4-значный код на выдаче и заберите заказ. Никакого ожидания.';

  @override
  String get onboardingNext => 'Дальше';

  @override
  String get onboardingStart => 'Начать';

  @override
  String get onboardingSkip => 'Пропустить';

  @override
  String get signInTitle => 'Войдите, чтобы заказать';

  @override
  String get signInSubtitle =>
      'Заказы, баллы и карты сохранятся на всех ваших устройствах.';

  @override
  String get continueWithTelegram => 'Войти через Telegram';

  @override
  String get continueWithGoogle => 'Войти через Google';

  @override
  String get continueWithApple => 'Войти через Apple';

  @override
  String get devSignIn => 'Вход для разработки';

  @override
  String get signingIn => 'Входим…';

  @override
  String signInAgreement(String terms, String privacy) {
    return 'Продолжая, вы соглашаетесь с $terms и $privacy.';
  }

  @override
  String get signInAgreementTerms => 'Условиями использования';

  @override
  String get signInAgreementPrivacy => 'Политикой конфиденциальности';

  @override
  String get signInUnavailable =>
      'В этой сборке не настроен ни один способ входа.';

  @override
  String get signInFailed => 'Не удалось войти. Попробуйте ещё раз.';

  @override
  String get emailSignIn => 'Войти по почте';

  @override
  String get emailSignInOtherMethods => 'Другие способы входа';

  @override
  String get emailSignInEmailLabel => 'Электронная почта';

  @override
  String get emailSignInEmailHint => 'you@mail.ru';

  @override
  String get emailSignInGetCode => 'Получить код';

  @override
  String emailSignInSentTo(String email) {
    return 'Отправили код на $email. Он действует 10 минут.';
  }

  @override
  String emailSignInAlreadySent(String email) {
    return 'Код уже отправлен на $email — проверьте почту.';
  }

  @override
  String get emailSignInCodeLabel => 'Код из письма';

  @override
  String get emailSignInResend => 'Отправить код ещё раз';

  @override
  String emailSignInResendIn(int seconds) {
    return 'Отправить ещё раз через $seconds с';
  }

  @override
  String get emailSignInChangeEmail => 'Изменить почту';

  @override
  String get emailSignInInvalidEmail =>
      'Проверьте адрес — в нём должны быть @ и домен, например ivan@mail.ru.';

  @override
  String emailCodeInvalid(int left) {
    return 'Неверный код. Осталось попыток: $left.';
  }

  @override
  String get emailCodeExpired =>
      'Код истёк или уже использован. Запросите новый.';

  @override
  String get emailCodeTooManyAttempts =>
      'Слишком много неверных попыток — этот код больше не действует. Запросите новый.';

  @override
  String emailCodeLimit(int minutes) {
    return 'На этот адрес отправлено слишком много кодов. Попробуйте через $minutes мин.';
  }

  @override
  String get emailCodeNotSent =>
      'Не удалось отправить письмо. Попробуйте через несколько минут.';

  @override
  String get emailSignInUnavailable =>
      'Вход по почте сейчас недоступен. Выберите другой способ.';

  @override
  String get emailSignInStaffAccount =>
      'Этот адрес принадлежит сотруднику. Войдите с паролем в кабинете бизнеса.';

  @override
  String get emailSignInTooManyRequests =>
      'Слишком много попыток подряд. Подождите минуту и попробуйте снова.';

  @override
  String get signInMethodsTitle => 'Способы входа';

  @override
  String get signInMethodsSubtitle =>
      'Подключите Telegram, Google и Apple к одному профилю, и заказы с баллами останутся с вами, как бы вы ни вошли.';

  @override
  String get signInMethodLinked => 'Подключён';

  @override
  String get signInMethodNotLinked => 'Не подключён';

  @override
  String get signInMethodLink => 'Подключить';

  @override
  String get signInMethodUnlink => 'Отключить';

  @override
  String signInMethodUnlinkConfirm(String provider) {
    return 'Отключить $provider?';
  }

  @override
  String signInMethodUnlinkHint(String provider) {
    return 'Входить через $provider больше не получится.';
  }

  @override
  String get signInMethodSwitched =>
      'У этого аккаунта уже были заказы, поэтому вы перешли в тот профиль.';

  @override
  String get signInMethodIosOnly => 'На iPhone';

  @override
  String get signInMethodEmail => 'Почта';

  @override
  String signInMethodEmailHint(String email) {
    return 'Код для входа приходит на $email';
  }

  @override
  String get telegramSignInFailed =>
      'Telegram не подтвердил вход. Попробуйте ещё раз.';

  @override
  String get storesTitle => 'Точки';

  @override
  String get storesSearchHint => 'Название или адрес';

  @override
  String get storesFilterAll => 'Все';

  @override
  String get storesFilterOpen => 'Открыты';

  @override
  String get storesNearMe => 'Рядом со мной';

  @override
  String get storesEmpty => 'Точек по запросу не нашлось.';

  @override
  String get storesLoadFailed => 'Не удалось загрузить точки.';

  @override
  String get storeStatusOpen => 'Открыто';

  @override
  String get storeStatusBusy => 'Загружено';

  @override
  String get storeStatusClosed => 'Закрыто';

  @override
  String get storeStatusNotWorking => 'Не работает';

  @override
  String storeOpensAt(String time) {
    return 'Сейчас закрыто · откроется в $time · можно заказать ко времени';
  }

  @override
  String storeOpensTomorrowAt(String time) {
    return 'Сейчас закрыто · откроется завтра в $time · можно заказать ко времени';
  }

  @override
  String storeOpensOnAt(String date, String time) {
    return 'Сейчас закрыто · откроется $date в $time · можно заказать ко времени';
  }

  @override
  String get storeClosedPreorder =>
      'Сейчас закрыто · можно заказать ко времени';

  @override
  String get storeQueueFullPreorder => 'Большая очередь — только ко времени';

  @override
  String storePausedPreorder(String time) {
    return 'Технический перерыв до $time · можно заказать ко времени';
  }

  @override
  String get storeClosingSoonPreorder => 'Скоро закрытие — только ко времени';

  @override
  String storeOpenUntil(String time) {
    return 'до $time';
  }

  @override
  String get orderHere => 'Заказать здесь';

  @override
  String distanceAway(String distance) {
    return '$distance от вас';
  }

  @override
  String etaChip(int count) {
    return '~$count мин';
  }

  @override
  String get chooseStoreTitle => 'Где заберёте заказ?';

  @override
  String get chooseStoreSubtitle =>
      'Выберите точку, которая сейчас принимает заказы, — покажем её меню и через сколько будет готово.';

  @override
  String get storesInactiveTitle => 'Сейчас не принимают заказы';

  @override
  String get storesNoneActive =>
      'Сейчас ни одна точка не принимает заказы. Загляните чуть позже.';

  @override
  String get storeBusyBanner =>
      'Кухня загружена — заказы готовятся чуть дольше.';

  @override
  String get openingHours => 'Часы работы';

  @override
  String get closedAllDay => 'Выходной';

  @override
  String get buildRoute => 'Построить маршрут';

  @override
  String get callStore => 'Позвонить в точку';

  @override
  String get menuSearchHint => 'Поиск по меню';

  @override
  String get menuEmpty => 'Меню пока пустое.';

  @override
  String menuNoResults(String query) {
    return 'По запросу «$query» ничего нет';
  }

  @override
  String get menuLoadFailed => 'Не удалось загрузить меню.';

  @override
  String get changeStore => 'Сменить';

  @override
  String addedToCart(String name) {
    return '$name в корзине';
  }

  @override
  String get viewCart => 'Открыть';

  @override
  String get offlineMenu => 'Нет сети — показываем сохранённое меню';

  @override
  String productAddonLimit(int max) {
    return 'до $max';
  }

  @override
  String get productNote => 'Пожелание бариста';

  @override
  String get productNoteHint => 'Погорячее, меньше пены…';

  @override
  String productAdd(String price) {
    return 'Добавить · $price';
  }

  @override
  String productCalories(int kcal) {
    return '$kcal ккал';
  }

  @override
  String productNutrition(String p, String f, String c) {
    return 'Белки $p г · Жиры $f г · Углеводы $c г';
  }

  @override
  String get productNoStore => 'Выберите точку, чтобы заказать.';

  @override
  String get productLoadFailed => 'Не удалось загрузить позицию.';

  @override
  String get productGone => 'Этой позиции сейчас нет в меню.';

  @override
  String get cartTitle => 'Ваш заказ';

  @override
  String get cartEmptyTitle => 'Корзина пуста';

  @override
  String get cartEmptyBody => 'Добавьте что-нибудь вкусное из меню.';

  @override
  String get browseMenu => 'Открыть меню';

  @override
  String cartCheckout(String price) {
    return 'К оформлению · $price';
  }

  @override
  String get cartClear => 'Очистить корзину';

  @override
  String get cartClearConfirm => 'Убрать всё из корзины?';

  @override
  String cartItemRemoved(String name) {
    return '$name удалено';
  }

  @override
  String get cartLoadFailed => 'Не удалось загрузить корзину.';

  @override
  String get checkoutTitle => 'Оформление';

  @override
  String get checkoutWhen => 'Когда';

  @override
  String get pickupAsap => 'Как можно скорее';

  @override
  String get pickupLater => 'Позже';

  @override
  String get pickupLaterHint => 'Выберите время';

  @override
  String get noSlots =>
      'На ближайшие сутки свободных окон нет. Попробуйте «как можно скорее».';

  @override
  String get noSlotsClosed => 'На ближайшие сутки свободных окон нет.';

  @override
  String get slotsHint => 'Показаны окна, которые точка успевает обслужить.';

  @override
  String asapBlockedOpensAt(String time) {
    return 'Точка откроется в $time — выберите, к какому времени приготовить заказ.';
  }

  @override
  String asapBlockedOpensTomorrowAt(String time) {
    return 'Точка откроется завтра в $time — выберите, к какому времени приготовить заказ.';
  }

  @override
  String asapBlockedOpensOnAt(String date, String time) {
    return 'Точка откроется $date в $time — выберите, к какому времени приготовить заказ.';
  }

  @override
  String get asapBlockedShiftClosed =>
      'Точка ещё не начала работу — выберите, к какому времени приготовить заказ.';

  @override
  String get asapBlockedQueueFull =>
      'Сейчас большая очередь — выберите, к какому времени приготовить заказ.';

  @override
  String asapBlockedPausedUntil(String time) {
    return 'В точке технический перерыв до $time — выберите, к какому времени приготовить заказ.';
  }

  @override
  String get asapBlockedPaused =>
      'В точке технический перерыв — выберите, к какому времени приготовить заказ.';

  @override
  String asapBlockedClosingSoonAt(String time) {
    return 'Точка закрывается в $time — заказ «сейчас» уже не успеем приготовить. Выберите время.';
  }

  @override
  String get asapBlockedClosingSoon =>
      'Точка скоро закрывается — заказ «сейчас» уже не успеем приготовить. Выберите время.';

  @override
  String get asapBlockedClosed =>
      'Точка сейчас закрыта — выберите, к какому времени приготовить заказ.';

  @override
  String get slotDayToday => 'Сегодня';

  @override
  String get slotDayTomorrow => 'Завтра';

  @override
  String timeTomorrow(String time) {
    return '$time завтра';
  }

  @override
  String get fulfillmentPickup => 'Самовывоз';

  @override
  String get fulfillmentDelivery => 'Доставка';

  @override
  String get deliveryAddress => 'Адрес';

  @override
  String get deliveryAddressHint => 'Улица, дом, квартира';

  @override
  String get deliveryCity => 'Город';

  @override
  String get deliveryNotes => 'Для курьера';

  @override
  String get deliveryNotesHint => 'Подъезд, этаж, код домофона';

  @override
  String get deliveryUseLocation => 'Моё местоположение';

  @override
  String get deliveryOutside => 'Адрес вне зоны доставки.';

  @override
  String deliveryDistance(String distance) {
    return '≈ $distance до точки';
  }

  @override
  String get deliveryAddressRequired => 'Укажите адрес и город доставки.';

  @override
  String get contactTitle => 'Контакт';

  @override
  String get contactName => 'Имя на заказе';

  @override
  String get contactPhone => 'Телефон';

  @override
  String get orderNotes => 'Пожелание бариста';

  @override
  String get discountsTitle => 'Скидки';

  @override
  String get promoCode => 'Промокод';

  @override
  String promoApplied(String amount) {
    return 'Скидка $amount';
  }

  @override
  String promoPoints(String multiplier) {
    return '$multiplier× баллов за заказ';
  }

  @override
  String get promoInvalid => 'Промокод недействителен.';

  @override
  String get promoRemove => 'Убрать';

  @override
  String welcomeBonusTitle(int percent) {
    return 'Приветственный бонус −$percent%';
  }

  @override
  String takeawayPromoLabel(int percent) {
    return 'Акция takeAway −$percent%';
  }

  @override
  String get bonusesTitle => 'Мои бонусы';

  @override
  String bonusAnyVenueUntil(String date) {
    return 'На заказ в любом заведении · до $date';
  }

  @override
  String get pointsNotWithPromo => 'Баллы нельзя совместить с промокодом';

  @override
  String get pointsRemovedForPromo =>
      'Баллы убраны: их нельзя совместить с промокодом';

  @override
  String get giftCard => 'Подарочная карта';

  @override
  String giftCardApplied(String amount) {
    return '$amount оплатит подарочная карта';
  }

  @override
  String get payWithPoints => 'Оплатить баллами';

  @override
  String pointsAvailable(String points) {
    return 'Доступно $points';
  }

  @override
  String pointsApplied(String points, String amount) {
    return 'Списано $points · минус $amount';
  }

  @override
  String pointsTooFew(String min) {
    return 'Минимум $min и не больше суммы заказа.';
  }

  @override
  String get pointsAmount => 'Сколько баллов списать';

  @override
  String pointsAmountMax(String points) {
    return 'Не больше $points';
  }

  @override
  String get pointsDiscount => 'Баллы';

  @override
  String promoDiscount(String code) {
    return 'Промокод $code';
  }

  @override
  String get paymentTitle => 'Оплата';

  @override
  String get cardPaymentsUnavailable =>
      'Оплата картой сейчас недоступна, поэтому заказ оформить нельзя. Попробуйте чуть позже.';

  @override
  String get addCardToOrder =>
      'Заказы оплачиваются картой. Привяжите карту, чтобы оформить заказ.';

  @override
  String get addCard => 'Привязать карту';

  @override
  String get holdHint => 'Спишем с карты, только когда точка примет заказ.';

  @override
  String get webPaymentHint =>
      'Оплата картой на защищённой странице банка. Сумма будет заблокирована сейчас и списана, когда точка примет заказ.';

  @override
  String get webPaymentNotOpened =>
      'Не удалось открыть страницу оплаты. Нажмите «Оплатить», чтобы попробовать ещё раз.';

  @override
  String get webPaymentFailed => 'Оплата не прошла. Можно попробовать ещё раз.';

  @override
  String get payMethodCard => 'Картой';

  @override
  String get payMethodQr => 'Оплата мобильным платежом';

  @override
  String get payMethodQrSubtitle => 'Приложение Агропромбанка';

  @override
  String get qrPaymentHint =>
      'Покажем QR-код для оплаты в приложении Агропромбанка. Если заведение не примет заказ, деньги вернутся.';

  @override
  String get payAtCounterNotice =>
      'Оплата на месте. Заказ сразу уйдёт в кофейню — оплатите при получении.';

  @override
  String get qrPayTitle => 'Оплата мобильным платежом';

  @override
  String get qrPayToPay => 'К оплате';

  @override
  String get qrPayScanHint =>
      'Отсканируйте код в приложении Агропромбанка (раздел «Оплата по QR»)';

  @override
  String get qrPayOtherDevice =>
      'Код можно отсканировать и с другого устройства.';

  @override
  String get qrPayReturnHint =>
      'После оплаты в приложении банка вернитесь в takeAway — заказ обновится автоматически.';

  @override
  String get qrPayOpenBankApp => 'Открыть приложение банка';

  @override
  String get qrPayBankAppNotOpened =>
      'Не удалось открыть приложение банка. Отсканируйте код в нём.';

  @override
  String qrPayValidFor(String time) {
    return 'Код действует ещё $time';
  }

  @override
  String get qrPayWaiting => 'Ждём оплату…';

  @override
  String get qrPayCancel => 'Отменить заказ';

  @override
  String get qrPayExpiredTitle => 'Счёт истёк';

  @override
  String get qrPayExpiredBody =>
      'Этот QR-код больше не действует. Получите новый, чтобы оплатить заказ.';

  @override
  String get qrPayNewCode => 'Новый QR-код';

  @override
  String get qrPayByCard => 'Оплатить картой';

  @override
  String get qrPayFailedTitle => 'Не удалось получить QR-код';

  @override
  String get qrPayFailedBody =>
      'Банк не выставил счёт. Попробуйте ещё раз чуть позже.';

  @override
  String get qrPayToOrder => 'К заказу';

  @override
  String get payByQr => 'Оплатить мобильным платежом';

  @override
  String payByQrAmount(String total) {
    return 'Оплатить $total мобильным платежом';
  }

  @override
  String get summaryTitle => 'Итог';

  @override
  String placeOrderPay(String total) {
    return 'Оплатить $total';
  }

  @override
  String placeOrder(String total) {
    return 'Заказать · $total';
  }

  @override
  String minOrderNotice(String amount) {
    return 'Минимальная сумма заказа — $amount.';
  }

  @override
  String get retryPayment => 'Оплатить снова';

  @override
  String orderTitle(String code) {
    return 'Заказ #$code';
  }

  @override
  String get statusCreated => 'Заказ получен';

  @override
  String get statusPaid => 'Оплата подтверждена';

  @override
  String get statusAccepted => 'Принят кухней';

  @override
  String get statusInProgress => 'Готовим ваш заказ';

  @override
  String get statusReady => 'Готов к выдаче';

  @override
  String get statusReadyDelivery => 'Готов — ждём курьера';

  @override
  String get statusPickedUp => 'Заказ выдан';

  @override
  String get statusOutForDelivery => 'Курьер в пути';

  @override
  String get statusDelivered => 'Доставлен';

  @override
  String get statusCancelled => 'Отменён';

  @override
  String get statusExpired => 'Не состоялся';

  @override
  String get orderAwaitingAcceptance => 'Ждём подтверждения точки';

  @override
  String get orderPreorderAwaitingOpening =>
      'Точка подтвердит предзаказ, когда откроется';

  @override
  String get orderRunningLate => 'Немного задерживаемся';

  @override
  String orderNewEstimate(int minutes) {
    return 'Готовим · будет готово через $minutes мин';
  }

  @override
  String get orderExpiredNotAccepted =>
      'Точка не подтвердила заказ — деньги не списаны';

  @override
  String get orderExpiredNotAcceptedRefunded =>
      'Точка не подтвердила заказ — деньги вернутся на карту';

  @override
  String get orderExpiredPaymentNotCompleted =>
      'Оплата не завершилась — заказ отменён';

  @override
  String get orderCancelledByStore => 'Заведение отменило заказ';

  @override
  String get orderCancelledByCustomer => 'Вы отменили заказ';

  @override
  String get orderCancelledCardDeclined => 'Банк отклонил оплату картой';

  @override
  String get orderCancelledBadgeStore => 'Отменён заведением';

  @override
  String get orderCancelledBadgeCustomer => 'Отменён вами';

  @override
  String get orderCancelledBadgeCardDeclined => 'Карта отклонена';

  @override
  String get cancelReasonOutOfStock => 'Части позиций сейчас нет в наличии.';

  @override
  String get cancelReasonTooBusy => 'Заведение сейчас перегружено заказами.';

  @override
  String get cancelReasonClosing => 'Заведение закрывается.';

  @override
  String get cancelReasonOther => 'Заведение не может принять заказ.';

  @override
  String get cancelCardDeclinedHint =>
      'Оформите заказ ещё раз с другой картой.';

  @override
  String cancelStoreComment(String comment) {
    return 'Комментарий заведения: «$comment»';
  }

  @override
  String get cancelMoneyNotCharged => 'Деньги с карты не списывались.';

  @override
  String get cancelMoneyReleased =>
      'Деньги не списаны, блокировка на карте снята.';

  @override
  String get cancelMoneyRefunded => 'Деньги вернутся на карту.';

  @override
  String get cancelMoneyHoldPending =>
      'Блокировка на карте будет снята автоматически.';

  @override
  String get orderReviewTitle => 'Как вам заказ?';

  @override
  String get orderReviewHint => 'Отзыв увидит только команда takeAway';

  @override
  String orderReviewStar(int n) {
    return 'Оценка $n из 5';
  }

  @override
  String get orderReviewCommentHint => 'Комментарий (необязательно)';

  @override
  String get orderReviewSend => 'Отправить';

  @override
  String get orderReviewThanks => 'Спасибо за отзыв!';

  @override
  String orderReviewGiven(int n) {
    return 'Ваша оценка: $n из 5';
  }

  @override
  String get orderReviewFailed =>
      'Не удалось отправить отзыв. Попробуйте ещё раз.';

  @override
  String get statusUnknown => 'Обновляем…';

  @override
  String get stepReceived => 'Принят';

  @override
  String get stepPreparing => 'Готовим';

  @override
  String get stepReady => 'Готов';

  @override
  String get stepPickedUp => 'Выдан';

  @override
  String get stepOnTheWay => 'В пути';

  @override
  String get stepDelivered => 'Доставлен';

  @override
  String get stepAwaitingPayment => 'Ждём оплату';

  @override
  String get stepPayAtCounter => 'Оплата на месте';

  @override
  String get paymentStatePaid => 'Оплата прошла';

  @override
  String get paymentStateHeld => 'Спишем при принятии заказа';

  @override
  String get paymentStateHeldHint =>
      'Если точка не примет заказ, деньги с карты не спишутся.';

  @override
  String get paymentStatePending => 'Проверяем оплату';

  @override
  String get paymentStateFailed => 'Оплата не прошла';

  @override
  String get paymentStateRefunded => 'Деньги возвращены';

  @override
  String get paymentStateNotCharged => 'Деньги не списаны';

  @override
  String get paymentStateReleased => 'Блокировка снята';

  @override
  String get paymentStateRefundedToCard => 'Возвращено на карту';

  @override
  String get paymentStateReturnPending => 'Возврат в обработке';

  @override
  String get paymentStateAtCounter => 'Оплата на месте';

  @override
  String get paymentStateAwaiting => 'Ждём оплату';

  @override
  String get paymentStatePaidByQr => 'Оплачено мобильным платежом';

  @override
  String get paymentStatePaidByQrHint =>
      'Если заведение не примет заказ, деньги вернутся.';

  @override
  String get paymentStateAwaitingQr => 'Ждём мобильный платёж';

  @override
  String get paymentStateQrNotPaid => 'Мобильный платёж не прошёл';

  @override
  String get orderExpiredNotAcceptedRefundedQr =>
      'Точка не подтвердила заказ — деньги вернули';

  @override
  String get cancelMoneyRefundedQr =>
      'Деньги, оплаченные мобильным платежом, вернули.';

  @override
  String get cancelMoneyNotChargedQr => 'Деньги не списывались.';

  @override
  String get cancelMoneyReturnPendingQr => 'Деньги вернутся автоматически.';

  @override
  String get pickupCode => 'Ваш код';

  @override
  String get pickupCodeHint => 'Покажите его на выдаче';

  @override
  String get iAmHere => 'Я на месте';

  @override
  String get iAmHereSent => 'Бариста знает, что вы пришли';

  @override
  String get cancelOrder => 'Отменить заказ';

  @override
  String get cancelOrderTitle => 'Отменить заказ?';

  @override
  String get cancelOrderBody =>
      'Точка ещё не приняла заказ, деньги не списаны. Если сумма забронирована на карте, бронь снимется.';

  @override
  String get cancelOrderBodyQr =>
      'Точка ещё не приняла заказ. Деньги, оплаченные мобильным платежом, вернутся.';

  @override
  String get cancelByPhone =>
      'Заказ уже готовят — для отмены позвоните в точку';

  @override
  String get keepOrder => 'Оставить';

  @override
  String get reorder => 'Повторить заказ';

  @override
  String get reorderDone => 'Добавили в корзину';

  @override
  String get reorderPartial => 'Часть позиций сейчас недоступна';

  @override
  String get orderItems => 'Состав';

  @override
  String pickupAt(String time) {
    return 'Забрать в $time';
  }

  @override
  String deliveryAt(String time) {
    return 'Доставим к $time';
  }

  @override
  String get untilReady => 'до готовности';

  @override
  String get readyShort => 'Готово';

  @override
  String get liveUpdates => 'Онлайн';

  @override
  String get reconnecting => 'Переподключаемся…';

  @override
  String get orderLoadFailed => 'Не удалось загрузить заказ.';

  @override
  String get emailReceipt => 'Прислать чек на почту';

  @override
  String get receiptSent => 'Чек отправлен на почту';

  @override
  String yourOrderAt(String store) {
    return 'Ваш заказ в $store';
  }

  @override
  String hiName(String name) {
    return 'Привет, $name!';
  }

  @override
  String get ordersTitle => 'Мои заказы';

  @override
  String get ordersActive => 'Активные';

  @override
  String get ordersHistory => 'История';

  @override
  String get ordersEmptyActive => 'Нет активных заказов';

  @override
  String get ordersEmptyHistory => 'Заказов пока не было';

  @override
  String get ordersEmptyBody => 'Сделайте первый заказ — он появится здесь.';

  @override
  String get ordersSignIn => 'Войдите, чтобы видеть заказы';

  @override
  String activeOrderBanner(String code, String status) {
    return 'Заказ #$code · $status';
  }

  @override
  String get profileTitle => 'Профиль';

  @override
  String get profileGuestTitle => 'Войдите, чтобы получить всё';

  @override
  String get profileGuestBody =>
      'Сохраняйте карты, копите баллы и следите за заказом в реальном времени.';

  @override
  String get signIn => 'Войти';

  @override
  String get profilePersonal => 'Личные данные';

  @override
  String get profilePayment => 'Способы оплаты';

  @override
  String get profileGiftCards => 'Подарочные карты';

  @override
  String get profileLoyalty => 'Программа лояльности';

  @override
  String get profileReferrals => 'Пригласить друга';

  @override
  String get profileInbox => 'Уведомления';

  @override
  String get profileNotifications => 'Настройки уведомлений';

  @override
  String get profileLanguage => 'Язык';

  @override
  String get profileAbout => 'О приложении';

  @override
  String get profileFeedback => 'Обратная связь';

  @override
  String get feedbackIntro =>
      'Расскажите, что понравилось, что улучшить или что пошло не так. Каждое сообщение читает команда takeAway.';

  @override
  String get feedbackKindReview => 'Отзыв';

  @override
  String get feedbackKindSuggestion => 'Предложение';

  @override
  String get feedbackKindProblem => 'Проблема';

  @override
  String get feedbackMessageLabel => 'Сообщение';

  @override
  String get feedbackHintReview => 'Что понравилось, а что не очень?';

  @override
  String get feedbackHintSuggestion => 'Что добавить или улучшить?';

  @override
  String get feedbackHintProblem =>
      'Что случилось? Если это про заказ — укажите его номер.';

  @override
  String get feedbackMessageRequired => 'Напишите пару слов';

  @override
  String get feedbackContactLabel => 'Как с вами связаться (необязательно)';

  @override
  String get feedbackContactHint => 'Telegram, телефон или email';

  @override
  String get feedbackSend => 'Отправить';

  @override
  String get feedbackSentTitle => 'Спасибо!';

  @override
  String get feedbackSentBody =>
      'Сообщение у команды takeAway. Если вы оставили контакт, мы ответим.';

  @override
  String get feedbackDone => 'Готово';

  @override
  String get feedbackTooMany =>
      'Слишком много сообщений подряд. Попробуйте через час.';

  @override
  String get signOut => 'Выйти';

  @override
  String get signOutConfirm => 'Выйти из takeAway?';

  @override
  String get deleteAccount => 'Удалить аккаунт';

  @override
  String get deleteAccountTitle => 'Удалить аккаунт?';

  @override
  String get deleteAccountBody =>
      'Профиль, сохранённые карты, баллы лояльности, способы входа и личные данные будут удалены. История заказов останется у заведений только в обезличенном виде. Отменить удаление нельзя.';

  @override
  String get deleteAccountApple =>
      'Apple попросит подтвердить удаление, и takeAway перестанет использовать ваш Apple ID.';

  @override
  String get deleteAccountConfirm => 'Удалить навсегда';

  @override
  String get deleteAccountStaff =>
      'Аккаунты сотрудников удаляет администратор заведения.';

  @override
  String get deleteAccountAppleCancelled =>
      'Для удаления аккаунта нужно подтверждение через Apple.';

  @override
  String get accountDeleted => 'Аккаунт удалён';

  @override
  String appVersion(String version) {
    return 'Версия $version';
  }

  @override
  String get tierSilver => 'Серебро';

  @override
  String get tierGold => 'Золото';

  @override
  String get tierPlatinum => 'Платина';

  @override
  String get tierSignature => 'Сигнатур';

  @override
  String pointsCount(num count, String points) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$points балла',
      many: '$points баллов',
      few: '$points балла',
      one: '$points балл',
    );
    return '$_temp0';
  }

  @override
  String toNextTier(String points, String tier) {
    return 'Ещё $points до уровня «$tier»';
  }

  @override
  String get topTier => 'Максимальный уровень — спасибо, что вы с нами!';

  @override
  String get personalName => 'Имя';

  @override
  String get personalEmail => 'Email';

  @override
  String get personalPhone => 'Телефон';

  @override
  String get personalBirthday => 'Дата рождения';

  @override
  String get personalSaved => 'Сохранено';

  @override
  String get emailIsSignInMethod =>
      'Вы входите по коду на эту почту. Чтобы сменить адрес, сначала подключите Telegram, Google или Apple в «Способах входа».';

  @override
  String get nameRequired => 'Укажите имя';

  @override
  String get emailInvalid => 'Проверьте email';

  @override
  String get phoneInvalid => 'В международном формате, например +37377712345';

  @override
  String get inboxTitle => 'Уведомления';

  @override
  String get inboxReadAll => 'Прочитать все';

  @override
  String get inboxEmptyTitle => 'Пока пусто';

  @override
  String get inboxEmptyBody =>
      'Здесь появятся новости от заведений и takeAway.';

  @override
  String get inboxUnread => 'Не прочитано';

  @override
  String get inboxOpen => 'Открыть';

  @override
  String inboxOpenMenu(String name) {
    return 'Открыть меню $name';
  }

  @override
  String inboxShowPlaces(String name) {
    return 'Показать заведения $name';
  }

  @override
  String get inboxGone => 'Это уведомление больше недоступно.';

  @override
  String get notificationsTitle => 'Настройки уведомлений';

  @override
  String get notificationsSubtitle =>
      'Выберите, о чём сообщать. Настройки можно менять в любой момент.';

  @override
  String get notifOrderUpdates => 'Статусы заказов';

  @override
  String get notifOrderUpdatesHint => 'Когда заказ принят, готов или в пути.';

  @override
  String get notifPromotions => 'Акции';

  @override
  String get notifPromotionsHint =>
      'Скидки, новинки и бонусы программы лояльности.';

  @override
  String get pushBlocked =>
      'Уведомления для takeAway выключены в настройках системы.';

  @override
  String get openSettings => 'Открыть настройки';

  @override
  String get loyaltyTitle => 'Программа лояльности';

  @override
  String get loyaltyBalance => 'Баланс баллов';

  @override
  String get loyaltyActivity => 'Последние операции';

  @override
  String get loyaltyEmpty => 'Баллы появятся здесь после первого заказа.';

  @override
  String get loyaltyHowTitle => 'Как это работает';

  @override
  String get loyaltyHowBody =>
      'Баллы начисляются за каждый оплаченный заказ и списываются при оформлении. Чем больше заказов, тем выше уровень.';

  @override
  String get referralsTitle => 'Пригласить друга';

  @override
  String get referralsBody =>
      'Поделитесь кодом. Друг получит баллы за первый оплаченный заказ — и вы тоже.';

  @override
  String get referralsYourCode => 'Ваш код';

  @override
  String get referralsCopied => 'Код скопирован';

  @override
  String get referralsShare => 'Поделиться';

  @override
  String referralsShareText(String code, String url) {
    return 'Заказывай кофе заранее в takeAway и забирай без очереди. Введи мой код $code в первом заказе — и мы оба получим баллы. $url';
  }

  @override
  String get referralsSignups => 'Друзей пришло';

  @override
  String get referralsRewarded => 'Первых заказов';

  @override
  String get referralsPoints => 'Баллов получено';

  @override
  String get referralsApplyTitle => 'Есть код друга?';

  @override
  String get referralsApplyHint =>
      'Можно ввести один раз, до первого оплаченного заказа.';

  @override
  String referralsApplied(String code) {
    return 'Бонус активирован по коду $code';
  }

  @override
  String get referralsCodeHint => 'Код друга';

  @override
  String get giftCardsTitle => 'Подарочные карты';

  @override
  String get giftCardsEmpty =>
      'Вы ещё не применяли подарочные карты. Введите код при оформлении — он появится здесь.';

  @override
  String giftCardUsedOn(String code, String brand) {
    return 'Заказ #$code · $brand';
  }

  @override
  String get paymentMethodsTitle => 'Способы оплаты';

  @override
  String get paymentMethodsSubtitle =>
      'Привяжите карту один раз и платите в одно касание. Полный номер карты мы не видим и не храним.';

  @override
  String get paymentMethodsUnavailable =>
      'Оплата картой пока не подключена. Заказ можно оплатить на месте.';

  @override
  String get paymentMethodsEmpty => 'Карт пока нет';

  @override
  String get cardDefault => 'Основная';

  @override
  String get cardMakeDefault => 'Сделать основной';

  @override
  String get cardRemoveTitle => 'Удалить карту?';

  @override
  String get cardInactive => 'Заблокирована банком';

  @override
  String get cardFallbackTitle => 'Карта';

  @override
  String get cardAddTitle => 'Привязать карту';

  @override
  String get cardIssuer => 'Банк-эмитент';

  @override
  String get cardLast4 => 'Последние 4 цифры карты';

  @override
  String get cardPhone => 'Телефон, привязанный к карте';

  @override
  String get cardPhoneHint => 'например, 77712345';

  @override
  String get cardLabel => 'Название карты (необязательно)';

  @override
  String get cardPrivacy =>
      'Полный номер карты не передаётся и не хранится. Банк пришлёт одноразовый код по SMS.';

  @override
  String get cardSendCode => 'Получить код';

  @override
  String get cardCodeTitle => 'Введите код';

  @override
  String cardCodeSent(String phone) {
    return 'Мы отправили одноразовый код на номер $phone.';
  }

  @override
  String get cardStartOver => 'Ввести данные заново';

  @override
  String get cardAdded => 'Карта привязана';

  @override
  String get cardRefresh => 'Проверить в банке';

  @override
  String get languageTitle => 'Язык';

  @override
  String get languageSystem => 'Как в системе';

  @override
  String get languageEnglish => 'English';

  @override
  String get languageRussian => 'Русский';

  @override
  String get aboutBody =>
      'takeAway — предзаказ кофе и еды. Выбирайте, оплачивайте и забирайте без очереди.';

  @override
  String get aboutPrivacy => 'Политика конфиденциальности';

  @override
  String get aboutTerms => 'Условия использования';

  @override
  String get aboutSupport => 'Поддержка';

  @override
  String get locationDenied =>
      'Доступ к геолокации выключен. Разрешите его в настройках, чтобы видеть точки рядом.';

  @override
  String get locationServiceOff => 'Службы геолокации выключены.';

  @override
  String get greetingMorning => 'Доброе утро';

  @override
  String get greetingAfternoon => 'Добрый день';

  @override
  String get greetingEvening => 'Добрый вечер';

  @override
  String greetingWithName(String greeting, String name) {
    return '$greeting, $name';
  }

  @override
  String get pickupPoint => 'Точка самовывоза';

  @override
  String get quickAdd => 'В корзину';

  @override
  String cartBarLabel(int count, String time) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count позиции',
      many: '$count позиций',
      few: '$count позиции',
      one: '$count позиция',
    );
    return '$_temp0 · готово к $time';
  }

  @override
  String get liveOrder => 'Текущий заказ';

  @override
  String get categoriesAll => 'Все';

  @override
  String get copy => 'Копировать';

  @override
  String get menuNoStoreTitle => 'Сначала выберите точку';

  @override
  String get menuNoStoreBody =>
      'Где заберёте заказ? Покажем меню этой точки и через сколько всё будет готово.';

  @override
  String get pickStore => 'Выбрать точку';

  @override
  String get storeClosedTitle => 'Точка закрыта';

  @override
  String get storeClosedBody =>
      'Сейчас она не принимает заказы. Выберите другую точку или загляните позже.';

  @override
  String hoursToday(String hours) {
    return 'Сегодня: $hours';
  }

  @override
  String hoursTomorrow(String hours) {
    return 'Завтра: $hours';
  }

  @override
  String get pickAnotherStore => 'Выбрать другую точку';

  @override
  String get storeClosedNow => 'Сейчас закрыто';

  @override
  String get storeClosedNoOrders =>
      'Точка сейчас закрыта и не принимает заказы.';

  @override
  String get storeClosedCheckout =>
      'Точка сейчас закрыта — заказ оформить нельзя. Выберите другую точку или загляните позже.';

  @override
  String get orderReadyHeadline => 'Ваш заказ готов';

  @override
  String get orderReadySlogan =>
      'Вы простояли в очереди 0 минут. Наслаждайтесь!';

  @override
  String get orderPickedUpSlogan =>
      'Ни минуты в очереди — так и задумано. Хорошего дня!';

  @override
  String get notificationsDenied =>
      'Уведомления выключены в настройках телефона.';

  @override
  String get storesRadius500 => '500 м';

  @override
  String get storesRadius1km => '1 км';

  @override
  String get storesRadiusAll => 'Все';

  @override
  String get storesKindAll => 'Все';

  @override
  String get storesKindCoffee => 'Кофе';

  @override
  String get storesKindFood => 'Еда';

  @override
  String get storesLegendLabel => 'Цвет точки на карте';

  @override
  String get storesLegendOpen => 'Открыта';

  @override
  String get storesLegendBusy => 'Загружена';

  @override
  String get storesLegendClosed => 'Закрыта';

  @override
  String storesNearbyEmpty(String radius) {
    return 'В радиусе $radius ничего нет';
  }

  @override
  String storesShowRadius(String radius) {
    return 'Показать $radius';
  }

  @override
  String get storesShowAll => 'Показать все точки';

  @override
  String get locationUnavailable =>
      'Не получилось определить, где вы. Попробуйте ещё раз чуть позже.';

  @override
  String get productNoteFood => 'Комментарий к заказу';

  @override
  String get productNoteFoodHint => 'Например: разогреть, без соуса…';

  @override
  String get productRequired => 'обязательно';

  @override
  String get productPairsWith => 'К этому напитку';

  @override
  String get cartUpsellTitle => 'Добавить к напитку?';

  @override
  String get upsellTogether => 'Часто берут вместе';

  @override
  String get errCartEmpty => 'Корзина пуста';

  @override
  String get errStoreNotTakingOrders => 'Эта точка сейчас не принимает заказы';

  @override
  String get errStoreClosedAtTime =>
      'В это время точка закрыта — выберите другое время';

  @override
  String get errPickupSlotFull =>
      'Это время только что заняли — выберите другое';

  @override
  String get errAsapUnavailable =>
      'На сейчас заказ уже не принять — выберите, к какому времени приготовить';

  @override
  String errPickupTimeOutOfRange(int minMinutes, int maxHours) {
    return 'Ко времени можно заказать не раньше чем через $minMinutes мин и не позже чем через $maxHours ч';
  }

  @override
  String errItemsUnavailable(String items) {
    return 'Сейчас нет в наличии: $items';
  }

  @override
  String get errItemsUnavailableGeneric => 'Часть позиций сейчас нет в наличии';

  @override
  String errBelowMinOrder(String amount) {
    return 'Минимальная сумма заказа — $amount';
  }

  @override
  String get errBelowMinOrderGeneric => 'Сумма заказа меньше минимальной';

  @override
  String get errDeliveryUnavailable => 'Доставка сейчас недоступна';

  @override
  String get errDeliveryAddressRequired => 'Укажите адрес доставки';

  @override
  String get errDeliveryOutOfRange => 'Этот адрес вне зоны доставки';

  @override
  String get errPromoUnknown => 'Такого промокода нет';

  @override
  String get errPromoInactive => 'Промокод сейчас не действует';

  @override
  String get errPromoNotStarted => 'Промокод ещё не начал действовать';

  @override
  String get errPromoExpired => 'Срок действия промокода истёк';

  @override
  String errPromoMinOrder(String amount) {
    return 'Промокод действует при заказе от $amount';
  }

  @override
  String get errPromoMinOrderGeneric =>
      'Для этого промокода сумма заказа слишком мала';

  @override
  String get errPromoLimitReached => 'Промокод закончился';

  @override
  String get errPromoAlreadyUsed => 'Вы уже воспользовались этим промокодом';

  @override
  String get errPromoNotEligible => 'Этот промокод вам недоступен';

  @override
  String get errPromoNotHere => 'Акция не действует в этом заведении';

  @override
  String get errGiftCardUnknown => 'Такой подарочной карты нет';

  @override
  String get errGiftCardOtherBrand => 'Эта карта не действует в этом заведении';

  @override
  String get errGiftCardCurrency =>
      'Карта в другой валюте — здесь её не применить';

  @override
  String get errGiftCardExpired => 'Срок действия карты истёк';

  @override
  String get errGiftCardUsedUp => 'На карте не осталось денег';

  @override
  String get errGiftCardCancelled => 'Карта аннулирована';

  @override
  String get errGiftCardBalanceChanged =>
      'Баланс подарочной карты только что изменился — проверьте карту и попробуйте снова';

  @override
  String get errTooManyUnpaidOrders =>
      'У вас уже есть неоплаченные заказы — оплатите или отмените один из них, чтобы оформить новый';

  @override
  String get errOnlinePaymentUnavailable =>
      'Онлайн-оплата в этой кофейне недоступна — оплатите на месте';

  @override
  String get errQrCurrencyUnsupported =>
      'В этом заведении нельзя оплатить мобильным платежом';

  @override
  String get errOrderNotPayable => 'Этот заказ уже нельзя оплатить';

  @override
  String get errQrBankUnavailable =>
      'Банк не отвечает. Попробуйте ещё раз через минуту.';

  @override
  String get standTitle => 'Сервер';

  @override
  String get standHint =>
      'Для проверки приложения. На тестовом сервере заказы и оплаты не настоящие. После смены сервера нужно войти заново.';

  @override
  String get standProd => 'Прод';

  @override
  String get standTest => 'Тест';

  @override
  String get standLocal => 'Локальный';

  @override
  String standBadge(String stand, String host) {
    return 'Сервер «$stand» · $host';
  }

  @override
  String get optionUnavailable => 'Нет в наличии';

  @override
  String optionPickRange(int min, int max) {
    return 'от $min до $max';
  }

  @override
  String optionIncluded(int count) {
    return '$count в цене';
  }

  @override
  String optionPerUnit(String price) {
    return '$price за шт.';
  }

  @override
  String get optionNotChosen => 'не выбрано';

  @override
  String optionsChoose(String groups) {
    return 'Выберите: $groups';
  }

  @override
  String optionsOutOfStock(String options) {
    return 'Нет в наличии: $options';
  }

  @override
  String get optionsCheck => 'Проверьте выбор';

  @override
  String get errOptionsRequired => 'Выберите варианты на странице позиции';

  @override
  String get errOptionsUnavailable =>
      'Что-то из выбранного только что закончилось — выберите другое';

  @override
  String get errOptionsTooFew => 'Выберите всё, что нужно для этой позиции';

  @override
  String get errOptionsTooMany => 'Слишком много добавок — уберите лишнее';

  @override
  String get errOptionsChanged =>
      'Меню изменилось — откройте позицию и выберите заново';
}
