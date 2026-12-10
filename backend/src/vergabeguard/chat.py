import re
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Literal

from anthropic.types.beta import BetaMessageParam as MessageParam
from pydantic import BaseModel, Field

from vergabeguard import fmt
from vergabeguard.claude_ai import converse, is_configured, numbers_in, only_known_numbers
from vergabeguard.history import REVIEW_DELAY_COUNT, REVIEW_DELAY_DAYS, REVIEW_OVERRUN_PCT, BidderHistory
from vergabeguard.law import LawStore
from vergabeguard.review import Explanation, Risk
from vergabeguard.scoring import (
    DUMPING_ABSOLUTE,
    DUMPING_RATIO,
    ESTIMATE_GAP,
    MARKUP_RATIO,
    REVIEW_GAP_AMBER,
    REVIEW_GAP_RED,
    Analysis,
    Flag,
    FlagKind,
)

MAX_TURNS = 10
MAX_MESSAGE_CHARS = 2000
ENGLISH_NUMBER_WORD = re.compile(
    r"\b(?:twice|double[sd]?|triple[sd]?|half|halve[sd]?|quarter|thrice|(?:two|three|four|five|ten)[- ]?fold|"
    r"(?:two|three|four|five|ten) times)\b",
    re.IGNORECASE,
)
LANGUAGE_NAMES = {"de": "Deutsch", "en": "Englisch"}
SourceKind = Literal["flag", "law", "risk"]
ChatStatus = Literal["claude", "unavailable", "unchecked"]


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=MAX_MESSAGE_CHARS)


class ChatRequest(BaseModel):
    messages: list[ChatTurn] = Field(min_length=1)
    locale: Literal["de", "en"] = "de"


class ChatSourceOut(BaseModel):
    kind: SourceKind
    ref: str


class ChatOut(BaseModel):
    answer: str
    sources: list[ChatSourceOut]


@dataclass(frozen=True)
class ChatSource:
    kind: SourceKind
    ref: str
    label: str
    quote: str
    url: str


@dataclass(frozen=True)
class ChatReply:
    status: ChatStatus
    answer: str
    sources: tuple[ChatSource, ...]


@dataclass(frozen=True)
class CaseContext:
    analysis: Analysis
    risks: Sequence[Risk]
    explanations: Sequence[Explanation]
    histories: Sequence[BidderHistory]
    law: LawStore


def _rules() -> list[str]:
    return [
        f"Ampel: gelb ab {fmt.pct(REVIEW_GAP_AMBER)} % Abstand des günstigsten Angebots zu Rang 2, "
        f"rot über {fmt.pct(REVIEW_GAP_RED)} %.",
        f"Zu niedrig: Einheitspreis höchstens {fmt.eur(DUMPING_ABSOLUTE)} EUR oder unter "
        f"{fmt.pct(DUMPING_RATIO * 100)} % des Referenzpreises.",
        f"Zu hoch: Einheitspreis über {fmt.pct(MARKUP_RATIO * 100)} % des Referenzpreises.",
        "Referenzpreise: mittleres Angebot (Median aller Bieter, ab drei Preisen) und die Kostenschätzung der "
        "Vergabestelle, wenn hochgeladen. Jeder Hinweis nennt, welche Referenz ihn ausgelöst hat.",
        f"Gesamtsumme mehr als {fmt.pct(ESTIMATE_GAP)} % unter oder über der Kostenschätzung wird markiert.",
        "Kostenverschiebung (Mischkalkulation): ein Bieter hat zugleich zu niedrige und zu hohe Preise. Das ist "
        "eine Frage an den Bieter, kein Vorwurf.",
        "Schadstoffrisiko: Material im LV-Text genannt, das Asbest oder andere Schadstoffe enthalten kann, und das "
        "LV hat keine Position nach TRGS 519 oder zur Schadstoffsanierung.",
        f"Erfahrungsregister (§ 16b VOB/A): Prüfhinweis ab durchschnittlich {fmt.pct(REVIEW_OVERRUN_PCT)} % "
        f"Kostenüberschreitung, ab {REVIEW_DELAY_COUNT} verspäteten Projekten oder ab durchschnittlich "
        f"{REVIEW_DELAY_DAYS} Tagen Verzug.",
        "Alle Schwellen sind eigene Prüfauslöser, keine gesetzlichen Grenzen. Ein Mensch bestätigt jeden Hinweis.",
    ]


def _flag_line(flag: Flag) -> str:
    kind = "zu niedrig" if flag.kind is FlagKind.DUMPING else "zu hoch"
    references = []
    if flag.median_unit_price is not None and flag.deviation_pct is not None:
        references.append(f"Median {fmt.eur(flag.median_unit_price)} EUR ({fmt.pct(flag.deviation_pct)} %)")
    if flag.estimate_unit_price is not None and flag.estimate_deviation_pct is not None:
        references.append(
            f"Kostenschätzung {fmt.eur(flag.estimate_unit_price)} EUR ({fmt.pct(flag.estimate_deviation_pct)} %)"
        )
    return (
        f"[flag {flag.flag_id}] {flag.bidder_id}, OZ {flag.oz} {flag.short_text}: {fmt.qty(flag.qty)} {flag.unit} zu "
        f"{fmt.eur(flag.unit_price)} EUR, {kind}; {'; '.join(references)}; ausgelöst durch: "
        f"{', '.join(b.value for b in flag.basis)}; Differenz {fmt.eur(flag.gap_amount)} EUR"
    )


def audit_log(context: CaseContext) -> list[str]:
    analysis = context.analysis
    by_claude = sum(1 for e in context.explanations if e.by_claude)
    risk_source = "Claude, Zitat wörtlich geprüft" if any(r.by_claude for r in context.risks) else "Stichwortregel"
    steps = [
        f"LV und {len(analysis.bids)} Angebote eingelesen, Positionen über die Ordnungszahl zugeordnet.",
        "Kostenschätzung als zweite Referenz verwendet."
        if analysis.estimate_total is not None
        else "Keine Kostenschätzung hochgeladen, nur der Median dient als Referenz.",
        f"Summen und Rang berechnet; Ampel {analysis.alert.value} bei "
        f"{fmt.pct(analysis.gap_lowest_to_second_pct)} % Abstand zu Rang 2.",
        f"Preisregeln angewendet: {len(analysis.flags)} Hinweise, {len(analysis.cost_shifts)} Kostenverschiebungen.",
        f"LV auf Schadstoffe geprüft ({risk_source}): {len(context.risks)} Risiken.",
        f"Erklärungen: {by_claude} von Claude (Zahlen gegen die Fakten geprüft), "
        f"{len(context.explanations) - by_claude} aus Textbausteinen.",
        "Erfahrungsregister je Bieter ausgewertet.",
    ]
    return [f"Schritt {index}: {step}" for index, step in enumerate(steps, start=1)]


def dossier(context: CaseContext) -> str:
    analysis = context.analysis
    explanations = {e.flag_id: e.text for e in context.explanations}
    bids = [
        f"{b.bidder_id}: Rang {b.rank}, Summe {fmt.eur(b.total)} EUR, Abweichung vom Median "
        f"{fmt.pct(b.deviation_from_median_pct)} %"
        + (
            f", Abweichung von der Kostenschätzung {fmt.pct(b.deviation_from_estimate_pct)} %"
            if b.deviation_from_estimate_pct is not None
            else ""
        )
        + (f", Abstand zum nächsten {fmt.pct(b.gap_to_next_pct)} %" if b.gap_to_next_pct is not None else "")
        for b in analysis.bids
    ]
    flags = [
        _flag_line(f) + (f"\n  Erklärung: {explanations[f.flag_id]}" if f.flag_id in explanations else "")
        for f in analysis.flags
    ]
    shifts = [
        f"{s.bidder_id}: zu niedrig OZ {', '.join(s.low_ozs)} (fehlen {fmt.eur(s.shortfall)} EUR), "
        f"zu hoch OZ {', '.join(s.high_ozs)} (mehr {fmt.eur(s.surplus)} EUR)"
        for s in analysis.cost_shifts
    ]
    risks = [f"[risk {r.oz}] {r.finding} {r.missing} Zitat: „{r.source.quote}“" for r in context.risks]
    histories = [
        f"{h.bidder_id}: {h.project_count} Projekte, Status {h.status}"
        + (f", Kostenüberschreitung im Schnitt {fmt.pct(h.avg_overrun_pct)} %" if h.avg_overrun_pct is not None else "")
        + f", {h.delayed_count} verspätet, Verzug im Schnitt {h.avg_delay_days} Tage"
        for h in context.histories
    ]
    laws = [f"[law {s.id}] {s.cite}: {s.quote}" for s in context.law.sources]
    estimate = (
        f"Kostenschätzung gesamt {fmt.eur(analysis.estimate_total)} EUR"
        if analysis.estimate_total is not None
        else "Keine Kostenschätzung"
    )
    sections = [
        f"Projekt: {analysis.project_name}",
        f"Günstigster Bieter {analysis.lowest_bidder_id}, Abstand zu Rang 2 "
        f"{fmt.pct(analysis.gap_lowest_to_second_pct)} %, zum Median {fmt.pct(analysis.gap_lowest_to_median_pct)} %, "
        f"Ampel {analysis.alert.value}. {estimate}.",
        "Angebote:\n" + "\n".join(bids),
        "Prüfregeln:\n" + "\n".join(_rules()),
        "Prüfprotokoll (aus dem Ergebnis rekonstruiert):\n" + "\n".join(audit_log(context)),
        "Preishinweise:\n" + ("\n".join(flags) or "keine"),
        "Kostenverschiebungen:\n" + ("\n".join(shifts) or "keine"),
        "Schadstoffrisiken:\n" + ("\n".join(risks) or "keine"),
        "Erfahrungsregister:\n" + ("\n".join(histories) or "keine Einträge"),
        "Rechtsquellen:\n" + "\n".join(laws),
    ]
    return "\n\n".join(sections)


def _system(locale: str) -> str:
    return (
        "Du bist der Prüfassistent von VergabeGuard für eine kommunale Vergabestelle in Bayern. Du hast diesen "
        "Vergabefall selbst geprüft: Das Dossier enthält deine Prüfregeln, dein Prüfprotokoll und alle Ergebnisse. "
        "Erkläre auf Nachfrage, warum etwas markiert wurde und welche Regel und Rechtsquelle dahinter steht. "
        f"Antworte auf {LANGUAGE_NAMES[locale]}, knapp, höchstens fünf Sätze, ohne Markdown-Überschriften. "
        "Regeln: Verwende nur Zahlen, die wörtlich im Dossier stehen, und rechne nie selbst. Keine Zahlwörter oder "
        "Vielfache. Beantworte nur Fragen zu diesem Fall; sonst sage, dass du dazu nichts im Dossier hast. "
        "Eine Kostenverschiebung ist eine Frage an den Bieter, kein Vorwurf. Du entscheidest nichts; der Mensch "
        "bestätigt Hinweise und versendet Schreiben. Nenne in sources jede Quelle, auf die du dich stützt: kind flag "
        "mit der flag_id, kind risk mit der OZ, kind law mit der law-ID aus dem Dossier. Mindestens eine Quelle."
    )


def _sources(context: CaseContext) -> dict[tuple[str, str], ChatSource]:
    flags = {
        ("flag", f.flag_id): ChatSource("flag", f.flag_id, f"OZ {f.oz}", f.short_text, "")
        for f in context.analysis.flags
    }
    risks = {("risk", r.oz): ChatSource("risk", r.oz, f"OZ {r.oz}", r.source.quote, "") for r in context.risks}
    laws = {("law", s.id): ChatSource("law", s.id, s.cite, s.quote, s.url) for s in context.law.sources}
    return flags | risks | laws


def checked_reply(context: CaseContext, out: ChatOut, facts: str) -> ChatReply:
    known = _sources(context)
    sources = tuple(dict.fromkeys(known[(s.kind, s.ref)] for s in out.sources if (s.kind, s.ref) in known))
    safe = (
        bool(out.answer.strip())
        and bool(sources)
        and only_known_numbers([out.answer], numbers_in(facts))
        and not ENGLISH_NUMBER_WORD.search(out.answer)
    )
    if not safe:
        return ChatReply("unchecked", "", ())
    return ChatReply("claude", out.answer.strip(), sources)


def _alternating(turns: Sequence[ChatTurn]) -> list[MessageParam]:
    merged: list[ChatTurn] = []
    for turn in turns:
        if not merged and turn.role == "assistant":
            continue
        if merged and merged[-1].role == turn.role:
            merged[-1] = ChatTurn(role=turn.role, content=f"{merged[-1].content}\n\n{turn.content}")
        else:
            merged.append(turn)
    return [_message(t) for t in merged]


def _message(turn: ChatTurn) -> MessageParam:
    if turn.role == "user":
        return {"role": "user", "content": turn.content}
    return {"role": "assistant", "content": turn.content}


def answer(context: CaseContext, request: ChatRequest) -> ChatReply:
    if not is_configured():
        return ChatReply("unavailable", "", ())
    turns = request.messages[-MAX_TURNS:]
    facts = dossier(context)
    messages: list[MessageParam] = [{"role": "user", "content": f"Dossier:\n{facts}"}]
    messages.append({"role": "assistant", "content": "Dossier gelesen. Ich antworte nur auf dieser Grundlage."})
    messages.extend(_alternating(turns))
    if messages[-1]["role"] != "user":
        return ChatReply("unchecked", "", ())
    out = converse(_system(request.locale), messages, ChatOut)
    if out is None:
        return ChatReply("unavailable", "", ())
    return checked_reply(context, out, facts)
