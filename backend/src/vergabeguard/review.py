from dataclasses import dataclass
from datetime import date, timedelta

from pydantic import BaseModel

from vergabeguard import fmt
from vergabeguard.claude_ai import ask, numbers_in, only_known_numbers
from vergabeguard.gaeb_io import Tender
from vergabeguard.law import load_law
from vergabeguard.scoring import Analysis, Flag, FlagKind

MISSING_ASBESTOS = "Keine Position für Schadstofferkundung und Arbeiten nach TRGS 519 im LV"
MISSING_SURVEY = "Keine Position für Schadstofferkundung und Schadstoffsanierung im LV"
RISK_TERMS = {
    "faserzement": ("Faserzement kann bei Baujahr vor 1993 Asbest enthalten", MISSING_ASBESTOS),
    "floor-flex": ("Floor-Flex-Platten enthalten bei Baujahr vor 1993 häufig Asbest", MISSING_ASBESTOS),
    "asbest": ("Asbest im Leistungstext genannt", MISSING_ASBESTOS),
    "teer": ("Teerhaltige Stoffe (PAK) möglich", MISSING_SURVEY),
    "kmf": ("Künstliche Mineralfasern (KMF) möglich", MISSING_SURVEY),
    "mineralfaser": ("Alte Mineralfaserplatten können künstliche Mineralfasern (KMF) enthalten", MISSING_SURVEY),
    "pcb": ("PCB-haltige Fugenmassen möglich", MISSING_SURVEY),
}
RISK_ALLOWED_NUMBERS = "Baujahr 1972, TRGS 519"
SAFETY_TERMS = ("trgs 519", "asbestsanierung", "schadstoffsanierung")
ANSWER_DAYS = 7
MAX_RISKS = 4


@dataclass(frozen=True)
class Source:
    kind: str
    ref: str
    quote: str
    url: str


@dataclass(frozen=True)
class Risk:
    oz: str
    finding: str
    missing: str
    source: Source
    by_claude: bool


@dataclass(frozen=True)
class Explanation:
    flag_id: str
    text: str
    by_claude: bool


@dataclass(frozen=True)
class Letter:
    bidder_id: str
    bidder_name: str
    subject: str
    body: str
    flag_ids: tuple[str, ...]
    sources: tuple[Source, ...]
    by_claude: bool
    answer_by: str


class RiskOut(BaseModel):
    oz: str
    finding: str
    quote: str
    missing: str


class RisksOut(BaseModel):
    risks: list[RiskOut]


class ExplanationOut(BaseModel):
    flag_id: str
    text: str


class ExplanationsOut(BaseModel):
    items: list[ExplanationOut]


class LetterOut(BaseModel):
    opening: str
    reasons: str
    closing: str


def _tender_has_safety_item(tender: Tender) -> bool:
    return any(term in f"{i.short_text} {i.long_text}".lower() for i in tender.items for term in SAFETY_TERMS)


def _fallback_risks(tender: Tender) -> list[Risk]:
    risks: list[Risk] = []
    for item in tender.items:
        for term, (finding, missing) in RISK_TERMS.items():
            quote = next((t for t in (item.long_text, item.short_text) if term in t.lower()), None)
            if quote is None:
                continue
            risks.append(
                Risk(
                    oz=item.oz,
                    finding=finding,
                    missing=missing,
                    source=Source("lv", f"OZ {item.oz}", quote, ""),
                    by_claude=False,
                )
            )
    return risks


def tender_risks(tender: Tender) -> list[Risk]:
    if _tender_has_safety_item(tender):
        return []
    items_text = "\n".join(f"OZ {i.oz} | {i.short_text} | {i.long_text}" for i in tender.items)
    result = ask(
        "Du prüfst Leistungsverzeichnisse öffentlicher Bauaufträge in Deutschland auf Schadstoffrisiken, "
        "die im LV nicht ausgeschrieben sind. Antworte auf Deutsch, knapp und sachlich. "
        "Zitiere für jedes Risiko wörtlich aus genau der genannten Position. Erfinde keine Positionen.",
        f"Leistungsverzeichnis (Abbruch, Gebäude Baujahr 1972):\n{items_text}\n\n"
        "Nenne nur Positionen, in deren Text ein Material ausdrücklich genannt ist, das bei diesem Baujahr "
        "typischerweise Asbest oder andere Schadstoffe enthält, obwohl das LV keine Schadstoffsanierung nach "
        "TRGS 519 enthält. Keine Vermutungen über nicht genannte Materialien. Höchstens 4 Positionen, die "
        "wichtigste zuerst. Feld finding: ein Satz. Feld missing: ein Satz, was im LV fehlt. Außer Baujahr 1972 und "
        "TRGS 519 keine Zahlen, keine Abfallschlüssel und keine weiteren Regelwerke nennen.",
        RisksOut,
    )
    if result is None:
        return _fallback_risks(tender)
    by_oz = {i.oz: f"{i.short_text} {i.long_text}" for i in tender.items}
    checked = [
        Risk(r.oz, r.finding, r.missing, Source("lv", f"OZ {r.oz}", r.quote, ""), True)
        for r in result.risks
        if r.oz in by_oz
        and r.quote
        and r.quote in by_oz[r.oz]
        and only_known_numbers([r.finding, r.missing], numbers_in(f"{by_oz[r.oz]} {RISK_ALLOWED_NUMBERS}"))
    ][:MAX_RISKS]
    return checked or _fallback_risks(tender)


def _flag_facts(flag: Flag) -> str:
    kind = "auffällig niedrig" if flag.kind is FlagKind.DUMPING else "auffällig hoch"
    return (
        f"{flag.flag_id}: OZ {flag.oz} {flag.short_text}, {fmt.qty(flag.qty)} {flag.unit}, "
        f"Einheitspreis {fmt.eur(flag.unit_price)} EUR, Median aller Bieter {fmt.eur(flag.median_unit_price)} EUR, "
        f"Abweichung {fmt.pct(flag.deviation_pct)} %, {kind}"
    )


def _fallback_explanation(flag: Flag) -> str:
    if flag.kind is FlagKind.DUMPING:
        return (
            f"OZ {flag.oz} ist mit {fmt.eur(flag.unit_price)} EUR je {flag.unit} angeboten, der Median liegt bei "
            f"{fmt.eur(flag.median_unit_price)} EUR. Ein so niedriger Preis deckt die Leistung kaum; "
            "das spricht für eine Mischkalkulation. Aufklärung verlangen."
        )
    return (
        f"OZ {flag.oz} ist mit {fmt.eur(flag.unit_price)} EUR je {flag.unit} angeboten, mehr als das Doppelte des "
        f"Medians von {fmt.eur(flag.median_unit_price)} EUR. Wenn sich hier die Menge erhöht, wird es teuer: "
        "typisches Muster einer Spekulation auf Mengenmehrungen."
    )


def explain_flags(analysis: Analysis) -> list[Explanation]:
    flags = list(analysis.flags)
    if not flags:
        return []
    facts = "\n".join(_flag_facts(f) for f in flags)
    result = ask(
        "Du unterstützt eine Vergabestelle. Erkläre jeden Preis-Hinweis in zwei Sätzen auf Deutsch, für "
        "Sachbearbeiter ohne Kalkulationswissen. Verwende nur Zahlen, die in den Fakten stehen. "
        "Keine eigenen Berechnungen, keine Zahlwörter oder Vielfache wie doppelt oder dreimal, "
        "keine rechtliche Bewertung.",
        "Fakten (aus Code berechnet):\n" + facts + "\n\nGib für jede flag_id genau eine Erklärung zurück.",
        ExplanationsOut,
    )
    allowed = {f.flag_id: numbers_in(_flag_facts(f)) for f in flags}
    by_claude = {}
    if result is not None:
        by_claude = {
            e.flag_id: e.text
            for e in result.items
            if e.flag_id in allowed and only_known_numbers([e.text], allowed[e.flag_id])
        }
    return [
        Explanation(f.flag_id, by_claude[f.flag_id], True)
        if f.flag_id in by_claude
        else Explanation(f.flag_id, _fallback_explanation(f), False)
        for f in flags
    ]


def _letter_table(flags: list[Flag]) -> str:
    rows = [
        f"- OZ {f.oz} {f.short_text}: {fmt.qty(f.qty)} {f.unit} zu {fmt.eur(f.unit_price)} EUR/{f.unit} "
        f"(Median {fmt.eur(f.median_unit_price)} EUR)"
        for f in flags
    ]
    return "\n".join(rows)


def _fallback_letter() -> LetterOut:
    return LetterOut(
        opening="wir haben Ihr Angebot geprüft. Einzelne Einheitspreise weichen erheblich von den übrigen "
        "Angeboten ab, sodass wir ihre Angemessenheit anhand der vorliegenden Unterlagen nicht beurteilen können.",
        reasons="Wir bitten Sie, die Ermittlung der Preise für die unten genannten Teilleistungen nachvollziehbar "
        "darzulegen und die zugehörigen Kalkulationsunterlagen vorzulegen.",
        closing="Verweigern Sie die Aufklärung oder lassen Sie die Frist unbeantwortet verstreichen, ist Ihr "
        "Angebot nach § 15 Abs. 2 VOB/A auszuschließen.",
    )


def draft_letter(analysis: Analysis, bidder_id: str, flag_ids: list[str], today: date) -> Letter:
    summary = next(b for b in analysis.bids if b.bidder_id == bidder_id)
    flags = [f for f in analysis.flags if f.bidder_id == bidder_id and f.flag_id in set(flag_ids)]
    if not flags:
        raise ValueError("Keine bestätigten Hinweise für diesen Bieter")
    law = load_law()
    has_low_price = any(f.kind is FlagKind.DUMPING for f in flags)
    cite_ids = ("vob_a_15_1", "vob_a_16d_1_2", "vob_a_15_2") if has_low_price else ("vob_a_15_1", "vob_a_15_2")
    cites = [law.get(i) for i in cite_ids]
    answer_by = fmt.day(today + timedelta(days=ANSWER_DAYS))
    table = _letter_table(flags)
    context = f"Projekt: {analysis.project_name}\nBestätigte Positionen:\n{table}\nRechtsgrundlagen:\n" + "\n".join(
        f"{c.cite}: {c.quote}" for c in cites
    )
    result = ask(
        "Du entwirfst für eine kommunale Vergabestelle in Bayern ein sachliches Aufklärungsschreiben an einen "
        "Bieter. Deutsch, Sie-Form, höflich, ohne Vorwürfe. Nenne keine Zahlen und keine Preise; die Tabelle "
        "fügt das System ein. Zitiere nur die angegebenen Rechtsgrundlagen.",
        context + "\n\nSchreibe opening (Anlass, zwei Sätze), reasons (Bitte um Darlegung der Preisermittlung, "
        "höchstens vier Sätze) und closing (nur die Folge nach § 15 Abs. 2 VOB/A, ein Satz). Keine Frist und kein "
        "Datum nennen, das fügt das System ein. Kein Gruß, keine Anrede.",
        LetterOut,
    )
    allowed = numbers_in(context)
    parts = result if result is not None and only_known_numbers(result.model_dump().values(), allowed) else None
    text = parts or _fallback_letter()
    basis = "§ 15 Abs. 1 Nr. 1 und § 16d Abs. 1 Nr. 2 VOB/A" if has_low_price else "§ 15 Abs. 1 Nr. 1 VOB/A"
    subject = f"Aufklärung des Angebotsinhalts gemäß {basis}, {analysis.project_name}"
    body = (
        "Sehr geehrte Damen und Herren,\n\n"
        f"{text.opening}\n\n{text.reasons}\n\n{table}\n\n"
        f"Bitte antworten Sie in Textform bis zum {answer_by}.\n\n{text.closing}\n\n"
        "Mit freundlichen Grüßen\n\nVergabestelle (ENTWURF, vor Versand prüfen und freigeben)"
    )
    sources = tuple(Source("law", c.cite, c.quote, c.url) for c in cites) + tuple(
        Source("lv", f"OZ {f.oz}", _flag_facts(f), "") for f in flags
    )
    return Letter(
        bidder_id=bidder_id,
        bidder_name=summary.bidder_name,
        subject=subject,
        body=body,
        flag_ids=tuple(f.flag_id for f in flags),
        sources=sources,
        by_claude=parts is not None,
        answer_by=answer_by,
    )
