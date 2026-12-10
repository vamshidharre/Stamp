from collections.abc import Iterator
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient

from vergabeguard.api import app, cases
from vergabeguard.claude_ai import only_known_numbers
from vergabeguard.demo_data import DEMO_DIR, TRAP_DUMPING
from vergabeguard.fmt import eur
from vergabeguard.law import load_law
from vergabeguard.review import tender_risks
from vergabeguard.scenario import load_demo

TRAP = "bieter_D_schnellabriss"


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    cases.clear()
    yield TestClient(app)
    cases.clear()


def test_demo_case_flags_trap_bidder(client: TestClient) -> None:
    body = client.get("/api/cases/demo").json()
    analysis = body["analysis"]
    assert analysis["lowest_bidder_id"] == TRAP
    assert analysis["alert"] == "red"
    assert len(body["items"]) == 24
    assert set(body["items"][0]["prices"]) == {b["bidder_id"] for b in analysis["bids"]}


def test_risks_quote_the_tender_text(client: TestClient) -> None:
    risks = client.get("/api/cases/demo/risks").json()
    ozs = {r["oz"] for r in risks}
    assert {"02.0010", "02.0060"} <= ozs
    assert all(r["source"]["quote"] for r in risks)


def test_risk_sources_point_to_their_item(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    tender, _ = load_demo()
    texts = {i.oz: f"{i.short_text} {i.long_text}" for i in tender.items}
    for risk in tender_risks(tender):
        assert risk.source.ref == f"OZ {risk.oz}"
        assert risk.source.quote in texts[risk.oz]


def test_explanations_cover_every_flag(client: TestClient) -> None:
    flags = client.get("/api/cases/demo").json()["analysis"]["flags"]
    explanations = client.get("/api/cases/demo/explanations").json()
    assert [e["flag_id"] for e in explanations] == [f["flag_id"] for f in flags]


def test_letter_uses_only_confirmed_flags(client: TestClient) -> None:
    confirmed = [f"{TRAP}:{oz}" for oz in sorted(TRAP_DUMPING)][:2]
    letter = client.post("/api/cases/demo/letter", json={"bidder_id": TRAP, "flag_ids": confirmed}).json()
    assert letter["flag_ids"] == confirmed
    assert "§ 15 Abs. 1 Nr. 1" in letter["subject"]
    assert "ENTWURF" in letter["body"]
    law_cites = {s["ref"] for s in letter["sources"] if s["kind"] == "law"}
    assert law_cites == {"§ 15 Abs. 1 Nr. 1 VOB/A", "§ 16d Abs. 1 Nr. 2 VOB/A", "§ 15 Abs. 2 VOB/A"}


def test_letter_without_confirmed_flags_is_rejected(client: TestClient) -> None:
    response = client.post("/api/cases/demo/letter", json={"bidder_id": TRAP, "flag_ids": []})
    assert response.status_code == 422


def test_upload_rejects_other_file_types(client: TestClient) -> None:
    files = [("tender", ("x.pdf", b"x")), ("bids", ("a.X84", b"x"))]
    assert client.post("/api/cases", files=files).status_code == 422


def test_upload_of_demo_files_matches_demo(client: TestClient) -> None:
    files = [("tender", ("t.X83", (DEMO_DIR / "ausschreibung_schule_1972.X83").read_bytes()))]
    files += [("bids", (p.name, p.read_bytes())) for p in sorted(DEMO_DIR.glob("*.X84"))]
    response = client.post("/api/cases", files=files)
    assert response.status_code == 201
    assert response.json()["analysis"]["lowest_bidder_id"] == TRAP


@pytest.mark.parametrize("content", [b"not xml", b"", b"<x/>"])
def test_upload_of_unreadable_bid_is_422(client: TestClient, content: bytes) -> None:
    tender = (DEMO_DIR / "ausschreibung_schule_1972.X83").read_bytes()
    good = (DEMO_DIR / "bieter_A_solide.X84").read_bytes()
    files = [("tender", ("t.X83", tender)), ("bids", ("a.X84", good)), ("bids", ("b.X84", content))]
    response = client.post("/api/cases", files=files)
    assert response.status_code == 422
    assert response.json()["detail"]["params"]["file"] == "b.X84"


def test_upload_of_tender_without_prices_as_bid_is_422(client: TestClient) -> None:
    tender = (DEMO_DIR / "ausschreibung_schule_1972.X83").read_bytes()
    files = [("tender", ("t.X83", tender)), ("bids", ("a.X84", tender)), ("bids", ("b.X84", tender))]
    assert client.post("/api/cases", files=files).status_code == 422


@pytest.mark.parametrize(
    ("field", "extra_oz", "code"),
    [
        ("tender", "01.0010", "duplicate_item"),
        ("bids", "01.0010", "duplicate_item"),
        ("estimate", "01.0010", "duplicate_item"),
        ("bids", "01.9990", "unexpected_items"),
        ("estimate", "01.9990", "unexpected_items"),
    ],
)
def test_upload_rejects_duplicate_and_unmatched_items(client: TestClient, field: str, extra_oz: str, code: str) -> None:
    tender = (DEMO_DIR / "ausschreibung_schule_1972.X83").read_bytes()
    bid = (DEMO_DIR / "bieter_A_solide.X84").read_bytes()
    source = tender if field == "tender" else bid
    start = source.index(b'<Item ID="I1"')
    end = source.index(b"</Item>", start) + len(b"</Item>")
    extra = source[start:end].replace(b'ID="I1"', b'ID="I999"').replace(b"01.0010", extra_oz.encode(), 1)
    changed = source[:end] + extra + source[end:]
    files = [
        ("tender", ("t.X83", changed if field == "tender" else tender)),
        ("bids", ("a.X84", bid)),
        ("bids", ("b.X84", changed if field == "bids" else bid)),
    ]
    if field == "estimate":
        files.append(("estimate", ("estimate.X84", changed)))

    response = client.post("/api/cases", files=files)
    assert response.status_code == 422
    detail = response.json()["detail"]
    assert detail["code"] == code
    filename = {"bids": "b.X84", "estimate": "estimate.X84", "tender": "t.X83"}[field]
    assert detail["params"]["file"] == (filename if code == "duplicate_item" else filename.removesuffix(".X84"))
    assert detail["params"]["items"] == extra_oz


def test_unknown_case_is_404(client: TestClient) -> None:
    response = client.get("/api/cases/nope")
    assert response.status_code == 404
    assert response.json()["detail"]["code"] == "unknown_case"


def test_number_guard() -> None:
    assert only_known_numbers(["OZ 01.0010 kostet 1,00 EUR"], {"01.0010", "1,00"})
    assert not only_known_numbers(["Ersparnis 12.345,00 EUR"], {"1,00"})


def test_german_money_format() -> None:
    assert eur(Decimal("456546.4")) == "456.546,40"


def test_every_law_source_has_version_and_title() -> None:
    for source in load_law().sources:
        assert source.level
        assert source.title
        assert source.version
        assert source.url.startswith("https://")


def test_law_store_has_sources_for_letter() -> None:
    law = load_law()
    for source_id in ("vob_a_15_1", "vob_a_15_2", "vob_a_16d_1_2", "by_kommunal_1_1_1"):
        assert law.get(source_id).url.startswith("https://")


def test_bid_file_in_tender_field_is_422(client: TestClient) -> None:
    bid = (DEMO_DIR / "bieter_A_solide.X84").read_bytes()
    files = [("tender", ("a.X84", bid)), ("bids", ("b.X84", bid)), ("bids", ("c.X84", bid))]
    response = client.post("/api/cases", files=files)
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "wrong_file_type"
    assert response.json()["detail"]["params"]["suffix"] == ".X83"


def test_duplicate_bid_names_are_422(client: TestClient) -> None:
    tender = (DEMO_DIR / "ausschreibung_schule_1972.X83").read_bytes()
    bid = (DEMO_DIR / "bieter_A_solide.X84").read_bytes()
    files = [("tender", ("t.X83", tender)), ("bids", ("a.X84", bid)), ("bids", ("a.X84", bid))]
    response = client.post("/api/cases", files=files)
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "duplicate_file"


def test_markup_only_letter_does_not_cite_low_price_rule(client: TestClient) -> None:
    flags = client.get("/api/cases/demo").json()["analysis"]["flags"]
    markup = [f["flag_id"] for f in flags if f["bidder_id"] == TRAP and f["kind"] == "markup"]
    letter = client.post("/api/cases/demo/letter", json={"bidder_id": TRAP, "flag_ids": markup}).json()
    cites = [s["ref"] for s in letter["sources"] if s["kind"] == "law"]
    assert "§ 16d Abs. 1 Nr. 2 VOB/A" not in cites
    assert "16d" not in letter["subject"]
