from collections.abc import Iterator
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient

from vergabeguard.api import app, cases, history_store
from vergabeguard.gaeb_io import Bid, Tender, TenderItem
from vergabeguard.scoring import analyse


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    cases.clear()
    history_store.reset()
    yield TestClient(app)
    cases.clear()
    history_store.reset()


def test_demo_history_flags_trap_bidder_for_review(client: TestClient) -> None:
    summary = history_store.summary("bieter_D_schnellabriss", "Schnellabriss Muster GmbH (fiktiv)")
    assert summary.status == "review"
    assert summary.project_count == 3
    assert summary.avg_overrun_pct == Decimal("34.0")
    assert summary.delayed_count == 2
    assert summary.avg_delay_days > 0
    assert all(r.synthetic for r in summary.records)

    response = client.get("/api/cases/demo/history")
    assert response.status_code == 200
    by_id = {entry["bidder_id"]: entry for entry in response.json()}
    trap = by_id["bieter_D_schnellabriss"]
    assert trap["status"] == "review"
    assert trap["project_count"] == 3
    assert trap["avg_overrun_pct"] == "34.0"
    assert trap["delayed_count"] == 2
    assert by_id["bieter_A_solide"]["status"] == "ok"


def test_record_outcome_updates_bidder_history(client: TestClient) -> None:
    payload = {
        "bidder_id": "firma_neu",
        "bidder_name": "Neue Bau GmbH (fiktiv)",
        "project_title": "Sanierung Dach Kita Nord (fiktiv)",
        "year": 2026,
        "awarded_total": "100000.00",
        "final_total": "125000.00",
        "delay_days": 35,
        "note": "Nachträge nach Dachöffnung.",
    }
    created = client.post("/api/history", json=payload)
    assert created.status_code == 201
    body = created.json()
    assert body["project_count"] == 1
    assert body["avg_overrun_pct"] == "25.0"
    assert body["delayed_count"] == 1
    assert body["status"] == "review"
    assert body["records"][0]["synthetic"] is False


def test_record_outcome_rejects_invalid_values(client: TestClient) -> None:
    bad = {
        "bidder_id": "firma_x",
        "bidder_name": "Firma X",
        "project_title": "   ",
        "year": 2026,
        "awarded_total": "0",
        "final_total": "100",
        "delay_days": 0,
        "note": "",
    }
    response = client.post("/api/history", json=bad)
    assert response.status_code == 422
    assert response.json()["detail"]["code"] == "history_invalid_award"


def test_zero_qty_heading_item_without_price_is_allowed() -> None:
    tender = Tender(
        "Realbau",
        (
            TenderItem("01.0000", "Hinweistext", "", Decimal("0"), ""),
            TenderItem("01.0010", "Erdarbeiten", "", Decimal("10"), "m3"),
        ),
    )
    bids = [
        Bid("a", "A", {"01.0010": Decimal("50.00")}),
        Bid("b", "B", {"01.0010": Decimal("55.00")}),
    ]
    analysis = analyse(tender, bids)
    assert analysis.bids[0].total == Decimal("500.00")
