from decimal import Decimal

import pytest
from fastapi.testclient import TestClient

from vergabeguard import grouping
from vergabeguard.api import app, cases
from vergabeguard.gaeb_io import Tender, TenderItem
from vergabeguard.grouping import GroupOut, GroupsOut, apply_group_feedback, group_items
from vergabeguard.scenario import load_demo


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch) -> TestClient:
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    cases.clear()
    return TestClient(app)


def test_demo_fallback_grouping_covers_all_items(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    tender, _ = load_demo()
    result = group_items(tender)
    assert not result.by_claude
    assert not result.user_corrected
    assert len(result.groups) == 5
    grouped_ozs = [oz for group in result.groups for oz in group.ozs]
    assert len(grouped_ozs) == len(tender.items)
    assert set(grouped_ozs) == {item.oz for item in tender.items}


def test_claude_grouping_with_missing_oz_falls_back(monkeypatch: pytest.MonkeyPatch) -> None:
    tender, _ = load_demo()
    incomplete = GroupsOut(groups=[GroupOut(label="Abbruch", rationale="Test", ozs=["01.0010"])])
    monkeypatch.setattr(grouping, "ask", lambda _system, _prompt, _schema: incomplete)
    result = group_items(tender)
    assert not result.by_claude
    assert len({oz for g in result.groups for oz in g.ozs}) == len(tender.items)


def test_claude_grouping_with_full_partition_is_kept(monkeypatch: pytest.MonkeyPatch) -> None:
    tender = Tender(
        "Test",
        (
            TenderItem("1", "Baustelle einrichten", "", Decimal("1"), "psch"),
            TenderItem("2", "Abbruch Wand", "", Decimal("10"), "m2"),
            TenderItem("3", "Bauschutt entsorgen", "", Decimal("5"), "t"),
        ),
    )
    valid = GroupsOut(
        groups=[
            GroupOut(label="Einrichtung", rationale="Vorbereitung.", ozs=["1"]),
            GroupOut(label="Rückbau & Entsorgung", rationale="Abbruch plus Abfuhr.", ozs=["3", "2"]),
        ]
    )
    monkeypatch.setattr(grouping, "ask", lambda _system, _prompt, _schema: valid)
    result = group_items(tender)
    assert result.by_claude
    assert [g.label for g in result.groups] == ["Einrichtung", "Rückbau & Entsorgung"]
    assert result.groups[1].ozs == ("2", "3")


def test_feedback_moves_item_and_creates_new_group(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    tender, _ = load_demo()
    initial = group_items(tender)
    moved = apply_group_feedback(
        tender,
        initial,
        oz="02.0060",
        target_group_id="disposal",
        note="Faserzement gehört zur Entsorgung.",
    )
    assert moved.user_corrected
    assert moved.feedback_note == "Faserzement gehört zur Entsorgung."
    disposal = next(g for g in moved.groups if g.group_id == "disposal")
    assert "02.0060" in disposal.ozs
    stripout = next(g for g in moved.groups if g.group_id == "stripout")
    assert "02.0060" not in stripout.ozs

    custom = apply_group_feedback(tender, moved, oz="02.0010", new_label="Schadstoffsanierung")
    assert any(g.label == "Schadstoffsanierung" and g.ozs == ("02.0010",) for g in custom.groups)


def test_groups_endpoints_and_reset(client: TestClient) -> None:
    response = client.get("/api/cases/demo/groups")
    assert response.status_code == 200
    body = response.json()
    assert len(body["groups"]) == 5
    assert not body["user_corrected"]

    feedback = client.post(
        "/api/cases/demo/groups/feedback",
        json={"oz": "02.0060", "target_group_id": "disposal", "note": "Faserzement in Entsorgung"},
    )
    assert feedback.status_code == 200
    updated = feedback.json()
    assert updated["user_corrected"]
    assert "02.0060" in next(g["ozs"] for g in updated["groups"] if g["group_id"] == "disposal")

    bad = client.post("/api/cases/demo/groups/feedback", json={"oz": "99.9999", "target_group_id": "disposal"})
    assert bad.status_code == 422

    reset = client.post("/api/cases/demo/groups/feedback", json={"reset": True})
    assert reset.status_code == 200
    assert not reset.json()["user_corrected"]
