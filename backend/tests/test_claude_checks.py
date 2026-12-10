import pytest
from pydantic import BaseModel

from vergabeguard import review
from vergabeguard.claude_ai import only_known_numbers
from vergabeguard.review import ExplanationOut, ExplanationsOut, RiskOut, RisksOut, explain_flags, tender_risks
from vergabeguard.scenario import load_demo
from vergabeguard.scoring import analyse

FLOOR_FLEX_QUOTE = "Bodenbeläge aus Floor-Flex-Platten 25 x 25 cm einschl. schwarzem Kleber von Estrich entfernen"


def _claude_answers(monkeypatch: pytest.MonkeyPatch, answer: BaseModel) -> None:
    monkeypatch.setattr(review, "ask", lambda _system, _prompt, _schema: answer)


def test_number_words_are_rejected() -> None:
    assert not only_known_numbers(["Der Preis ist fast dreimal so hoch."], set())
    assert not only_known_numbers(["Mehr als doppelt so teuer."], set())
    assert only_known_numbers(["Einfach und maximal klar, ohne Merkmal."], set())


def test_risk_with_unsourced_number_falls_back(monkeypatch: pytest.MonkeyPatch) -> None:
    risk = RiskOut(
        oz="02.0010", finding="Asbest möglich.", quote=FLOOR_FLEX_QUOTE, missing="Entsorgung AVV 17 06 05 fehlt."
    )
    _claude_answers(monkeypatch, RisksOut(risks=[risk]))
    tender, _ = load_demo()
    assert not any(r.by_claude for r in tender_risks(tender))


def test_risk_with_known_numbers_is_kept(monkeypatch: pytest.MonkeyPatch) -> None:
    risk = RiskOut(
        oz="02.0010", finding="Baujahr 1972: Asbest möglich.", quote=FLOOR_FLEX_QUOTE, missing="TRGS 519 fehlt."
    )
    _claude_answers(monkeypatch, RisksOut(risks=[risk]))
    tender, _ = load_demo()
    assert [(r.oz, r.by_claude) for r in tender_risks(tender)] == [("02.0010", True)]


def test_explanation_with_number_of_another_flag_falls_back(monkeypatch: pytest.MonkeyPatch) -> None:
    analysis = analyse(*load_demo())
    first, second = analysis.flags[0], analysis.flags[1]
    assert second.median_unit_price is not None
    other_number = review.fmt.eur(second.median_unit_price)
    text = f"Der Median liegt bei {other_number} EUR."
    _claude_answers(monkeypatch, ExplanationsOut(items=[ExplanationOut(flag_id=first.flag_id, text=text)]))
    explanation = next(e for e in explain_flags(analysis) if e.flag_id == first.flag_id)
    assert not explanation.by_claude


def test_keyword_risks_without_key_find_mineral_fibre(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    tender, _ = load_demo()
    assert {r.oz for r in tender_risks(tender)} == {"02.0010", "02.0020", "02.0060"}
