from collections.abc import Sequence
from dataclasses import dataclass
from enum import StrEnum
from typing import Literal

from pydantic import BaseModel, Field

from vergabeguard import fmt
from vergabeguard.claude_ai import ask, is_configured, numbers_in, only_known_numbers
from vergabeguard.history import REVIEW_DELAY_COUNT, REVIEW_DELAY_DAYS, REVIEW_OVERRUN_PCT, BidderHistory
from vergabeguard.law import load_law
from vergabeguard.review import Explanation, Risk, Source, flag_facts
from vergabeguard.scoring import (
    DUMPING_ABSOLUTE,
    DUMPING_RATIO,
    ESTIMATE_GAP,
    MARKUP_RATIO,
    REVIEW_GAP_AMBER,
    REVIEW_GAP_RED,
    Analysis,
)

MAX_QUESTION_CHARS = 1000
MAX_HISTORY_TURNS = 6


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


@dataclass(frozen=True)
class ReviewTrail:
    explanations: Sequence[Explanation] = ()
    histories: Sequence[BidderHistory] = ()


def review_rules() -> list[str]:
    return [
        f"Warnstufe: gelb ab {fmt.pct(REVIEW_GAP_AMBER)} % Abstand des günstigsten Angebots zum zweiten, "
        f"rot über {fmt.pct(REVIEW_GAP_RED)} %.",
        f"Preis zu niedrig: Einheitspreis höchstens {fmt.eur(DUMPING_ABSOLUTE)} EUR oder unter "
        f"{fmt.pct(DUMPING_RATIO * 100)} % des Vergleichspreises.",
        f"Preis zu hoch: Einheitspreis über {fmt.pct(MARKUP_RATIO * 100)} % des Vergleichspreises.",
        "Vergleichspreise: das mittlere Angebot (Median aller Bieter, ab drei Preisen je Position) und die "
        "Kostenschätzung der Vergabestelle, wenn vorhanden. Jeder Hinweis nennt, welcher Vergleich ihn ausgelöst hat.",
        f"Gesamtsumme mehr als {fmt.pct(ESTIMATE_GAP)} % unter oder über der Kostenschätzung wird markiert.",
        "Kostenverschiebung: derselbe Bieter hat zu niedrige und zu hohe Preise. Das ist eine Frage an den Bieter.",
        "Schadstoffrisiko: ein Material im LV-Text kann Schadstoffe enthalten, und das LV hat keine Position nach "
        "TRGS 519 oder zur Schadstoffsanierung.",
        f"Erfahrungsregister (§ 16b VOB/A): Prüfhinweis ab durchschnittlich {fmt.pct(REVIEW_OVERRUN_PCT)} % "
        f"Kostenüberschreitung, ab {REVIEW_DELAY_COUNT} verspäteten Projekten oder ab durchschnittlich "
        f"{REVIEW_DELAY_DAYS} Tagen Verzug; kein automatischer Ausschluss.",
        "Alle Schwellen sind eigene Prüfauslöser der Vergabestelle, keine gesetzlichen Grenzen.",
    ]


def work_log(analysis: Analysis, risks: Sequence[Risk], trail: ReviewTrail) -> list[str]:
    by_claude = sum(1 for e in trail.explanations if e.by_claude)
    risk_source = "Claude, Zitate vom Code wörtlich geprüft" if any(r.by_claude for r in risks) else "Stichwortregel"
    reference = (
        "mittleres Angebot und Kostenschätzung"
        if analysis.estimate_total is not None
        else "mittleres Angebot (keine Kostenschätzung hochgeladen)"
    )
    steps = [
        f"Preisspiegel berechnet: {len(analysis.bids)} Angebote je Position nebeneinander, Summen und Rangfolge "
        "(Code).",
        f"Preis-Hinweise gesetzt mit Vergleich gegen {reference}: {len(analysis.flags)} Hinweise (Code).",
        f"Kostenverschiebungen je Bieter geprüft: {len(analysis.cost_shifts)} gefunden (Code).",
        f"Leistungsverzeichnis auf Schadstoffrisiken gelesen ({risk_source}): {len(risks)} Risiken.",
        f"Erklärungen zu den Hinweisen: {by_claude} von Claude (Zahlen vom Code geprüft), "
        f"{len(trail.explanations) - by_claude} aus Textbausteinen.",
        f"Erfahrungsregister für {len(trail.histories)} Bieter ausgewertet (Code).",
        "Rechtsgrundlagen für das Aufklärungsschreiben bereitgestellt (geprüfte Auszüge).",
    ]
    return [f"{index}. {step}" for index, step in enumerate(steps, start=1)]


def _history_lines(histories: Sequence[BidderHistory]) -> list[str]:
    lines = []
    for entry in histories:
        overrun = (
            f", Kostenüberschreitung im Schnitt {fmt.pct(entry.avg_overrun_pct)} %"
            if entry.avg_overrun_pct is not None
            else ""
        )
        lines.append(
            f"{entry.bidder_id}: {entry.project_count} Vorprojekte{overrun}, {entry.delayed_count} verspätet, "
            f"Verzug im Schnitt {entry.avg_delay_days} Tage, Status {entry.status}"
        )
    return lines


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


def case_facts(analysis: Analysis, risks: list[Risk], trail: ReviewTrail | None = None) -> str:
    trail = trail or ReviewTrail()
    law = load_law()
    estimate = f"{fmt.eur(analysis.estimate_total)} EUR" if analysis.estimate_total is not None else "keine"
    sections = [
        f"Projekt: {analysis.project_name}",
        "Prüfregeln (danach wurde markiert):\n" + "\n".join(review_rules()),
        "Bisherige Arbeitsschritte (aus dem Ergebnis dieses Vorgangs):\n" + "\n".join(work_log(analysis, risks, trail)),
        "Angebote (Bieter nur als ID):\n" + "\n".join(_bid_lines(analysis)),
        f"Kostenschätzung der Vergabestelle gesamt: {estimate}",
        f"Abstand günstigstes zu zweitem Angebot: {fmt.pct(analysis.gap_lowest_to_second_pct)} %, "
        f"Warnstufe {analysis.alert.value}",
        "Preis-Hinweise:\n" + ("\n".join(flag_facts(analysis, f) for f in analysis.flags) or "keine"),
        "Mögliche Kostenverschiebungen:\n" + ("\n".join(_shift_lines(analysis)) or "keine"),
        "Schadstoffrisiken im LV:\n"
        + ("\n".join(f"OZ {r.oz}: {r.finding} Fehlt: {r.missing} Zitat: {r.source.quote}" for r in risks) or "keine"),
        "Erfahrungsregister (Bieter nur als ID):\n" + ("\n".join(_history_lines(trail.histories)) or "keine Einträge"),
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


def answer_question(
    analysis: Analysis, risks: list[Risk], request: ChatRequest, trail: ReviewTrail | None = None
) -> ChatAnswer:
    if not is_configured():
        return ChatAnswer(ChatStatus.OFFLINE, "", ())
    facts = case_facts(analysis, risks, trail)
    result = ask(
        "Du bist der Prüfassistent einer kommunalen Vergabestelle und hast die unten genannten Arbeitsschritte "
        "für diesen Vorgang erledigt. Die Prüfregeln sagen, nach welchen Schwellen du markiert hast: "
        "erkläre damit, warum etwas markiert wurde. Beantworte Fragen des Sachbearbeiters nur anhand der Fakten. "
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
