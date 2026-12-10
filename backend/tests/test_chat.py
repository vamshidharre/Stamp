from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient

from vergabeguard import chat
from vergabeguard.api import app, cases
from vergabeguard.chat import ChatAnswerOut, ChatRequest, ReviewTrail, answer_question, case_facts
from vergabeguard.fmt import pct
from vergabeguard.history import HistoryStore
from vergabeguard.review import explain_flags, tender_risks
from vergabeguard.scenario import load_demo, load_demo_estimate
from vergabeguard.scoring import Analysis, analyse


@pytest.fixture
def demo(monkeypatch: pytest.MonkeyPatch) -> Analysis:
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    tender, bids = load_demo()
    return analyse(tender, bids, load_demo_estimate())


@pytest.fixture
def client(monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    cases.clear()
    yield TestClient(app)
    cases.clear()


def _fake_claude(monkeypatch: pytest.MonkeyPatch, answer: ChatAnswerOut) -> None:
    monkeypatch.setenv("ANTHROPIC_API_KEY", "test-only")
    monkeypatch.setattr(chat, "ask", lambda *_args: answer)


def _risks() -> list:
    return tender_risks(load_demo()[0])


def test_chat_without_key_is_offline(client: TestClient) -> None:
    body = client.post("/api/cases/demo/chat", json={"question": "Warum ist Bieter D auffällig?"}).json()
    assert body == {"status": "offline", "text": "", "sources": []}


def test_chat_rejects_empty_question(client: TestClient) -> None:
    assert client.post("/api/cases/demo/chat", json={"question": ""}).status_code == 422


def test_facts_hold_no_bidder_names(demo: Analysis) -> None:
    facts = case_facts(demo, _risks())
    for bid in demo.bids:
        assert bid.bidder_name not in facts
        assert bid.bidder_id in facts
    assert "vob_a_15_1" in facts
    assert "Arbeitsschritte" in facts


def test_answer_with_known_numbers_and_sources(demo: Analysis, monkeypatch: pytest.MonkeyPatch) -> None:
    gap = pct(demo.gap_lowest_to_second_pct)
    _fake_claude(
        monkeypatch,
        ChatAnswerOut(answer=f"Der Abstand beträgt {gap} %. Aufklärung ist möglich.", sources=["vob_a_15_1"]),
    )
    result = answer_question(demo, _risks(), ChatRequest(question="Wie groß ist der Abstand?"))
    assert result.status == "answered"
    assert [s.ref for s in result.sources] == ["§ 15 Abs. 1 Nr. 1 VOB/A"]
    assert result.sources[0].url


def test_answer_with_lv_source_quotes_the_tender(demo: Analysis, monkeypatch: pytest.MonkeyPatch) -> None:
    risk = _risks()[0]
    _fake_claude(monkeypatch, ChatAnswerOut(answer="Siehe die Position.", sources=[f"OZ {risk.oz}"]))
    result = answer_question(demo, _risks(), ChatRequest(question="Wo steht Asbest?"))
    assert result.sources == (risk.source,)


@pytest.mark.parametrize(
    "answer",
    [
        ChatAnswerOut(answer="Das Angebot ist 987654 EUR zu teuer.", sources=[]),
        ChatAnswerOut(answer="Das Angebot ist doppelt so teuer.", sources=[]),
        ChatAnswerOut(answer="The bid costs twice the middle bid.", sources=[]),
        ChatAnswerOut(answer="That price is three times higher.", sources=[]),
        ChatAnswerOut(answer="Siehe Gesetz.", sources=["erfundene_norm"]),
    ],
)
def test_unchecked_answers_are_withheld(demo: Analysis, monkeypatch: pytest.MonkeyPatch, answer: ChatAnswerOut) -> None:
    _fake_claude(monkeypatch, answer)
    result = answer_question(demo, _risks(), ChatRequest(question="Frage"))
    assert result.status == "unverified"
    assert result.text == ""


def test_facts_explain_the_review_rules(demo: Analysis) -> None:
    facts = case_facts(demo, _risks())
    assert "Prüfregeln" in facts
    assert "25,0 % des Vergleichspreises" in facts
    assert "200,0 % des Vergleichspreises" in facts
    assert "keine gesetzlichen Grenzen" in facts


def test_work_log_and_history_come_from_this_case(demo: Analysis) -> None:
    store = HistoryStore()
    trail = ReviewTrail(
        explanations=explain_flags(demo),
        histories=[store.summary(b.bidder_id, b.bidder_name) for b in demo.bids],
    )
    facts = case_facts(demo, _risks(), trail)
    assert f"{len(demo.flags)} Hinweise" in facts
    assert "Stichwortregel" in facts
    assert f"0 von Claude (Zahlen vom Code geprüft), {len(demo.flags)} aus Textbausteinen" in facts
    assert "Erfahrungsregister (Bieter nur als ID)" in facts
    assert all(b.bidder_name not in facts for b in demo.bids)
