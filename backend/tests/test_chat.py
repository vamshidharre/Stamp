from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from vergabeguard import chat
from vergabeguard.api import app, cases
from vergabeguard.chat import CaseContext, ChatOut, ChatRequest, ChatSourceOut, ChatTurn, checked_reply, dossier
from vergabeguard.law import load_law
from vergabeguard.review import explain_flags, tender_risks
from vergabeguard.scenario import load_demo, load_demo_estimate
from vergabeguard.scoring import analyse


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    cases.clear()
    yield TestClient(app)
    cases.clear()


@pytest.fixture
def context(monkeypatch: pytest.MonkeyPatch) -> CaseContext:
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    tender, bids = load_demo()
    analysis = analyse(tender, bids, load_demo_estimate())
    return CaseContext(analysis, tender_risks(tender), explain_flags(analysis), [], load_law())


def _out(text: str, *sources: tuple[str, str]) -> ChatOut:
    return ChatOut(answer=text, sources=[ChatSourceOut.model_validate({"kind": k, "ref": r}) for k, r in sources])


def test_chat_without_key_reports_unavailable(client: TestClient) -> None:
    response = client.post("/api/cases/demo/chat", json={"messages": [{"role": "user", "content": "Warum rot?"}]})
    assert response.status_code == 200
    assert response.json() == {"status": "unavailable", "answer": "", "sources": []}


def test_chat_rejects_empty_messages(client: TestClient) -> None:
    assert client.post("/api/cases/demo/chat", json={"messages": []}).status_code == 422


def test_dossier_has_rules_log_and_ids_not_names(context: CaseContext) -> None:
    text = dossier(context)
    assert "Prüfregeln" in text
    assert "Prüfprotokoll" in text
    assert "[law vob_a_16d_1_2]" in text
    assert all(f"[flag {f.flag_id}]" in text for f in context.analysis.flags)
    assert all(b.bidder_name not in text for b in context.analysis.bids)


def test_answer_with_known_numbers_and_source_passes(context: CaseContext) -> None:
    flag = context.analysis.flags[0]
    facts = dossier(context)
    reply = checked_reply(context, _out(f"OZ {flag.oz} ist auffällig.", ("flag", flag.flag_id)), facts)
    assert reply.status == "claude"
    assert reply.sources[0].label == f"OZ {flag.oz}"


@pytest.mark.parametrize(
    "text",
    ["Der Preis ist 123456,78 EUR zu niedrig.", "The price is twice the median.", "Doppelt so teuer.", "  "],
)
def test_unchecked_answer_is_withheld(context: CaseContext, text: str) -> None:
    flag = context.analysis.flags[0]
    reply = checked_reply(context, _out(text, ("flag", flag.flag_id)), dossier(context))
    assert reply.status == "unchecked"
    assert reply.answer == ""


def test_answer_without_known_source_is_withheld(context: CaseContext) -> None:
    reply = checked_reply(context, _out("Siehe Akte.", ("flag", "erfunden"), ("law", "bgb_1")), dossier(context))
    assert reply.status == "unchecked"


def test_history_turns_are_merged_and_start_with_user(context: CaseContext, monkeypatch: pytest.MonkeyPatch) -> None:
    sent: list[list[dict[str, str]]] = []

    def fake(_system: str, messages: list[dict[str, str]], _schema: type[ChatOut]) -> ChatOut:
        sent.append(messages)
        return _out("Siehe Rechtsquelle.", ("law", "vob_a_15_1"))

    monkeypatch.setattr(chat, "is_configured", lambda: True)
    monkeypatch.setattr(chat, "converse", fake)
    turns = [
        ChatTurn(role="assistant", content="Hallo"),
        ChatTurn(role="user", content="Erste Frage"),
        ChatTurn(role="user", content="Zweite Frage"),
    ]
    reply = chat.answer(context, ChatRequest(messages=turns, locale="en"))
    roles = [m["role"] for m in sent[0]]
    assert roles == ["user", "assistant", "user"]
    assert "Zweite Frage" in sent[0][-1]["content"]
    assert reply.status == "claude"
    assert reply.sources[0].label == "§ 15 Abs. 1 Nr. 1 VOB/A"
