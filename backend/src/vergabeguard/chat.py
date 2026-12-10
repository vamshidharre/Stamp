from dataclasses import dataclass
from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, Field

from vergabeguard import fmt
from vergabeguard.claude_ai import ask, is_configured, numbers_in, only_known_numbers
from vergabeguard.law import load_law
from vergabeguard.review import Risk, Source, flag_facts
from vergabeguard.scoring import Analysis

MAX_QUESTION_CHARS = 1000
MAX_HISTORY_TURNS = 6
WORK_LOG = (
    "1. Preisspiegel berechnet: alle Angebote je Position nebeneinander, Summen und Rangfolge (Code).",
    "2. Preis-Hinweise gesetzt: Einheitspreise mit dem mittleren Angebot (Median) und der Kostenschätzung "
    "verglichen, auffällig niedrige und hohe Preise markiert (Code).",
    "3. Mögliche Kostenverschiebung je Bieter erkannt: niedrige und hohe Positionen desselben Bieters (Code).",
    "4. Leistungsverzeichnis auf Schadstoffrisiken gelesen, jede Fundstelle wörtlich zitiert "
    "(Claude, vom Code geprüft).",
    "5. Rechtsgrundlagen für das Aufklärungsschreiben bereitgestellt (geprüfte Auszüge).",
)


class ChatStatus(StrEnum):
    ANSWERED = "answered"
    OFFLINE = "offline"
    UNVERIFIED = "unverified"


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    text: str = Field(max_length=4000)


class ChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=MAX_QUESTION_CHARS)
    history: list[ChatTurn] = Field(default_factory=list, max_length=20)


class ChatAnswerOut(BaseModel):
    answer: str
    sources: list[str]


@dataclass(frozen=True)
class ChatAnswer:
    status: ChatStatus
    text: str
    sources: tuple[Source, ...]


def _bid_lines(analysis: Analysis) -> list[str]:
    lines = []
    for bid in sorted(analysis.bids, key=lambda b: b.rank):
        parts = [f"Rang {bid.rank}: {bid.bidder_id}, Summe {fmt.eur(bid.total)} EUR"]
        if bid.gap_to_next_pct is not None:
            parts.append(f"Abstand zum nächsten {fmt.pct(bid.gap_to_next_pct)} %")
        parts.append(f"Abweichung vom Median {fmt.pct(bid.deviation_from_median_pct)} %")
        if bid.deviation_from_estimate_pct is not None:
            parts.append(f"Abweichung von der Kostenschätzung {fmt.pct(bid.deviation_from_estimate_pct)} %")
        lines.append(", ".join(parts))
    return lines


def _shift_lines(analysis: Analysis) -> list[str]:
    return [
        f"{s.bidder_id}: niedrig OZ {', '.join(s.low_ozs)}, fehlend etwa {fmt.eur(s.shortfall)} EUR; "
        f"hoch OZ {', '.join(s.high_ozs)}, Aufschlag etwa {fmt.eur(s.surplus)} EUR"
        for s in analysis.cost_shifts
    ]


def _lv_sources(analysis: Analysis, risks: list[Risk]) -> dict[str, Source]:
    sources = {f"OZ {r.oz}": r.source for r in risks}
    for flag in analysis.flags:
        sources.setdefault(f"OZ {flag.oz}", Source("lv", f"OZ {flag.oz}", flag.short_text, ""))
    return sources


def case_facts(analysis: Analysis, risks: list[Risk]) -> str:
    law = load_law()
    estimate = f"{fmt.eur(analysis.estimate_total)} EUR" if analysis.estimate_total is not None else "keine"
    sections = [
        f"Projekt: {analysis.project_name}",
        "Bisherige Arbeitsschritte:\n" + "\n".join(WORK_LOG),
        "Angebote (Bieter nur als ID):\n" + "\n".join(_bid_lines(analysis)),
        f"Kostenschätzung der Vergabestelle gesamt: {estimate}",
        f"Abstand günstigstes zu zweitem Angebot: {fmt.pct(analysis.gap_lowest_to_second_pct)} %, "
        f"Warnstufe {analysis.alert.value}",
        "Preis-Hinweise:\n" + ("\n".join(flag_facts(analysis, f) for f in analysis.flags) or "keine"),
        "Mögliche Kostenverschiebungen:\n" + ("\n".join(_shift_lines(analysis)) or "keine"),
        "Schadstoffrisiken im LV:\n"
        + ("\n".join(f"OZ {r.oz}: {r.finding} Fehlt: {r.missing} Zitat: {r.source.quote}" for r in risks) or "keine"),
        "Rechtsgrundlagen:\n" + "\n".join(f"{s.id} | {s.cite} | {s.title}: {s.quote}" for s in law.sources),
    ]
    return "\n\n".join(sections)


def _history_text(history: list[ChatTurn]) -> str:
    turns = history[-MAX_HISTORY_TURNS:]
    return "\n".join(f"{'Sachbearbeiter' if t.role == 'user' else 'Assistent'}: {t.text}" for t in turns)


def _resolve_sources(refs: list[str], analysis: Analysis, risks: list[Risk]) -> tuple[Source, ...] | None:
    law = {s.id: s for s in load_law().sources}
    lv = _lv_sources(analysis, risks)
    resolved: list[Source] = []
    for ref in dict.fromkeys(r.strip() for r in refs):
        if ref in law:
            resolved.append(Source("law", law[ref].cite, law[ref].quote, law[ref].url))
        elif ref in lv:
            resolved.append(lv[ref])
        else:
            return None
    return tuple(resolved)


def answer_question(analysis: Analysis, risks: list[Risk], request: ChatRequest) -> ChatAnswer:
    if not is_configured():
        return ChatAnswer(ChatStatus.OFFLINE, "", ())
    facts = case_facts(analysis, risks)
    result = ask(
        "Du bist der Prüfassistent einer kommunalen Vergabestelle und hast die unten genannten Arbeitsschritte "
        "für diesen Vorgang erledigt. Beantworte Fragen des Sachbearbeiters nur anhand der Fakten. "
        "Antworte in der Sprache der Frage, knapp, höchstens fünf Sätze. Verwende nur Zahlen, die wörtlich in "
        "den Fakten stehen, im selben deutschen Format (Komma als Dezimalzeichen); rechne nichts selbst aus, "
        "keine Zahlwörter. Steht die Antwort nicht in den Fakten, "
        "sag das. Keine abschließende rechtliche Bewertung: Auffälligkeiten sind Fragen an den Bieter, keine "
        "Vorwürfe; die Entscheidung trifft der Mensch. Gib in sources die Belege an: Rechtsgrundlagen mit ihrer "
        "id (zum Beispiel vob_a_15_1) und LV-Positionen als 'OZ <Nummer>'.",
        f"Fakten (vom Code berechnet):\n{facts}\n\nBisheriges Gespräch:\n{_history_text(request.history) or '-'}"
        f"\n\nFrage: {request.question}",
        ChatAnswerOut,
    )
    if result is None:
        return ChatAnswer(ChatStatus.UNVERIFIED, "", ())
    sources = _resolve_sources(result.sources, analysis, risks)
    if sources is None or not only_known_numbers([result.answer], numbers_in(facts)):
        return ChatAnswer(ChatStatus.UNVERIFIED, "", ())
    return ChatAnswer(ChatStatus.ANSWERED, result.answer, sources)
