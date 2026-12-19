// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appName => 'takeAway';

  @override
  String get tagline => 'Pre-order. Skip the queue. Pick it up.';

  @override
  String get retry => 'Try again';

  @override
  String get cancel => 'Cancel';

  @override
  String get confirm => 'Confirm';

  @override
  String get save => 'Save';

  @override
  String get apply => 'Apply';

  @override
  String get remove => 'Remove';

  @override
  String get close => 'Close';

  @override
  String get done => 'Done';

  @override
  String get continueLabel => 'Continue';

  @override
  String get undo => 'Undo';

  @override
  String get loading => 'Loading…';

  @override
  String get genericError => 'Something went wrong. Please try again.';

  @override
  String get networkError =>
      'No connection. Check your internet and try again.';

  @override
  String get sessionExpired =>
      'Your session has expired. Please sign in again.';

  @override
  String get subtotal => 'Subtotal';

  @override
  String get total => 'Total';

  @override
  String get tax => 'Tax';

  @override
  String get taxIncluded => 'Incl. tax';

  @override
  String get deliveryFee => 'Delivery';

  @override
  String get soldOut => 'Sold out';

  @override
  String priceFrom(String price) {
    return 'from $price';
  }

  @override
  String minutes(int count) {
    return '$count min';
  }

  @override
  String readyInMinutes(int count) {
    return 'Ready in ~$count min';
  }

  @override
  String readyBy(String time) {
    return 'Ready by $time';
  }

  @override
  String get timeJustNow => 'Just now';

  @override
  String timeMinutesAgo(int count) {
    return '$count min ago';
  }

  @override
  String timeHoursAgo(int count) {
    return '$count h ago';
  }

  @override
  String get timeYesterday => 'Yesterday';

  @override
  String itemsCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count items',
      one: '1 item',
    );
    return '$_temp0';
  }

  @override
  String get navMenu => 'Menu';

  @override
  String get navStores => 'Stores';

  @override
  String get navOrders => 'Orders';

  @override
  String get navProfile => 'Profile';

  @override
  String get onboardingTitle1 => 'Order ahead';

  @override
  String get onboardingBody1 =>
      'Choose your coffee or lunch in a couple of taps, wherever you are.';

  @override
  String get onboardingTitle2 => 'Timed to your arrival';

  @override
  String get onboardingBody2 =>
      'Pick ASAP or a time slot. The kitchen starts so it is fresh when you walk in.';

  @override
  String get onboardingTitle3 => 'Skip the queue';

  @override
  String get onboardingBody3 =>
      'Show your 4-digit code at the counter and grab your order. No waiting.';

  @override
  String get onboardingNext => 'Next';

  @override
  String get onboardingStart => 'Get started';

  @override
  String get onboardingSkip => 'Skip';

  @override
  String get signInTitle => 'Sign in to order';

  @override
  String get signInSubtitle =>
      'Your orders, points and cards stay with you on every device.';

  @override
  String get continueWithTelegram => 'Continue with Telegram';

  @override
  String get continueWithGoogle => 'Continue with Google';

  @override
  String get continueWithApple => 'Continue with Apple';

  @override
  String get devSignIn => 'Developer sign-in';

  @override
  String get signingIn => 'Signing in…';

  @override
  String signInAgreement(String terms, String privacy) {
    return 'By continuing you agree to the $terms and $privacy.';
  }

  @override
  String get signInAgreementTerms => 'Terms of Service';

  @override
  String get signInAgreementPrivacy => 'Privacy Policy';

  @override
  String get signInUnavailable =>
      'No sign-in method is configured for this build.';

  @override
  String get signInFailed => 'Could not sign in. Please try again.';

  @override
  String get emailSignIn => 'Continue with email';

  @override
  String get emailSignInOtherMethods => 'Other ways to sign in';

  @override
  String get emailSignInEmailLabel => 'Email';

  @override
  String get emailSignInEmailHint => 'you@example.com';

  @override
  String get emailSignInGetCode => 'Get a code';

  @override
  String emailSignInSentTo(String email) {
    return 'We sent a code to $email. It is valid for 10 minutes.';
  }

  @override
  String emailSignInAlreadySent(String email) {
    return 'A code was already sent to $email — check your inbox.';
  }

  @override
  String get emailSignInCodeLabel => 'Code from the email';

  @override
  String get emailSignInResend => 'Send the code again';

  @override
  String emailSignInResendIn(int seconds) {
    return 'Send again in $seconds s';
  }

  @override
  String get emailSignInChangeEmail => 'Change email';

  @override
  String get emailSignInInvalidEmail =>
      'Check the address — it needs an @ and a domain, like ivan@mail.ru.';

  @override
  String emailCodeInvalid(int left) {
    return 'Wrong code. Attempts left: $left.';
  }

  @override
  String get emailCodeExpired =>
      'The code has expired or was already used. Ask for a new one.';

  @override
  String get emailCodeTooManyAttempts =>
      'Too many wrong attempts — this code no longer works. Ask for a new one.';

  @override
  String emailCodeLimit(int minutes) {
    return 'Too many codes were sent to this address. Try again in $minutes min.';
  }

  @override
  String get emailCodeNotSent =>
      'We could not send the email. Try again in a few minutes.';

  @override
  String get emailSignInUnavailable =>
      'Sign-in with email is unavailable right now. Choose another way.';

  @override
  String get emailSignInStaffAccount =>
      'This address belongs to a staff account. Sign in with your password in the business cabinet.';

  @override
  String get emailSignInTooManyRequests =>
      'Too many attempts in a row. Wait a minute and try again.';

  @override
  String get signInMethodsTitle => 'Sign-in methods';

  @override
  String get signInMethodsSubtitle =>
      'Connect Telegram, Google and Apple to one profile, and your orders and points stay with you whichever way you sign in.';

  @override
  String get signInMethodLinked => 'Connected';

  @override
  String get signInMethodNotLinked => 'Not connected';

  @override
  String get signInMethodLink => 'Connect';

  @override
  String get signInMethodUnlink => 'Disconnect';

  @override
  String signInMethodUnlinkConfirm(String provider) {
    return 'Disconnect $provider?';
  }

  @override
  String signInMethodUnlinkHint(String provider) {
    return 'You will no longer be able to sign in with $provider.';
  }

  @override
  String get signInMethodSwitched =>
      'That account already had orders, so you are now in that profile.';

  @override
  String get signInMethodIosOnly => 'On iPhone';

  @override
  String get signInMethodEmail => 'Email';

  @override
  String signInMethodEmailHint(String email) {
    return 'Sign-in codes go to $email';
  }

  @override
  String get telegramSignInFailed =>
      'Telegram didn\'t confirm the sign-in. Please try again.';

  @override
  String get storesTitle => 'Stores';

  @override
  String get storesSearchHint => 'Search by name or address';

  @override
  String get storesFilterAll => 'All';

  @override
  String get storesFilterOpen => 'Open now';

  @override
  String get storesNearMe => 'Near me';

  @override
  String get storesEmpty => 'No stores match your search.';

  @override
  String get storesLoadFailed => 'Could not load stores.';

  @override
  String get storeStatusOpen => 'Open';

  @override
  String get storeStatusBusy => 'Busy';

  @override
  String get storeStatusClosed => 'Closed';

  @override
  String get storeStatusNotWorking => 'Not working';

  @override
  String storeOpensAt(String time) {
    return 'Closed now · opens at $time · order ahead';
  }

  @override
  String storeOpensTomorrowAt(String time) {
    return 'Closed now · opens tomorrow at $time · order ahead';
  }

  @override
  String storeOpensOnAt(String date, String time) {
    return 'Closed now · opens $date at $time · order ahead';
  }

  @override
  String get storeClosedPreorder => 'Closed now · order ahead';

  @override
  String get storeQueueFullPreorder => 'Long queue — order ahead only';

  @override
  String storePausedPreorder(String time) {
    return 'Short break until $time · order ahead';
  }

  @override
  String get storeClosingSoonPreorder => 'Closing soon — order ahead only';

  @override
  String storeOpenUntil(String time) {
    return 'until $time';
  }

  @override
  String get orderHere => 'Order here';

  @override
  String distanceAway(String distance) {
    return '$distance away';
  }

  @override
  String etaChip(int count) {
    return '~$count min';
  }

  @override
  String get chooseStoreTitle => 'Where are you picking up?';

  @override
  String get chooseStoreSubtitle =>
      'Choose a store that is taking orders now and we will show its menu and how soon your order can be ready.';

  @override
  String get storesInactiveTitle => 'Not taking orders right now';

  @override
  String get storesNoneActive =>
      'No store is taking orders right now. Check back a little later.';

  @override
  String get storeBusyBanner =>
      'The kitchen is busy — orders take a little longer.';

  @override
  String get openingHours => 'Opening hours';

  @override
  String get closedAllDay => 'Closed';

  @override
  String get buildRoute => 'Build route';

  @override
  String get callStore => 'Call the store';

  @override
  String get menuSearchHint => 'Search the menu';

  @override
  String get menuEmpty => 'The menu is empty for now.';

  @override
  String menuNoResults(String query) {
    return 'Nothing found for “$query”';
  }

  @override
  String get menuLoadFailed => 'Could not load the menu.';

  @override
  String get changeStore => 'Change';

  @override
  String addedToCart(String name) {
    return '$name added';
  }

  @override
  String get viewCart => 'View';

  @override
  String get offlineMenu => 'Offline — showing the last saved menu';

  @override
  String productAddonLimit(int max) {
    return 'up to $max';
  }

  @override
  String get productNote => 'Note for the barista';

  @override
  String get productNoteHint => 'Extra hot, less foam…';

  @override
  String productAdd(String price) {
    return 'Add · $price';
  }

  @override
  String productCalories(int kcal) {
    return '$kcal kcal';
  }

  @override
  String productNutrition(String p, String f, String c) {
    return 'Protein $p g · Fat $f g · Carbs $c g';
  }

  @override
  String get productNoStore => 'Choose a store to order this.';

  @override
  String get productLoadFailed => 'Could not load this item.';

  @override
  String get productGone => 'This item is not on the menu right now.';

  @override
  String get cartTitle => 'Your order';

  @override
  String get cartEmptyTitle => 'Your cart is empty';

  @override
  String get cartEmptyBody => 'Add something tasty from the menu.';

  @override
  String get browseMenu => 'Browse the menu';

  @override
  String cartCheckout(String price) {
    return 'Checkout · $price';
  }

  @override
  String get cartClear => 'Clear cart';

  @override
  String get cartClearConfirm => 'Remove everything from your cart?';

  @override
  String cartItemRemoved(String name) {
    return '$name removed';
  }

  @override
  String get cartLoadFailed => 'Could not load your cart.';

  @override
  String get checkoutTitle => 'Checkout';

  @override
  String get checkoutWhen => 'When';

  @override
  String get pickupAsap => 'As soon as possible';

  @override
  String get pickupLater => 'Later';

  @override
  String get pickupLaterHint => 'Choose a time';

  @override
  String get noSlots => 'No free windows in the next 24 hours. Try ASAP.';

  @override
  String get noSlotsClosed => 'No free windows in the next 24 hours.';

  @override
  String get slotsHint => 'Only windows this store can still keep up with.';

  @override
  String asapBlockedOpensAt(String time) {
    return 'The store opens at $time — pick a time for your order.';
  }

  @override
  String asapBlockedOpensTomorrowAt(String time) {
    return 'The store opens tomorrow at $time — pick a time for your order.';
  }

  @override
  String asapBlockedOpensOnAt(String date, String time) {
    return 'The store opens $date at $time — pick a time for your order.';
  }

  @override
  String get asapBlockedShiftClosed =>
      'The store has not started work yet — pick a time for your order.';

  @override
  String get asapBlockedQueueFull =>
      'There is a long queue right now — pick a time for your order.';

  @override
  String asapBlockedPausedUntil(String time) {
    return 'The store is on a short break until $time — pick a time for your order.';
  }

  @override
  String get asapBlockedPaused =>
      'The store is on a short break — pick a time for your order.';

  @override
  String asapBlockedClosingSoonAt(String time) {
    return 'The store closes at $time — there is no time left to make an order for now. Pick a time.';
  }

  @override
  String get asapBlockedClosingSoon =>
      'The store closes soon — there is no time left to make an order for now. Pick a time.';

  @override
  String get asapBlockedClosed =>
      'The store is closed right now — pick a time for your order.';

  @override
  String get slotDayToday => 'Today';

  @override
  String get slotDayTomorrow => 'Tomorrow';

  @override
  String timeTomorrow(String time) {
    return '$time tomorrow';
  }

  @override
  String get fulfillmentPickup => 'Pickup';

  @override
  String get fulfillmentDelivery => 'Delivery';

  @override
  String get deliveryAddress => 'Address';

  @override
  String get deliveryAddressHint => 'Street, house, apartment';

  @override
  String get deliveryCity => 'City';

  @override
  String get deliveryNotes => 'Notes for the rider';

  @override
  String get deliveryNotesHint => 'Entrance, floor, door code';

  @override
  String get deliveryUseLocation => 'Use my location';

  @override
  String get deliveryOutside => 'This address is outside the delivery area.';

  @override
  String deliveryDistance(String distance) {
    return '≈ $distance from the store';
  }

  @override
  String get deliveryAddressRequired => 'Enter the delivery address and city.';

  @override
  String get contactTitle => 'Contact';

  @override
  String get contactName => 'Name on the order';

  @override
  String get contactPhone => 'Phone';

  @override
  String get orderNotes => 'Note for the barista';

  @override
  String get discountsTitle => 'Discounts';

  @override
  String get promoCode => 'Promo code';

  @override
  String promoApplied(String amount) {
    return 'Saving $amount';
  }

  @override
  String promoPoints(String multiplier) {
    return '$multiplier× points on this order';
  }

  @override
  String get promoInvalid => 'This code is not valid.';

  @override
  String get promoRemove => 'Remove';

  @override
  String welcomeBonusTitle(int percent) {
    return 'Welcome bonus −$percent%';
  }

  @override
  String takeawayPromoLabel(int percent) {
    return 'takeAway promo −$percent%';
  }

  @override
  String get bonusesTitle => 'My bonuses';

  @override
  String bonusAnyVenueUntil(String date) {
    return 'On an order at any venue · until $date';
  }

  @override
  String get pointsNotWithPromo =>
      'Points can\'t be combined with a promo code';

  @override
  String get pointsRemovedForPromo =>
      'Points removed: they can\'t be combined with a promo code';

  @override
  String get giftCard => 'Gift card';

  @override
  String giftCardApplied(String amount) {
    return '$amount covered by the gift card';
  }

  @override
  String get payWithPoints => 'Pay with points';

  @override
  String pointsAvailable(String points) {
    return '$points available';
  }

  @override
  String pointsApplied(String points, String amount) {
    return '$points used · $amount off';
  }

  @override
  String pointsTooFew(String min) {
    return 'At least $min, and no more than the order is worth.';
  }

  @override
  String get pointsAmount => 'Points to use';

  @override
  String pointsAmountMax(String points) {
    return 'Up to $points';
  }

  @override
  String get pointsDiscount => 'Points';

  @override
  String promoDiscount(String code) {
    return 'Promo $code';
  }

  @override
  String get paymentTitle => 'Payment';

  @override
  String get cardPaymentsUnavailable =>
      'Card payments are unavailable right now, so the order can\'t be placed. Please try again a bit later.';

  @override
  String get addCardToOrder =>
      'Orders are paid by card. Add a card to place your order.';

  @override
  String get addCard => 'Add a card';

  @override
  String get holdHint =>
      'Your card is charged only once the store accepts your order.';

  @override
  String get webPaymentHint =>
      'You pay by card on the bank\'s secure page. The amount is held now and charged when the store accepts your order.';

  @override
  String get webPaymentNotOpened =>
      'Couldn\'t open the payment page. Tap \"Pay\" to try again.';

  @override
  String get webPaymentFailed =>
      'The payment did not go through. You can try again.';

  @override
  String get payMethodCard => 'By card';

  @override
  String get payMethodQr => 'Mobile payment';

  @override
  String get payMethodQrSubtitle => 'Agroprombank\'s app';

  @override
  String get qrPaymentHint =>
      'We\'ll show a QR code to pay in Agroprombank\'s app. If the store does not accept the order, the money is returned.';

  @override
  String get payAtCounterNotice =>
      'Pay at the store. Your order goes straight to the coffee shop — pay when you pick it up.';

  @override
  String get qrPayTitle => 'Mobile payment';

  @override
  String get qrPayToPay => 'To pay';

  @override
  String get qrPayScanHint =>
      'Scan the code in Agroprombank\'s app («Оплата по QR» section)';

  @override
  String get qrPayOtherDevice => 'You can also scan it from another device.';

  @override
  String get qrPayReturnHint =>
      'After paying in the bank app, return to takeAway — your order will update automatically.';

  @override
  String get qrPayOpenBankApp => 'Open the bank app';

  @override
  String get qrPayBankAppNotOpened =>
      'Couldn\'t open the bank app. Scan the code in it instead.';

  @override
  String qrPayValidFor(String time) {
    return 'The code is valid for $time';
  }

  @override
  String get qrPayWaiting => 'Waiting for the payment…';

  @override
  String get qrPayCancel => 'Cancel order';

  @override
  String get qrPayExpiredTitle => 'The invoice has expired';

  @override
  String get qrPayExpiredBody =>
      'This QR code no longer works. Get a new one to pay for the order.';

  @override
  String get qrPayNewCode => 'New QR code';

  @override
  String get qrPayByCard => 'Pay by card';

  @override
  String get qrPayFailedTitle => 'Couldn\'t get a QR code';

  @override
  String get qrPayFailedBody =>
      'The bank did not issue the invoice. Try again in a moment.';

  @override
  String get qrPayToOrder => 'Back to the order';

  @override
  String get payByQr => 'Pay by mobile payment';

  @override
  String payByQrAmount(String total) {
    return 'Pay $total by mobile payment';
  }

  @override
  String get summaryTitle => 'Summary';

  @override
  String placeOrderPay(String total) {
    return 'Pay $total';
  }

  @override
  String placeOrder(String total) {
    return 'Place order · $total';
  }

  @override
  String minOrderNotice(String amount) {
    return 'Minimum order is $amount.';
  }

  @override
  String get retryPayment => 'Retry payment';

  @override
  String orderTitle(String code) {
    return 'Order #$code';
  }

  @override
  String get statusCreated => 'Order received';

  @override
  String get statusPaid => 'Payment confirmed';

  @override
  String get statusAccepted => 'Accepted by the kitchen';

  @override
  String get statusInProgress => 'Preparing your order';

  @override
  String get statusReady => 'Ready for pickup';

  @override
  String get statusReadyDelivery => 'Ready — waiting for the rider';

  @override
  String get statusPickedUp => 'Order picked up';

  @override
  String get statusOutForDelivery => 'On the way';

  @override
  String get statusDelivered => 'Delivered';

  @override
  String get statusCancelled => 'Cancelled';

  @override
  String get statusExpired => 'Did not go through';

  @override
  String get orderAwaitingAcceptance => 'Waiting for the store to confirm';

  @override
  String get orderPreorderAwaitingOpening =>
      'The store will confirm your pre-order when it opens';

  @override
  String get orderRunningLate => 'Running a little late';

  @override
  String orderNewEstimate(int minutes) {
    return 'Cooking · ready in $minutes min';
  }

  @override
  String get orderExpiredNotAccepted =>
      'The store did not confirm the order — you were not charged';

  @override
  String get orderExpiredNotAcceptedRefunded =>
      'The store did not confirm the order — the money is on its way back';

  @override
  String get orderExpiredPaymentNotCompleted =>
      'The payment did not go through — the order is cancelled';

  @override
  String get orderCancelledByStore => 'The store cancelled your order';

  @override
  String get orderCancelledByCustomer => 'You cancelled this order';

  @override
  String get orderCancelledCardDeclined => 'The bank declined your card';

  @override
  String get orderCancelledBadgeStore => 'Cancelled by the store';

  @override
  String get orderCancelledBadgeCustomer => 'Cancelled by you';

  @override
  String get orderCancelledBadgeCardDeclined => 'Card declined';

  @override
  String get cancelReasonOutOfStock => 'Some items are out of stock.';

  @override
  String get cancelReasonTooBusy => 'The store is too busy right now.';

  @override
  String get cancelReasonClosing => 'The store is closing.';

  @override
  String get cancelReasonOther => 'The store cannot take the order.';

  @override
  String get cancelCardDeclinedHint => 'Please order again with another card.';

  @override
  String cancelStoreComment(String comment) {
    return 'Note from the store: “$comment”';
  }

  @override
  String get cancelMoneyNotCharged => 'Your card was not charged.';

  @override
  String get cancelMoneyReleased =>
      'You were not charged and the card hold is released.';

  @override
  String get cancelMoneyRefunded =>
      'The money is on its way back to your card.';

  @override
  String get cancelMoneyHoldPending =>
      'The card hold will be released automatically.';

  @override
  String get orderReviewTitle => 'How was your order?';

  @override
  String get orderReviewHint => 'Only the takeAway team will see it';

  @override
  String orderReviewStar(int n) {
    return 'Rate $n out of 5';
  }

  @override
  String get orderReviewCommentHint => 'Comment (optional)';

  @override
  String get orderReviewSend => 'Send';

  @override
  String get orderReviewThanks => 'Thanks for your review!';

  @override
  String orderReviewGiven(int n) {
    return 'Your rating: $n out of 5';
  }

  @override
  String get orderReviewFailed =>
      'Couldn\'t send your review. Please try again.';

  @override
  String get statusUnknown => 'Updating…';

  @override
  String get stepReceived => 'Received';

  @override
  String get stepPreparing => 'Preparing';

  @override
  String get stepReady => 'Ready';

  @override
  String get stepPickedUp => 'Picked up';

  @override
  String get stepOnTheWay => 'On the way';

  @override
  String get stepDelivered => 'Delivered';

  @override
  String get stepAwaitingPayment => 'Awaiting payment';

  @override
  String get stepPayAtCounter => 'Pay at the store';

  @override
  String get paymentStatePaid => 'Payment went through';

  @override
  String get paymentStateHeld => 'Charged when the store accepts';

  @override
  String get paymentStateHeldHint =>
      'If the store does not accept the order, your card is not charged.';

  @override
  String get paymentStatePending => 'Checking your payment';

  @override
  String get paymentStateFailed => 'Payment did not go through';

  @override
  String get paymentStateRefunded => 'Money returned';

  @override
  String get paymentStateNotCharged => 'You were not charged';

  @override
  String get paymentStateReleased => 'Card hold released';

  @override
  String get paymentStateRefundedToCard => 'Refunded to your card';

  @override
  String get paymentStateReturnPending => 'Refund in progress';

  @override
  String get paymentStateAtCounter => 'Paying at the counter';

  @override
  String get paymentStateAwaiting => 'Awaiting payment';

  @override
  String get paymentStatePaidByQr => 'Paid by mobile payment';

  @override
  String get paymentStatePaidByQrHint =>
      'If the store does not accept the order, the money is returned.';

  @override
  String get paymentStateAwaitingQr => 'Waiting for the mobile payment';

  @override
  String get paymentStateQrNotPaid => 'The mobile payment did not go through';

  @override
  String get orderExpiredNotAcceptedRefundedQr =>
      'The store did not confirm the order — the money has been returned';

  @override
  String get cancelMoneyRefundedQr =>
      'The money paid by mobile payment has been returned.';

  @override
  String get cancelMoneyNotChargedQr => 'No money was taken.';

  @override
  String get cancelMoneyReturnPendingQr =>
      'The money will be returned automatically.';

  @override
  String get pickupCode => 'Your code';

  @override
  String get pickupCodeHint => 'Show it at the counter';

  @override
  String get iAmHere => 'I\'m here';

  @override
  String get iAmHereSent => 'The barista knows you are here';

  @override
  String get cancelOrder => 'Cancel order';

  @override
  String get cancelOrderTitle => 'Cancel this order?';

  @override
  String get cancelOrderBody =>
      'The store has not accepted it yet, so nothing was charged. If an amount is held on your card, the hold is released.';

  @override
  String get cancelOrderBodyQr =>
      'The store has not accepted it yet. The money paid by mobile payment will be returned.';

  @override
  String get cancelByPhone =>
      'Your order is already being made — call the store to cancel it';

  @override
  String get keepOrder => 'Keep it';

  @override
  String get reorder => 'Order again';

  @override
  String get reorderDone => 'Added to your cart';

  @override
  String get reorderPartial => 'Some items are no longer available';

  @override
  String get orderItems => 'Items';

  @override
  String pickupAt(String time) {
    return 'Pickup at $time';
  }

  @override
  String deliveryAt(String time) {
    return 'Delivery by $time';
  }

  @override
  String get untilReady => 'until ready';

  @override
  String get readyShort => 'Ready';

  @override
  String get liveUpdates => 'Live';

  @override
  String get reconnecting => 'Reconnecting…';

  @override
  String get orderLoadFailed => 'Could not load the order.';

  @override
  String get emailReceipt => 'Email me the receipt';

  @override
  String get receiptSent => 'Receipt sent to your email';

  @override
  String yourOrderAt(String store) {
    return 'Your order at $store';
  }

  @override
  String hiName(String name) {
    return 'Hi, $name!';
  }

  @override
  String get ordersTitle => 'My orders';

  @override
  String get ordersActive => 'Active';

  @override
  String get ordersHistory => 'History';

  @override
  String get ordersEmptyActive => 'No active orders';

  @override
  String get ordersEmptyHistory => 'No past orders yet';

  @override
  String get ordersEmptyBody =>
      'Place your first order and it will show up here.';

  @override
  String get ordersSignIn => 'Sign in to see your orders';

  @override
  String activeOrderBanner(String code, String status) {
    return 'Order #$code · $status';
  }

  @override
  String get profileTitle => 'Profile';

  @override
  String get profileGuestTitle => 'Sign in for the full experience';

  @override
  String get profileGuestBody =>
      'Save cards, collect points and follow your orders live.';

  @override
  String get signIn => 'Sign in';

  @override
  String get profilePersonal => 'Personal info';

  @override
  String get profilePayment => 'Payment methods';

  @override
  String get profileGiftCards => 'Gift cards';

  @override
  String get profileLoyalty => 'Loyalty';

  @override
  String get profileReferrals => 'Invite a friend';

  @override
  String get profileInbox => 'Notifications';

  @override
  String get profileNotifications => 'Notification settings';

  @override
  String get profileLanguage => 'Language';

  @override
  String get profileAbout => 'About the app';

  @override
  String get profileFeedback => 'Feedback';

  @override
  String get feedbackIntro =>
      'Tell us what you liked, what we should improve or what went wrong. The takeAway team reads every message.';

  @override
  String get feedbackKindReview => 'Review';

  @override
  String get feedbackKindSuggestion => 'Suggestion';

  @override
  String get feedbackKindProblem => 'Problem';

  @override
  String get feedbackMessageLabel => 'Message';

  @override
  String get feedbackHintReview => 'What did you like, and what not so much?';

  @override
  String get feedbackHintSuggestion => 'What should we add or improve?';

  @override
  String get feedbackHintProblem =>
      'What happened? If it\'s about an order, add its number.';

  @override
  String get feedbackMessageRequired => 'Write a few words';

  @override
  String get feedbackContactLabel => 'How to reach you (optional)';

  @override
  String get feedbackContactHint => 'Telegram, phone or email';

  @override
  String get feedbackSend => 'Send';

  @override
  String get feedbackSentTitle => 'Thank you!';

  @override
  String get feedbackSentBody =>
      'Your message is with the takeAway team. If you left a contact, we\'ll get back to you.';

  @override
  String get feedbackDone => 'Done';

  @override
  String get feedbackTooMany =>
      'That\'s a lot of messages in a row. Please try again in an hour.';

  @override
  String get signOut => 'Sign out';

  @override
  String get signOutConfirm => 'Sign out of takeAway?';

  @override
  String get deleteAccount => 'Delete account';

  @override
  String get deleteAccountTitle => 'Delete your account?';

  @override
  String get deleteAccountBody =>
      'Your profile, saved cards, loyalty points, sign-in methods and personal data will be deleted. Businesses keep your order history, but only in anonymised form. This cannot be undone.';

  @override
  String get deleteAccountApple =>
      'Apple will ask you to confirm, and takeAway will stop using your Apple ID.';

  @override
  String get deleteAccountConfirm => 'Delete for good';

  @override
  String get deleteAccountStaff =>
      'Staff accounts are deleted by the business admin.';

  @override
  String get deleteAccountAppleCancelled =>
      'Deleting the account needs your confirmation with Apple.';

  @override
  String get accountDeleted => 'Your account has been deleted';

  @override
  String appVersion(String version) {
    return 'Version $version';
  }

  @override
  String get tierSilver => 'Silver';

  @override
  String get tierGold => 'Gold';

  @override
  String get tierPlatinum => 'Platinum';

  @override
  String get tierSignature => 'Signature';

  @override
  String pointsCount(num count, String points) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$points points',
      one: '$points point',
    );
    return '$_temp0';
  }

  @override
  String toNextTier(String points, String tier) {
    return '$points more to $tier';
  }

  @override
  String get topTier => 'Top tier — thank you for being a regular!';

  @override
  String get personalName => 'Name';

  @override
  String get personalEmail => 'Email';

  @override
  String get personalPhone => 'Phone';

  @override
  String get personalBirthday => 'Date of birth';

  @override
  String get personalSaved => 'Saved';

  @override
  String get emailIsSignInMethod =>
      'You sign in with codes sent to this email. To change it, first connect Telegram, Google or Apple in Sign-in methods.';

  @override
  String get nameRequired => 'Enter your name';

  @override
  String get emailInvalid => 'Enter a valid email';

  @override
  String get phoneInvalid => 'Use the international format, e.g. +37377712345';

  @override
  String get inboxTitle => 'Notifications';

  @override
  String get inboxReadAll => 'Mark all read';

  @override
  String get inboxEmptyTitle => 'Nothing here yet';

  @override
  String get inboxEmptyBody => 'News from cafés and takeAway will appear here.';

  @override
  String get inboxUnread => 'Unread';

  @override
  String get inboxOpen => 'Open';

  @override
  String inboxOpenMenu(String name) {
    return 'Open $name menu';
  }

  @override
  String inboxShowPlaces(String name) {
    return 'Show $name places';
  }

  @override
  String get inboxGone => 'This notification is no longer available.';

  @override
  String get notificationsTitle => 'Notification settings';

  @override
  String get notificationsSubtitle =>
      'Choose what we may tell you about. You can change it any time.';

  @override
  String get notifOrderUpdates => 'Order updates';

  @override
  String get notifOrderUpdatesHint =>
      'When your order is accepted, ready or on its way.';

  @override
  String get notifPromotions => 'Promotions';

  @override
  String get notifPromotionsHint => 'Discounts, new items and loyalty rewards.';

  @override
  String get pushBlocked =>
      'Notifications are turned off for takeAway in the system settings.';

  @override
  String get openSettings => 'Open settings';

  @override
  String get loyaltyTitle => 'Loyalty';

  @override
  String get loyaltyBalance => 'Points balance';

  @override
  String get loyaltyActivity => 'Recent activity';

  @override
  String get loyaltyEmpty => 'Points will appear here after your first order.';

  @override
  String get loyaltyHowTitle => 'How it works';

  @override
  String get loyaltyHowBody =>
      'Earn points on every paid order and spend them at checkout. The more you order, the higher your tier.';

  @override
  String get referralsTitle => 'Invite a friend';

  @override
  String get referralsBody =>
      'Share your code. Your friend gets bonus points on their first paid order — and so do you.';

  @override
  String get referralsYourCode => 'Your code';

  @override
  String get referralsCopied => 'Code copied';

  @override
  String get referralsShare => 'Share';

  @override
  String referralsShareText(String code, String url) {
    return 'Order coffee ahead with takeAway and skip the queue. Use my code $code on your first order and we both get bonus points. $url';
  }

  @override
  String get referralsSignups => 'Friends joined';

  @override
  String get referralsRewarded => 'First orders';

  @override
  String get referralsPoints => 'Points earned';

  @override
  String get referralsApplyTitle => 'Have a friend\'s code?';

  @override
  String get referralsApplyHint =>
      'One time only, before your first paid order.';

  @override
  String referralsApplied(String code) {
    return 'Bonus locked in with code $code';
  }

  @override
  String get referralsCodeHint => 'Friend\'s code';

  @override
  String get giftCardsTitle => 'Gift cards';

  @override
  String get giftCardsEmpty =>
      'No gift cards used yet. Enter a code at checkout and it will show up here.';

  @override
  String giftCardUsedOn(String code, String brand) {
    return 'Order #$code · $brand';
  }

  @override
  String get paymentMethodsTitle => 'Payment methods';

  @override
  String get paymentMethodsSubtitle =>
      'Add a card once and pay in one tap. We never see or store your full card number.';

  @override
  String get paymentMethodsUnavailable =>
      'Card payments are not available yet. You can pay at the counter.';

  @override
  String get paymentMethodsEmpty => 'No cards yet';

  @override
  String get cardDefault => 'Default';

  @override
  String get cardMakeDefault => 'Make default';

  @override
  String get cardRemoveTitle => 'Remove this card?';

  @override
  String get cardInactive => 'Blocked by the bank';

  @override
  String get cardFallbackTitle => 'Card';

  @override
  String get cardAddTitle => 'Add a card';

  @override
  String get cardIssuer => 'Issuing bank';

  @override
  String get cardLast4 => 'Last 4 digits of the card';

  @override
  String get cardPhone => 'Phone number linked to the card';

  @override
  String get cardPhoneHint => 'e.g. 77712345';

  @override
  String get cardLabel => 'Card name (optional)';

  @override
  String get cardPrivacy =>
      'Your full card number is never sent or stored. The bank will text you a one-time code.';

  @override
  String get cardSendCode => 'Send the code';

  @override
  String get cardCodeTitle => 'Enter the code';

  @override
  String cardCodeSent(String phone) {
    return 'We sent a one-time code to $phone.';
  }

  @override
  String get cardStartOver => 'Enter the details again';

  @override
  String get cardAdded => 'Card added';

  @override
  String get cardRefresh => 'Check with the bank';

  @override
  String get languageTitle => 'Language';

  @override
  String get languageSystem => 'Same as the device';

  @override
  String get languageEnglish => 'English';

  @override
  String get languageRussian => 'Русский';

  @override
  String get aboutBody =>
      'takeAway — pre-order coffee and food. Choose, pay and pick it up without waiting in line.';

  @override
  String get aboutPrivacy => 'Privacy Policy';

  @override
  String get aboutTerms => 'Terms of Service';

  @override
  String get aboutSupport => 'Support';

  @override
  String get locationDenied =>
      'Location access is off. Allow it in settings to see stores near you.';

  @override
  String get locationServiceOff => 'Location services are turned off.';

  @override
  String get greetingMorning => 'Good morning';

  @override
  String get greetingAfternoon => 'Good afternoon';

  @override
  String get greetingEvening => 'Good evening';

  @override
  String greetingWithName(String greeting, String name) {
    return '$greeting, $name';
  }

  @override
  String get pickupPoint => 'Pickup point';

  @override
  String get quickAdd => 'Add to cart';

  @override
  String cartBarLabel(int count, String time) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count items',
      one: '1 item',
    );
    return '$_temp0 · ready by $time';
  }

  @override
  String get liveOrder => 'Live order';

  @override
  String get categoriesAll => 'All';

  @override
  String get copy => 'Copy';

  @override
  String get menuNoStoreTitle => 'Choose a store first';

  @override
  String get menuNoStoreBody =>
      'Pick where you\'ll collect your order — we\'ll show its menu and how soon it can be ready.';

  @override
  String get pickStore => 'Choose a store';

  @override
  String get storeClosedTitle => 'This store is closed';

  @override
  String get storeClosedBody =>
      'It isn\'t taking orders right now. Choose another store or check back later.';

  @override
  String hoursToday(String hours) {
    return 'Today: $hours';
  }

  @override
  String hoursTomorrow(String hours) {
    return 'Tomorrow: $hours';
  }

  @override
  String get pickAnotherStore => 'Choose another store';

  @override
  String get storeClosedNow => 'Closed now';

  @override
  String get storeClosedNoOrders =>
      'This store is closed and isn\'t taking orders right now.';

  @override
  String get storeClosedCheckout =>
      'The store is closed right now, so the order can\'t be placed. Choose another store or check back later.';

  @override
  String get orderReadyHeadline => 'Your order is ready';

  @override
  String get orderReadySlogan => 'You spent 0 minutes in the queue. Enjoy!';

  @override
  String get orderPickedUpSlogan =>
      'Not a minute in the queue — just as planned. Have a great day!';

  @override
  String get notificationsDenied =>
      'Notifications are turned off in your phone\'s settings.';

  @override
  String get storesRadius500 => '500 m';

  @override
  String get storesRadius1km => '1 km';

  @override
  String get storesRadiusAll => 'All';

  @override
  String get storesKindAll => 'All';

  @override
  String get storesKindCoffee => 'Coffee';

  @override
  String get storesKindFood => 'Food';

  @override
  String get storesLegendLabel => 'Pin colours on the map';

  @override
  String get storesLegendOpen => 'Open';

  @override
  String get storesLegendBusy => 'Busy';

  @override
  String get storesLegendClosed => 'Closed';

  @override
  String storesNearbyEmpty(String radius) {
    return 'Nothing within $radius';
  }

  @override
  String storesShowRadius(String radius) {
    return 'Show $radius';
  }

  @override
  String get storesShowAll => 'Show all stores';

  @override
  String get locationUnavailable =>
      'Couldn\'t tell where you are. Try again in a moment.';

  @override
  String get productNoteFood => 'Order comment';

  @override
  String get productNoteFoodHint => 'E.g. warm it up, no sauce…';

  @override
  String get productRequired => 'required';

  @override
  String get productPairsWith => 'Goes well with it';

  @override
  String get cartUpsellTitle => 'Something to go with it?';

  @override
  String get upsellTogether => 'Often bought together';

  @override
  String get errCartEmpty => 'Your cart is empty';

  @override
  String get errStoreNotTakingOrders =>
      'This store is not taking orders right now';

  @override
  String get errStoreClosedAtTime =>
      'The store is closed at that time — pick another time';

  @override
  String get errPickupSlotFull =>
      'That time has just been taken — pick another one';

  @override
  String get errAsapUnavailable =>
      'The store can no longer take an order for now — pick a time for it';

  @override
  String errPickupTimeOutOfRange(int minMinutes, int maxHours) {
    return 'A scheduled pickup must be $minMinutes min to $maxHours h from now';
  }

  @override
  String errItemsUnavailable(String items) {
    return 'Not available right now: $items';
  }

  @override
  String get errItemsUnavailableGeneric =>
      'Some items are not available right now';

  @override
  String errBelowMinOrder(String amount) {
    return 'The minimum order is $amount';
  }

  @override
  String get errBelowMinOrderGeneric => 'The order is below the minimum';

  @override
  String get errDeliveryUnavailable => 'Delivery is not available right now';

  @override
  String get errDeliveryAddressRequired => 'Enter a delivery address';

  @override
  String get errDeliveryOutOfRange =>
      'That address is outside the delivery area';

  @override
  String get errPromoUnknown => 'There is no such promo code';

  @override
  String get errPromoInactive => 'This promo code is not active right now';

  @override
  String get errPromoNotStarted => 'This promo code has not started yet';

  @override
  String get errPromoExpired => 'This promo code has expired';

  @override
  String errPromoMinOrder(String amount) {
    return 'This promo code needs an order of $amount or more';
  }

  @override
  String get errPromoMinOrderGeneric =>
      'The order is too small for this promo code';

  @override
  String get errPromoLimitReached => 'This promo code has run out';

  @override
  String get errPromoAlreadyUsed => 'You have already used this promo code';

  @override
  String get errPromoNotEligible => 'This promo code isn\'t available to you';

  @override
  String get errPromoNotHere => 'This promo doesn\'t apply at this venue';

  @override
  String get errGiftCardUnknown => 'There is no such gift card';

  @override
  String get errGiftCardOtherBrand => 'This gift card is not valid here';

  @override
  String get errGiftCardCurrency => 'This gift card is in another currency';

  @override
  String get errGiftCardExpired => 'This gift card has expired';

  @override
  String get errGiftCardUsedUp => 'This gift card has no balance left';

  @override
  String get errGiftCardCancelled => 'This gift card has been cancelled';

  @override
  String get errGiftCardBalanceChanged =>
      'The gift card balance has just changed — check the card and try again';

  @override
  String get errTooManyUnpaidOrders =>
      'You already have unpaid orders — pay for or cancel one before placing a new one';

  @override
  String get errOnlinePaymentUnavailable =>
      'Online payment isn\'t available at this coffee shop — please pay at the store';

  @override
  String get errQrCurrencyUnsupported =>
      'This store doesn\'t take mobile payment';

  @override
  String get errOrderNotPayable => 'This order can no longer be paid';

  @override
  String get errQrBankUnavailable =>
      'The bank isn\'t answering. Try again in a minute.';

  @override
  String get standTitle => 'Server';

  @override
  String get standHint =>
      'For testing the app. Orders and payments on the test server are not real. After switching, sign in again.';

  @override
  String get standProd => 'Production';

  @override
  String get standTest => 'Test';

  @override
  String get standLocal => 'Local';

  @override
  String standBadge(String stand, String host) {
    return '$stand server · $host';
  }

  @override
  String get optionUnavailable => 'Out of stock';

  @override
  String optionPickRange(int min, int max) {
    return '$min to $max';
  }

  @override
  String optionIncluded(int count) {
    return '$count included';
  }

  @override
  String optionPerUnit(String price) {
    return '$price each';
  }

  @override
  String get optionNotChosen => 'none';

  @override
  String optionsChoose(String groups) {
    return 'Choose: $groups';
  }

  @override
  String optionsOutOfStock(String options) {
    return 'Out of stock: $options';
  }

  @override
  String get optionsCheck => 'Check your choice';

  @override
  String get errOptionsRequired =>
      'Choose the options of this item on its page';

  @override
  String get errOptionsUnavailable =>
      'Something you picked has just run out — choose something else';

  @override
  String get errOptionsTooFew => 'Choose everything this item needs';

  @override
  String get errOptionsTooMany => 'Too many add-ons — take some off';

  @override
  String get errOptionsChanged =>
      'The menu has changed — open the item and choose again';
}
