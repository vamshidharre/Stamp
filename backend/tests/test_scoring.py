from decimal import Decimal

from vergabeguard.demo_data import TRAP_DUMPING, TRAP_INFLATED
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
    assert {f.bidder_id for f in flags} == {TRAP}
    assert {f.oz for f in flags if f.kind == FlagKind.DUMPING} == TRAP_DUMPING
    assert {f.oz for f in flags if f.kind == FlagKind.MARKUP} == TRAP_INFLATED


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
