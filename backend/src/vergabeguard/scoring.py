from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal
from enum import StrEnum
from statistics import median

from vergabeguard.gaeb_io import Bid, Tender, TenderItem

REVIEW_GAP_AMBER = Decimal("10")
REVIEW_GAP_RED = Decimal("20")
DUMPING_ABSOLUTE = Decimal("1.00")
DUMPING_RATIO = Decimal("0.25")
MARKUP_RATIO = Decimal("2.0")
CENT = Decimal("0.01")
TENTH = Decimal("0.1")
MISSING_SHOWN = 5


class AlertLevel(StrEnum):
    GREEN = "green"
    AMBER = "amber"
    RED = "red"


class FlagKind(StrEnum):
    DUMPING = "dumping"
    MARKUP = "markup"


@dataclass(frozen=True)
class BidSummary:
    bidder_id: str
    bidder_name: str
    total: Decimal
    rank: int
    gap_to_next_pct: Decimal | None
    deviation_from_median_pct: Decimal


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
    median_unit_price: Decimal
    deviation_pct: Decimal
    rule: str


@dataclass(frozen=True)
class Analysis:
    project_name: str
    bids: tuple[BidSummary, ...]
    lowest_bidder_id: str
    gap_lowest_to_second_pct: Decimal
    gap_lowest_to_median_pct: Decimal
    alert: AlertLevel
    flags: tuple[Flag, ...]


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


def _item_flag(item: TenderItem, bid: Bid, median_price: Decimal) -> Flag | None:
    price = bid.unit_prices.get(item.oz)
    if price is None or median_price <= 0:
        return None
    if price <= DUMPING_ABSOLUTE or price < median_price * DUMPING_RATIO:
        kind = FlagKind.DUMPING
        rule = "Einheitspreis ≤ 1,00 EUR oder unter 25 % des Medians aller Bieter"
    elif price > median_price * MARKUP_RATIO:
        kind = FlagKind.MARKUP
        rule = "Einheitspreis über 200 % des Medians aller Bieter"
    else:
        return None
    return Flag(
        flag_id=f"{bid.bidder_id}:{item.oz}",
        bidder_id=bid.bidder_id,
        oz=item.oz,
        short_text=item.short_text,
        kind=kind,
        qty=item.qty,
        unit=item.unit,
        unit_price=price,
        median_unit_price=median_price.quantize(CENT, rounding=ROUND_HALF_UP),
        deviation_pct=_pct(price - median_price, median_price),
        rule=rule,
    )


def _flags(tender: Tender, bids: list[Bid]) -> list[Flag]:
    flags: list[Flag] = []
    for item in tender.items:
        prices = [b.unit_prices[item.oz] for b in bids if item.oz in b.unit_prices]
        if len(prices) < 3:
            continue
        median_price = Decimal(median(prices))
        for bid in bids:
            flag = _item_flag(item, bid, median_price)
            if flag is not None:
                flags.append(flag)
    return flags


def analyse(tender: Tender, bids: list[Bid]) -> Analysis:
    if len(bids) < 2:
        raise ValueError("Mindestens zwei Angebote erforderlich")
    for bid in bids:
        missing = [item.oz for item in tender.items if item.oz not in bid.unit_prices]
        if missing:
            shown = ", ".join(missing[:MISSING_SHOWN]) + (" …" if len(missing) > MISSING_SHOWN else "")
            raise ValueError(f"Angebot {bid.bidder_id} unvollständig: kein Einheitspreis für OZ {shown}")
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
        )
        for index, (total, bid) in enumerate(totals)
    )
    lowest_total, lowest = totals[0]
    second_total = totals[1][0]
    gap_second = _pct(second_total - lowest_total, second_total)
    return Analysis(
        project_name=tender.project_name,
        bids=summaries,
        lowest_bidder_id=lowest.bidder_id,
        gap_lowest_to_second_pct=gap_second,
        gap_lowest_to_median_pct=_pct(median_total - lowest_total, median_total),
        alert=alert_for_gap(gap_second),
        flags=tuple(_flags(tender, bids)),
    )
