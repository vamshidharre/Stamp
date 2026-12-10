import re
import threading
from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal
from uuid import uuid4

from vergabeguard.errors import InputError

TENTH = Decimal("0.1")
CENT = Decimal("0.01")
REVIEW_OVERRUN_PCT = Decimal("15.0")
REVIEW_DELAY_COUNT = 2
REVIEW_DELAY_DAYS = 30
NON_ALNUM = re.compile(r"[^a-z0-9]+")


@dataclass(frozen=True)
class ProjectOutcome:
    record_id: str
    bidder_key: str
    bidder_name: str
    project_title: str
    year: int
    awarded_total: Decimal
    final_total: Decimal
    overrun_pct: Decimal
    delay_days: int
    note: str
    synthetic: bool
    credit_note: str = ""


@dataclass(frozen=True)
class BidderHistory:
    bidder_id: str
    bidder_name: str
    project_count: int
    avg_overrun_pct: Decimal | None
    delayed_count: int
    avg_delay_days: int
    credit_issue_count: int
    review_reasons: tuple[str, ...]
    status: str
    records: tuple[ProjectOutcome, ...]


def normalize_key(text: str) -> str:
    cleaned = text.lower().replace("(fiktiv)", " ")
    return NON_ALNUM.sub("_", cleaned).strip("_")


def _overrun(awarded: Decimal, final: Decimal) -> Decimal:
    return ((final - awarded) / awarded * 100).quantize(TENTH, rounding=ROUND_HALF_UP)


def _seed_outcome(
    record_id: str,
    bidder_key: str,
    bidder_name: str,
    project_title: str,
    year: int,
    awarded: str,
    final: str,
    delay_days: int,
    note: str,
    credit_note: str = "",
) -> ProjectOutcome:
    awarded_dec = Decimal(awarded).quantize(CENT, rounding=ROUND_HALF_UP)
    final_dec = Decimal(final).quantize(CENT, rounding=ROUND_HALF_UP)
    return ProjectOutcome(
        record_id=record_id,
        bidder_key=bidder_key,
        bidder_name=bidder_name,
        project_title=project_title,
        year=year,
        awarded_total=awarded_dec,
        final_total=final_dec,
        overrun_pct=_overrun(awarded_dec, final_dec),
        delay_days=delay_days,
        note=note,
        synthetic=True,
        credit_note=credit_note,
    )


SEED_OUTCOMES: tuple[ProjectOutcome, ...] = (
    _seed_outcome(
        "seed-d-1",
        "bieter_d_schnellabriss",
        "Schnellabriss Muster GmbH (fiktiv)",
        "Sanierung Turnhalle Ost (fiktiv)",
        2025,
        "240000.00",
        "331200.00",
        45,
        "Erhebliche Nachträge bei Entsorgung und Stundenlohn nach niedrigem Erstangebot.",
    ),
    _seed_outcome(
        "seed-d-2",
        "bieter_d_schnellabriss",
        "Schnellabriss Muster GmbH (fiktiv)",
        "Abbruch Nebengebäude Bauhof (fiktiv)",
        2024,
        "110000.00",
        "143000.00",
        28,
        "Mehrkosten durch nachgeforderte Baustelleneinrichtung und Gerüstvorhaltung.",
        "Nachunternehmer meldeten offene Rechnungen; Sicherheitseinbehalt nicht freigegeben.",
    ),
    _seed_outcome(
        "seed-d-3",
        "bieter_d_schnellabriss",
        "Schnellabriss Muster GmbH (fiktiv)",
        "Teilrückbau Feuerwehrhaus Süd (fiktiv)",
        2023,
        "185000.00",
        "247900.00",
        0,
        "Mengenmehrungen bei Abbruchmassen ohne rechtzeitige Anzeige.",
    ),
    _seed_outcome(
        "seed-a-1",
        "bieter_a_solide",
        "Muster-Abbruch Solide GmbH (fiktiv)",
        "Rückbau Verwaltungsbau Nord (fiktiv)",
        2025,
        "410000.00",
        "418200.00",
        0,
        "Termingerecht abgeschlossen, Schlussrechnung im vereinbarten Kostenrahmen.",
    ),
    _seed_outcome(
        "seed-a-2",
        "bieter_a_solide",
        "Muster-Abbruch Solide GmbH (fiktiv)",
        "Entkernung Altbau Schule West (fiktiv)",
        2024,
        "295000.00",
        "300900.00",
        0,
        "Vollständige Entsorgungsnachweise und pünktliche Übergabe.",
    ),
    _seed_outcome(
        "seed-b-1",
        "bieter_b_mittelstand",
        "Mittelstand Rückbau Muster KG (fiktiv)",
        "Abbruch Lagerhalle Hafen (fiktiv)",
        2025,
        "320000.00",
        "339200.00",
        10,
        "Leichte Witterungsverzögerung, Nachträge sauber dokumentiert.",
    ),
    _seed_outcome(
        "seed-b-2",
        "bieter_b_mittelstand",
        "Mittelstand Rückbau Muster KG (fiktiv)",
        "Rückbau Pavillon Kita Mitte (fiktiv)",
        2023,
        "145000.00",
        "149350.00",
        0,
        "Abnahme ohne wesentliche Mängel.",
    ),
    _seed_outcome(
        "seed-c-1",
        "bieter_c_premium",
        "Premium Demontage Muster AG (fiktiv)",
        "Schadstoffsanierung Rathaus-Anbau (fiktiv)",
        2024,
        "520000.00",
        "520000.00",
        0,
        "Festpreis eingehalten, vollständige Nachweise nach TRGS 519.",
    ),
)


class HistoryStore:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._records: list[ProjectOutcome] = list(SEED_OUTCOMES)

    def reset(self) -> None:
        with self._lock:
            self._records = list(SEED_OUTCOMES)

    def _matches(self, bidder_id: str, bidder_name: str) -> tuple[ProjectOutcome, ...]:
        keys = {normalize_key(bidder_id), normalize_key(bidder_name)}
        with self._lock:
            matched = [r for r in self._records if r.bidder_key in keys or normalize_key(r.bidder_name) in keys]
        return tuple(sorted(matched, key=lambda r: (r.year, r.record_id), reverse=True))

    def summary(self, bidder_id: str, bidder_name: str) -> BidderHistory:
        records = self._matches(bidder_id, bidder_name)
        if not records:
            return BidderHistory(
                bidder_id=bidder_id,
                bidder_name=bidder_name,
                project_count=0,
                avg_overrun_pct=None,
                delayed_count=0,
                avg_delay_days=0,
                credit_issue_count=0,
                review_reasons=(),
                status="none",
                records=(),
            )
        count = len(records)
        avg_overrun = (sum((r.overrun_pct for r in records), Decimal(0)) / count).quantize(
            TENTH, rounding=ROUND_HALF_UP
        )
        delayed = sum(1 for r in records if r.delay_days > 0)
        avg_delay = round(sum(r.delay_days for r in records) / count)
        credit_issues = sum(1 for r in records if r.credit_note)
        reasons = tuple(
            reason
            for reason, fired in (
                ("overrun", avg_overrun >= REVIEW_OVERRUN_PCT),
                ("delays", delayed >= REVIEW_DELAY_COUNT or avg_delay >= REVIEW_DELAY_DAYS),
                ("credit", credit_issues > 0),
            )
            if fired
        )
        return BidderHistory(
            bidder_id=bidder_id,
            bidder_name=bidder_name,
            project_count=count,
            avg_overrun_pct=avg_overrun,
            delayed_count=delayed,
            avg_delay_days=avg_delay,
            credit_issue_count=credit_issues,
            review_reasons=reasons,
            status="review" if reasons else "ok",
            records=records,
        )

    def add(
        self,
        bidder_id: str,
        bidder_name: str,
        project_title: str,
        year: int,
        awarded_total: Decimal,
        final_total: Decimal,
        delay_days: int,
        note: str,
        credit_note: str = "",
    ) -> BidderHistory:
        if awarded_total <= 0:
            raise InputError("history_invalid_award", "Auftragssumme muss größer als 0 sein")
        if final_total < 0:
            raise InputError("history_invalid_final_total", "Schlussrechnung darf nicht negativ sein")
        if delay_days < 0:
            raise InputError("history_invalid_delay", "Verzugstage dürfen nicht negativ sein")
        title = project_title.strip()
        if not title:
            raise InputError("history_missing_project", "Projektbezeichnung erforderlich")
        awarded = awarded_total.quantize(CENT, rounding=ROUND_HALF_UP)
        final = final_total.quantize(CENT, rounding=ROUND_HALF_UP)
        outcome = ProjectOutcome(
            record_id=f"rec-{uuid4().hex[:8]}",
            bidder_key=normalize_key(bidder_id),
            bidder_name=bidder_name.strip() or bidder_id,
            project_title=title,
            year=year,
            awarded_total=awarded,
            final_total=final,
            overrun_pct=_overrun(awarded, final),
            delay_days=delay_days,
            note=note.strip(),
            synthetic=False,
            credit_note=credit_note.strip(),
        )
        with self._lock:
            self._records.append(outcome)
        return self.summary(bidder_id, bidder_name)
