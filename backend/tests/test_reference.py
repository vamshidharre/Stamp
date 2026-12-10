from decimal import Decimal

import pytest
from fastapi.testclient import TestClient

from vergabeguard.api import app, cases
from vergabeguard.demo_data import DEMO_DIR, TRAP_DUMPING, TRAP_INFLATED
from vergabeguard.gaeb_io import Bid, Tender, TenderItem
from vergabeguard.review import _mentions_others
from vergabeguard.scenario import load_demo, load_demo_estimate
from vergabeguard.scoring import Basis, FlagKind, TotalCheck, analyse

TRAP = "bieter_D_schnellabriss"


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    cases.clear()
    return TestClient(app)


def _skewed() -> tuple[Tender, list[Bid], Bid]:
    tender = Tender("T", (TenderItem("1.1", "Erdarbeiten", "", Decimal("100"), "m3"),))
    bids = [Bid(name, name, {"1.1": Decimal(price)}) for name, price in (("x", "20"), ("y", "22"), ("z", "24"))]
    return tender, bids, Bid("est", "Kostenschätzung", {"1.1": Decimal("100")})


def test_demo_totals_are_checked_against_the_estimate() -> None:
    analysis = analyse(*load_demo(), load_demo_estimate())
    checks = {b.bidder_id: (b.deviation_from_estimate_pct, b.estimate_check) for b in analysis.bids}
    assert analysis.estimate_total == Decimal("607947.00")
    assert checks[TRAP] == (Decimal("-24.9"), TotalCheck.TOO_LOW)
    assert checks["bieter_C_premium"] == (Decimal("24.9"), TotalCheck.TOO_HIGH)
    assert checks["bieter_A_solide"][1] is None


def test_demo_flags_fire_inside_and_outside() -> None:
    analysis = analyse(*load_demo(), load_demo_estimate())
    trap_flags = [f for f in analysis.flags if f.bidder_id == TRAP]
    assert {f.oz for f in trap_flags} == TRAP_DUMPING | TRAP_INFLATED
    assert all(f.basis == (Basis.BIDS, Basis.ESTIMATE) for f in trap_flags)
    assert all("Kostenschätzung" in f.rule for f in trap_flags)


def test_demo_cost_shift_links_low_and_high_items() -> None:
    shifts = analyse(*load_demo(), load_demo_estimate()).cost_shifts
    (shift,) = [s for s in shifts if s.bidder_id == TRAP]
    assert set(shift.low_ozs) == TRAP_DUMPING
    assert set(shift.high_ozs) == TRAP_INFLATED
    assert shift.shortfall == Decimal("31841.21")
    assert shift.surplus == Decimal("217449.10")


def test_estimate_catches_what_skewed_bids_hide() -> None:
    tender, bids, estimate = _skewed()
    assert analyse(tender, bids).flags == ()
    flags = analyse(tender, bids, estimate).flags
    assert [(f.bidder_id, f.kind, f.basis) for f in flags] == [
        ("x", FlagKind.DUMPING, (Basis.ESTIMATE,)),
        ("y", FlagKind.DUMPING, (Basis.ESTIMATE,)),
        ("z", FlagKind.DUMPING, (Basis.ESTIMATE,)),
    ]
    assert all(f.median_unit_price is not None for f in flags)


def test_estimate_works_with_two_bids() -> None:
    tender, bids, estimate = _skewed()
    flags = analyse(tender, bids[:2], estimate).flags
    assert len(flags) == 2
    assert all(f.median_unit_price is None and f.basis == (Basis.ESTIMATE,) for f in flags)


def test_incomplete_estimate_is_rejected() -> None:
    tender, bids, _ = _skewed()
    with pytest.raises(ValueError, match="Kostenschätzung"):
        analyse(tender, bids, Bid("est", "Kostenschätzung", {}))


def test_letter_reveals_no_other_bids_or_estimate(client: TestClient) -> None:
    body = client.get("/api/cases/demo").json()
    flags = [f for f in body["analysis"]["flags"] if f["bidder_id"] == TRAP]
    letter = client.post(
        "/api/cases/demo/letter", json={"bidder_id": TRAP, "flag_ids": [f["flag_id"] for f in flags]}
    ).json()
    text = letter["body"] + " ".join(s["quote"] for s in letter["sources"] if s["kind"] == "lv")
    assert not _mentions_others([text])
    for flag in flags:
        for value in (flag["median_unit_price"], flag["estimate_unit_price"]):
            assert value.replace(".", ",") not in text
    assert "in anderen Positionen Ihres Angebots enthalten" in letter["body"]
    assert "welche Leistungen und Kostenanteile" in letter["body"]


def test_confidentiality_guard_catches_comparisons() -> None:
    assert _mentions_others(["Ihr Preis liegt weit unter dem Median."])
    assert _mentions_others(["Die anderen Bieter haben mehr verlangt."])
    assert not _mentions_others(["Bitte legen Sie Ihre Kalkulation vor."])


def test_demo_view_has_estimate_column(client: TestClient) -> None:
    body = client.get("/api/cases/demo").json()
    assert all(item["estimate"] for item in body["items"])
    assert TRAP in {s["bidder_id"] for s in body["analysis"]["cost_shifts"]}


def test_upload_with_estimate(client: TestClient) -> None:
    names = ["bieter_A_solide", "bieter_B_mittelstand", "bieter_C_premium", "bieter_D_schnellabriss"]
    files = [("tender", ("t.X83", (DEMO_DIR / "ausschreibung_schule_1972.X83").read_bytes()))]
    files += [("bids", (f"{n}.X84", (DEMO_DIR / f"{n}.X84").read_bytes())) for n in names]
    files += [("estimate", ("ks.X84", (DEMO_DIR / "kostenschaetzung_hochbauamt.X84").read_bytes()))]
    response = client.post("/api/cases", files=files)
    assert response.status_code == 201
    assert response.json()["analysis"]["estimate_total"] == "607947.00"


def test_demo_shows_where_the_estimate_comes_from(client: TestClient) -> None:
    basis = client.get("/api/cases/demo").json()["estimate_basis"]
    assert basis["synthetic"] is True
    assert basis["summary"]
    assert all(source["name"].endswith("(fiktiv)") for source in basis["sources"])
    categories = {c for source in basis["sources"] for c in source["categories"]}
    assert categories == {"01", "02", "03", "04", "05"}


def test_uploaded_case_has_no_mocked_estimate_basis(client: TestClient) -> None:
    files = [("tender", ("t.X83", (DEMO_DIR / "ausschreibung_schule_1972.X83").read_bytes()))]
    files += [
        ("bids", (f"{n}.X84", (DEMO_DIR / f"{n}.X84").read_bytes()))
        for n in ("bieter_A_solide", "bieter_B_mittelstand")
    ]
    assert client.post("/api/cases", files=files).json()["estimate_basis"] is None
