from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal
from enum import StrEnum
from statistics import median

from vergabeguard.errors import InputError
from vergabeguard.gaeb_io import Bid, Tender, TenderItem

REVIEW_GAP_AMBER = Decimal("10")
REVIEW_GAP_RED = Decimal("20")
DUMPING_ABSOLUTE = Decimal("1.00")
DUMPING_RATIO = Decimal("0.25")
MARKUP_RATIO = Decimal("2.0")
CENT = Decimal("0.01")
TENTH = Decimal("0.1")
MISSING_SHOWN = 5
ESTIMATE_GAP = Decimal("20")


class AlertLevel(StrEnum):
    GREEN = "green"
    AMBER = "amber"
    RED = "red"


class FlagKind(StrEnum):
    DUMPING = "dumping"
    MARKUP = "markup"


class Basis(StrEnum):
    BIDS = "bids"
    ESTIMATE = "estimate"


class TotalCheck(StrEnum):
    TOO_LOW = "too_low"
    TOO_HIGH = "too_high"


@dataclass(frozen=True)
class BidSummary:
    bidder_id: str
    bidder_name: str
    total: Decimal
    rank: int
    gap_to_next_pct: Decimal | None
    deviation_from_median_pct: Decimal
    deviation_from_estimate_pct: Decimal | None
    estimate_check: TotalCheck | None


@dataclass(frozen=True)
class Flag:
    flag_id: str
    bidder_id: str
    oz: str
    short_text: str
    kind: FlagKind
    qty: Decimal
    unit: str
    unit_price: Decimal
    median_unit_price: Decimal | None
    deviation_pct: Decimal | None
    estimate_unit_price: Decimal | None
    estimate_deviation_pct: Decimal | None
    basis: tuple[Basis, ...]
    gap_amount: Decimal
    rule: str


@dataclass(frozen=True)
class CostShift:
    bidder_id: str
    low_ozs: tuple[str, ...]
    high_ozs: tuple[str, ...]
    shortfall: Decimal
    surplus: Decimal


@dataclass(frozen=True)
class Analysis:
    project_name: str
    bids: tuple[BidSummary, ...]
    lowest_bidder_id: str
    gap_lowest_to_second_pct: Decimal
    gap_lowest_to_median_pct: Decimal
    alert: AlertLevel
    flags: tuple[Flag, ...]
    estimate_total: Decimal | None
    cost_shifts: tuple[CostShift, ...]


def _pct(part: Decimal, whole: Decimal) -> Decimal:
    return (part / whole * 100).quantize(TENTH, rounding=ROUND_HALF_UP)


def bid_total(tender: Tender, bid: Bid) -> Decimal:
    return sum(
        (
            (item.qty * bid.unit_prices.get(item.oz, Decimal(0))).quantize(CENT, rounding=ROUND_HALF_UP)
            for item in tender.items
        ),
        Decimal(0),
    )


def alert_for_gap(gap_pct: Decimal) -> AlertLevel:
    if gap_pct > REVIEW_GAP_RED:
        return AlertLevel.RED
    if gap_pct >= REVIEW_GAP_AMBER:
        return AlertLevel.AMBER
    return AlertLevel.GREEN


def _kind(price: Decimal, reference: Decimal | None) -> FlagKind | None:
    if reference is None or reference <= 0:
        return None
    if price <= DUMPING_ABSOLUTE or price < reference * DUMPING_RATIO:
        return FlagKind.DUMPING
    if price > reference * MARKUP_RATIO:
        return FlagKind.MARKUP
    return None


RULES = {
    (FlagKind.DUMPING, Basis.BIDS): "unter 25 % des Medians aller Bieter",
    (FlagKind.DUMPING, Basis.ESTIMATE): "unter 25 % der Kostenschätzung",
    (FlagKind.MARKUP, Basis.BIDS): "über 200 % des Medians aller Bieter",
    (FlagKind.MARKUP, Basis.ESTIMATE): "über 200 % der Kostenschätzung",
}


def _item_flag(item: TenderItem, bid: Bid, median_price: Decimal | None, estimate_price: Decimal | None) -> Flag | None:
    price = bid.unit_prices[item.oz]
    inside = _kind(price, median_price)
    outside = _kind(price, estimate_price)
    kind = inside or outside
    if kind is None:
        return None
    basis = tuple(b for b, k in ((Basis.BIDS, inside), (Basis.ESTIMATE, outside)) if k is kind)
    reference = median_price if inside is kind and median_price is not None else estimate_price
    assert reference is not None
    return Flag(
        flag_id=f"{bid.bidder_id}:{item.oz}",
        bidder_id=bid.bidder_id,
        oz=item.oz,
        short_text=item.short_text,
        kind=kind,
        qty=item.qty,
        unit=item.unit,
        unit_price=price,
        median_unit_price=None if median_price is None else median_price.quantize(CENT, rounding=ROUND_HALF_UP),
        deviation_pct=None if median_price is None else _pct(price - median_price, median_price),
        estimate_unit_price=estimate_price,
        estimate_deviation_pct=None if not estimate_price else _pct(price - estimate_price, estimate_price),
        basis=basis,
        gap_amount=(abs(price - reference) * item.qty).quantize(CENT, rounding=ROUND_HALF_UP),
        rule="Einheitspreis "
        + " und ".join(RULES[(kind, b)] for b in basis)
        + (" oder höchstens 1,00 EUR" if kind is FlagKind.DUMPING else ""),
    )


def _flags(tender: Tender, bids: list[Bid], estimate: Bid | None) -> list[Flag]:
    flags: list[Flag] = []
    for item in tender.items:
        if item.qty <= 0:
            continue
        prices = [b.unit_prices[item.oz] for b in bids if item.oz in b.unit_prices]
        median_price = Decimal(median(prices)) if len(prices) >= 3 else None
        estimate_price = estimate.unit_prices.get(item.oz) if estimate is not None else None
        for bid in bids:
            if item.oz not in bid.unit_prices:
                continue
            flag = _item_flag(item, bid, median_price, estimate_price)
            if flag is not None:
                flags.append(flag)
    return flags


def _cost_shifts(bids: list[Bid], flags: list[Flag]) -> tuple[CostShift, ...]:
    shifts = []
    for bid in bids:
        low = [f for f in flags if f.bidder_id == bid.bidder_id and f.kind is FlagKind.DUMPING]
        high = [f for f in flags if f.bidder_id == bid.bidder_id and f.kind is FlagKind.MARKUP]
        if low and high:
            shifts.append(
                CostShift(
                    bidder_id=bid.bidder_id,
                    low_ozs=tuple(f.oz for f in low),
                    high_ozs=tuple(f.oz for f in high),
                    shortfall=sum((f.gap_amount for f in low), Decimal(0)),
                    surplus=sum((f.gap_amount for f in high), Decimal(0)),
                )
            )
    return tuple(shifts)


def _estimate_check(deviation_pct: Decimal | None) -> TotalCheck | None:
    if deviation_pct is None:
        return None
    if deviation_pct < -ESTIMATE_GAP:
        return TotalCheck.TOO_LOW
    if deviation_pct > ESTIMATE_GAP:
        return TotalCheck.TOO_HIGH
    return None


def _shown_items(items: list[str]) -> str:
    return ", ".join(items[:MISSING_SHOWN]) + (" …" if len(items) > MISSING_SHOWN else "")


def _check_bid_items(tender: Tender, bid: Bid, label: str, code: str) -> None:
    missing = [item.oz for item in tender.items if item.qty > 0 and item.oz not in bid.unit_prices]
    if missing:
        shown = _shown_items(missing)
        raise InputError(
            code,
            f"{label} {bid.bidder_id} unvollständig: kein Einheitspreis für OZ {shown}",
            file=bid.bidder_id,
            items=shown,
        )

    unexpected = sorted(bid.unit_prices.keys() - {item.oz for item in tender.items})
    if unexpected:
        shown = _shown_items(unexpected)
        raise InputError(
            "unexpected_items",
            f"{bid.bidder_id}: OZ {shown} nicht im Leistungsverzeichnis",
            file=bid.bidder_id,
            items=shown,
        )


def analyse(tender: Tender, bids: list[Bid], estimate: Bid | None = None) -> Analysis:
    if len(bids) < 2:
        raise InputError("too_few_bids", "Mindestens zwei Angebote erforderlich")
    for bid in bids:
        _check_bid_items(tender, bid, "Angebot", "incomplete_bid")
    if estimate is not None:
        _check_bid_items(tender, estimate, "Kostenschätzung", "incomplete_estimate")
    estimate_total = bid_total(tender, estimate) if estimate is not None else None
    totals = sorted(((bid_total(tender, b), b) for b in bids), key=lambda pair: pair[0])
    median_total = Decimal(median(t for t, _ in totals))
    summaries = tuple(
        BidSummary(
            bidder_id=bid.bidder_id,
            bidder_name=bid.bidder_name,
            total=total,
            rank=index + 1,
            gap_to_next_pct=_pct(totals[index + 1][0] - total, totals[index + 1][0])
            if index + 1 < len(totals)
            else None,
            deviation_from_median_pct=_pct(total - median_total, median_total),
            deviation_from_estimate_pct=_pct(total - estimate_total, estimate_total) if estimate_total else None,
            estimate_check=_estimate_check(_pct(total - estimate_total, estimate_total) if estimate_total else None),
        )
        for index, (total, bid) in enumerate(totals)
    )
    lowest_total, lowest = totals[0]
    second_total = totals[1][0]
    gap_second = _pct(second_total - lowest_total, second_total)
    flags = _flags(tender, bids, estimate)
    return Analysis(
        project_name=tender.project_name,
        bids=summaries,
        lowest_bidder_id=lowest.bidder_id,
        gap_lowest_to_second_pct=gap_second,
        gap_lowest_to_median_pct=_pct(median_total - lowest_total, median_total),
        alert=alert_for_gap(gap_second),
        flags=tuple(flags),
        estimate_total=estimate_total,
        cost_shifts=_cost_shifts(bids, flags),
    )
