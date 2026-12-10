from dataclasses import replace
from decimal import Decimal

import pytest

from vergabeguard.demo_data import QUIRKS, TRAP_DUMPING, TRAP_INFLATED
from vergabeguard.gaeb_io import Bid, Tender, TenderItem
from vergabeguard.scenario import load_demo
from vergabeguard.scoring import AlertLevel, FlagKind, alert_for_gap, analyse, bid_total

TRAP = "bieter_D_schnellabriss"


def test_demo_trap_bidder_is_lowest_and_red() -> None:
    tender, bids = load_demo()
    result = analyse(tender, bids)
    assert result.lowest_bidder_id == TRAP
    assert result.alert == AlertLevel.RED
    assert result.gap_lowest_to_second_pct > Decimal("20")


def test_demo_flags_exactly_the_planted_items() -> None:
    tender, bids = load_demo()
    flags = analyse(tender, bids).flags
    trap_flags = [f for f in flags if f.bidder_id == TRAP]
    assert {f.oz for f in trap_flags if f.kind == FlagKind.DUMPING} == TRAP_DUMPING
    assert {f.oz for f in trap_flags if f.kind == FlagKind.MARKUP} == TRAP_INFLATED
    others = {(f.bidder_id, f.oz) for f in flags if f.bidder_id != TRAP}
    assert others == {(stem, oz) for stem, quirks in QUIRKS.items() for oz in quirks}


def test_demo_tender_has_no_asbestos_position_but_mentions_fibre_cement() -> None:
    tender, _ = load_demo()
    texts = " ".join(f"{i.short_text} {i.long_text}".lower() for i in tender.items)
    assert "asbest" not in texts
    assert "trgs 519" not in texts
    assert "faserzement" in texts


def _tiny() -> tuple[Tender, list[Bid]]:
    tender = Tender(
        "T", (TenderItem("1.1", "A", "", Decimal("10"), "m"), TenderItem("1.2", "B", "", Decimal("1"), "psch"))
    )
    bids = [
        Bid("x", "X", {"1.1": Decimal("10.00"), "1.2": Decimal("100.00")}),
        Bid("y", "Y", {"1.1": Decimal("11.00"), "1.2": Decimal("110.00")}),
        Bid("z", "Z", {"1.1": Decimal("12.00"), "1.2": Decimal("0.01")}),
    ]
    return tender, bids


def test_totals_are_qty_times_price() -> None:
    tender, bids = _tiny()
    assert bid_total(tender, bids[0]) == Decimal("200.00")
    assert bid_total(tender, bids[2]) == Decimal("120.01")


def test_gap_and_dumping_on_tiny_case() -> None:
    tender, bids = _tiny()
    result = analyse(tender, bids)
    assert result.lowest_bidder_id == "z"
    assert result.gap_lowest_to_second_pct == Decimal("40.0")
    assert [(f.bidder_id, f.oz, f.kind) for f in result.flags] == [("z", "1.2", FlagKind.DUMPING)]


def test_alert_thresholds() -> None:
    assert alert_for_gap(Decimal("9.9")) == AlertLevel.GREEN
    assert alert_for_gap(Decimal("10")) == AlertLevel.AMBER
    assert alert_for_gap(Decimal("20")) == AlertLevel.AMBER
    assert alert_for_gap(Decimal("20.1")) == AlertLevel.RED


def test_bid_missing_a_price_is_rejected() -> None:
    tender, bids = load_demo()
    first = bids[0]
    prices = {oz: price for oz, price in first.unit_prices.items() if oz != "03.0010"}
    with pytest.raises(ValueError, match="03.0010"):
        analyse(tender, [replace(first, unit_prices=prices), *bids[1:]])


def test_demo_ranking_and_median_gaps() -> None:
    analysis = analyse(*load_demo())
    assert [b.rank for b in analysis.bids] == list(range(1, 11))
    assert analysis.bids[0].gap_to_next_pct == Decimal("23.0")
    assert analysis.bids[-1].gap_to_next_pct is None
    assert analysis.bids[0].deviation_from_median_pct < 0
    assert analysis.gap_lowest_to_median_pct == Decimal("29.8")
