import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:takeaway_api/takeaway_api.dart';

import '../../core/theme/tokens.dart';
import '../../l10n/app_localizations.dart';
import '../../shared/money_text.dart';
import '../../shared/widgets/quantity_stepper.dart';

/// One group of the options catalog («Добавки и варианты») on the product
/// screen: its name, what it allows, and one row per option — a round mark
/// for a one-of list (A, max 1), a checkbox for a several-of list (A, max >
/// 1, the rest greyed once the maximum is picked), a switch (B) or a −/+
/// counter (C). Every row shows its note and its price: what an add-on costs,
/// what a variant adds or takes off, what one more unit costs and how many
/// the price includes. An option the store has run out of is greyed with
/// «Нет в наличии» and cannot be picked.
///
/// The rules — what a tap does, the bounds — are the API's own
/// (`toggleOptionPick`, `setOptionQty` in `takeaway_api`); the screen holds
/// the picks.
///
/// A group of several options, variant or add-on alike, folds into one row
/// that says what is picked («Размер · S») and opens in place (Maxim, п.2.3,
/// 2026-12-02: «так гораздо удобней»), as on the web site and in the Mini
/// App. It starts open only while it still waits for a pick; after that it
/// opens and closes on the customer's taps alone. A group of one is shown as
/// it is: folding it would hide a single row behind another row.
class OptionGroupSection extends StatefulWidget {
  const OptionGroupSection({
    required this.group,
    required this.picks,
    required this.currency,
    required this.missing,
    required this.onToggle,
    required this.onQty,
    super.key,
  });

  final ProductOptionGroup group;
  final OptionPicks picks;
  final String currency;

  /// The group still needs a pick: marked «обязательно» until it has one.
  final bool missing;
  final ValueChanged<String> onToggle;
  final void Function(String optionId, int qty) onQty;

  @override
  State<OptionGroupSection> createState() => _OptionGroupSectionState();
}

class _OptionGroupSectionState extends State<OptionGroupSection> {
  /// The options of a folding group are shown. Open from the start only
  /// when the group still needs a pick, so the screen opens on what has to
  /// be chosen and every group with a pick reads as one line.
  late bool _open = widget.missing;

  ProductOptionGroup get _group => widget.group;

  bool get _folds => _group.options.length > 1;

  @override
  void didUpdateWidget(covariant OptionGroupSection oldWidget) {
    super.didUpdateWidget(oldWidget);
    // Its pick ran out in a fresher copy of the product and the group has
    // to be chosen again: it opens as it would have on arrival. Nothing
    // else opens or closes a group behind the customer's back.
    if (widget.missing && !oldWidget.missing) _open = true;
  }

  void _toggleOpen() {
    HapticFeedback.selectionClick();
    setState(() => _open = !_open);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final brand = context.brand;
    final rule = _rule(l10n);
    final border = BorderSide(color: widget.missing ? brand.caramel.withValues(alpha: 0.45) : brand.borderLight);

    // A Material of its own, so a row's ripple shows on the card.
    Widget card(List<Widget> children) => Material(
      color: brand.foam,
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(Radii.input), side: border),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: children),
    );

    if (_folds) {
      return Padding(
        padding: const EdgeInsets.only(top: Gaps.md),
        child: card([
          _header(context, l10n, rule),
          AnimatedSize(
            duration: Motion.medium,
            curve: Motion.emphasized,
            alignment: Alignment.topCenter,
            child: _open
                ? Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Divider(height: 1, indent: 14, color: brand.borderLight),
                      ..._rows(context),
                    ],
                  )
                : const SizedBox(width: double.infinity),
          ),
        ]),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.only(top: 20, bottom: 10),
          child: Row(
            children: [
              Expanded(
                child: Wrap(
                  spacing: 8,
                  crossAxisAlignment: WrapCrossAlignment.center,
                  children: [
                    Text(_group.name, style: context.text.titleMedium),
                    if (rule != null) Text(rule, style: context.text.bodySmall?.copyWith(color: brand.textTertiary)),
                  ],
                ),
              ),
              AnimatedSwitcher(
                duration: Motion.medium,
                child: widget.missing ? RequiredBadge(label: l10n.productRequired) : const SizedBox.shrink(),
              ),
            ],
          ),
        ),
        card(_rows(context)),
      ],
    );
  }

  /// The row that folds and unfolds the group: its name, what it allows,
  /// «обязательно» while it waits for a pick, then what is picked
  /// («· Ваниль, Карамель», «· Сыр ×2») or a muted «· не выбрано».
  Widget _header(BuildContext context, AppLocalizations l10n, String? rule) {
    final brand = context.brand;
    final picked = _pickedSummary();
    return MergeSemantics(
      child: Semantics(
        button: true,
        expanded: _open,
        child: InkWell(
          key: ValueKey('group-header-${_group.id}'),
          onTap: _toggleOpen,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 52),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(14, 8, 10, 8),
              child: Row(
                children: [
                  Expanded(
                    child: Wrap(
                      spacing: 8,
                      runSpacing: 4,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        Text(_group.name, style: context.text.titleMedium),
                        if (rule != null)
                          Text(rule, style: context.text.bodySmall?.copyWith(color: brand.textTertiary)),
                        if (widget.missing) RequiredBadge(label: l10n.productRequired),
                        Text(
                          '· ${picked ?? l10n.optionNotChosen}',
                          key: ValueKey('group-picked-${_group.id}'),
                          style: context.text.bodyMedium?.copyWith(
                            color: picked == null ? brand.textTertiary : brand.textSecondary,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 4),
                  AnimatedRotation(
                    turns: _open ? 0.5 : 0,
                    duration: Motion.medium,
                    curve: Motion.emphasized,
                    child: Icon(Icons.expand_more_rounded, color: brand.textTertiary),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  /// What is picked, as the web says it: «Ваниль, Карамель», a counted
  /// option with its count («Сыр ×2»). Null when nothing is.
  String? _pickedSummary() {
    final names = [
      for (final option in _group.options)
        if (widget.picks[option.id] case final qty? when qty > 0) qty > 1 ? '${option.name} ×$qty' : option.name,
    ];
    return names.isEmpty ? null : names.join(', ');
  }

  List<Widget> _rows(BuildContext context) {
    final brand = context.brand;
    final picks = widget.picks;
    // A several-of list that has its maximum takes no more; a one-of list
    // moves its pick instead.
    final max = selectBounds(_group).max;
    final picked = _group.options.where((o) => (picks[o.id] ?? 0) > 0).length;
    final full = _group.type == OptionGroupType.a && max > 1 && picked >= max;
    return [
      for (final (index, option) in _group.options.indexed) ...[
        if (index > 0) Divider(height: 1, indent: 14, color: brand.borderLight),
        _OptionRow(
          key: ValueKey('option-${option.id}'),
          group: _group,
          option: option,
          qty: picks[option.id] ?? 0,
          currency: widget.currency,
          blocked: full && (picks[option.id] ?? 0) == 0,
          onToggle: () => widget.onToggle(option.id),
          onQty: (qty) => widget.onQty(option.id, qty),
        ),
      ],
    ];
  }

  /// «до 2» / «от 1 до 2» beside a several-of list; nothing for the rest,
  /// whose control says it.
  String? _rule(AppLocalizations l10n) {
    if (_group.type != OptionGroupType.a) return null;
    final bounds = selectBounds(_group);
    if (bounds.max <= 1) return null;
    return bounds.min > 0 ? l10n.optionPickRange(bounds.min, bounds.max) : l10n.productAddonLimit(bounds.max);
  }
}

class _OptionRow extends StatelessWidget {
  const _OptionRow({
    required this.group,
    required this.option,
    required this.qty,
    required this.currency,
    required this.blocked,
    required this.onToggle,
    required this.onQty,
    super.key,
  });

  final ProductOptionGroup group;
  final ProductOptionItem option;
  final int qty;
  final String currency;

  /// A several-of list is full: this unpicked option cannot be added.
  final bool blocked;
  final VoidCallback onToggle;
  final ValueChanged<int> onQty;

  bool get _counter => group.type == OptionGroupType.c;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final brand = context.brand;
    final on = qty > 0;
    final out = !option.available;
    // An option that ran out can still be switched off, never on.
    final enabled = _counter || on || (!out && !blocked);
    final free = freeQty(group, option);
    final price = priceDelta(context, option.priceCents, currency);
    final details = [
      ?option.note,
      if (out) l10n.optionUnavailable,
      if (_counter && free > 0) l10n.optionIncluded(free),
      if (_counter && price.isNotEmpty) l10n.optionPerUnit(price),
    ];
    final dim = out || blocked;

    final texts = Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(option.name, style: context.text.bodyLarge?.copyWith(color: dim ? brand.textTertiary : null)),
        if (details.isNotEmpty)
          Text(
            details.join(' · '),
            style: context.text.bodySmall?.copyWith(color: out ? brand.berry : brand.textSecondary),
          ),
      ],
    );

    final row = ConstrainedBox(
      constraints: const BoxConstraints(minHeight: 52),
      child: Padding(
        padding: EdgeInsets.fromLTRB(14, 4, _counter ? 8 : 6, 4),
        child: Row(
          children: [
            Expanded(child: texts),
            if (!_counter && price.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(left: 8, right: 4),
                child: Text(
                  price,
                  style: context.text.bodyMedium?.copyWith(
                    color: on ? brand.textPrimary : brand.textSecondary,
                    fontFeatures: const [FontFeature.tabularFigures()],
                  ),
                ),
              ),
            _control(context, enabled),
          ],
        ),
      ),
    );

    if (_counter) {
      return Semantics(
        container: true,
        label: [option.name, ...details].join(', '),
        child: Opacity(opacity: out && !on ? 0.6 : 1, child: row),
      );
    }

    void tap() {
      HapticFeedback.selectionClick();
      onToggle();
    }

    // The whole row picks, not just the mark.
    return MergeSemantics(
      child: Semantics(
        inMutuallyExclusiveGroup: _oneOf,
        child: InkWell(onTap: enabled ? tap : null, child: row),
      ),
    );
  }

  bool get _oneOf => group.type == OptionGroupType.a && selectBounds(group).max == 1;

  Widget _control(BuildContext context, bool enabled) {
    final brand = context.brand;
    final on = qty > 0;
    switch (group.type) {
      case OptionGroupType.c:
        final bounds = qtyBounds(option);
        return QuantityStepper(
          value: qty,
          min: bounds.min,
          // Nothing more of what has run out.
          max: option.available ? bounds.max : qty,
          compact: true,
          buttonSize: 44,
          onChanged: onQty,
        );
      case OptionGroupType.b:
        return Switch.adaptive(value: on, onChanged: enabled ? (_) => onToggle() : null);
      case OptionGroupType.a when _oneOf:
        return Semantics(
          checked: on,
          child: SizedBox.square(
            dimension: 44,
            child: Icon(
              on ? Icons.radio_button_checked_rounded : Icons.radio_button_unchecked_rounded,
              color: on
                  ? brand.caramel
                  : enabled
                  ? brand.textTertiary
                  : brand.border,
            ),
          ),
        );
      case OptionGroupType.a || OptionGroupType.d || OptionGroupType.unknown:
        return Checkbox(value: on, activeColor: brand.caramel, onChanged: enabled ? (_) => onToggle() : null);
    }
  }
}

/// What keeps the choice out of the cart, said by the add button: the groups
/// still to choose («Выберите: Размер (кофе)»), else what has run out, else
/// a plain «Проверьте выбор». Null when the choice can go in.
String? optionsHint(AppLocalizations l10n, List<ProductOptionGroup> groups, List<OptionPickError> errors) {
  if (errors.isEmpty) return null;
  String? groupName(String? id) => groups.where((g) => g.id == id).firstOrNull?.name;
  String? optionName(String? id) => groups.expand((g) => g.options).where((o) => o.id == id).firstOrNull?.name;
  final missing = {
    for (final error in errors)
      if (error.code == OptionPickErrorCode.tooFew) ?groupName(error.groupId),
  };
  if (missing.isNotEmpty) return l10n.optionsChoose(missing.join(', '));
  final out = {
    for (final error in errors)
      if (error.code == OptionPickErrorCode.optionUnavailable) ?optionName(error.optionId),
  };
  if (out.isNotEmpty) return l10n.optionsOutOfStock(out.join(', '));
  return l10n.optionsCheck;
}

/// Groups that still need a pick (a variant not chosen): marked on screen.
Set<String> missingOptionGroups(List<OptionPickError> errors) => {
  for (final error in errors)
    if (error.code == OptionPickErrorCode.tooFew) ?error.groupId,
};

/// The catalog picks to keep when a fresher copy of the product arrives
/// while the customer is choosing: what is still offered stays as they left
/// it (a count within its bounds); a group whose every pick ran out starts
/// over from its defaults; then the picks of hidden groups are dropped.
OptionPicks keepOfferedPicks(List<ProductOptionGroup> groups, OptionPicks picks) {
  final defaults = defaultOptionPicks(groups);
  final next = <String, int>{};
  for (final group in groups) {
    final had = [
      for (final option in group.options)
        if ((picks[option.id] ?? 0) > 0) option,
    ];
    final kept = had.where((option) => option.available).toList();
    if (had.isNotEmpty && kept.isEmpty) {
      for (final option in group.options) {
        if (defaults[option.id] case final qty?) next[option.id] = qty;
      }
      continue;
    }
    for (final option in kept) {
      final bounds = qtyBounds(option);
      next[option.id] = group.type == OptionGroupType.c ? picks[option.id]!.clamp(bounds.min, bounds.max) : 1;
    }
  }
  return normalizeOptionPicks(groups, next);
}

/// "+3 руб." / "−3 руб." for a price change; empty for none.
String priceDelta(BuildContext context, int cents, String currency) {
  if (cents == 0) return '';
  return '${cents > 0 ? '+' : '−'}${context.money(cents.abs(), currency)}';
}

/// «обязательно» beside something that has to be chosen.
class RequiredBadge extends StatelessWidget {
  const RequiredBadge({required this.label, super.key});

  final String label;

  @override
  Widget build(BuildContext context) {
    final brand = context.brand;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(color: brand.caramelSoft, borderRadius: BorderRadius.circular(Radii.pill)),
      child: Text(
        label,
        style: context.text.labelSmall?.copyWith(color: brand.caramel, fontWeight: FontWeight.w700),
      ),
    );
  }
}
