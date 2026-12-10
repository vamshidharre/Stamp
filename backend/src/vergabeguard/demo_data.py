from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path
from random import Random

from pygaeb import GAEBWriter
from pygaeb.builder import BoQBuilder
from pygaeb.models.item import RichText

PROJECT_NO = "MUSTER-2026-0815"
PROJECT_NAME = "Rückbau Grundschule Musterstadt (Baujahr 1972), Los 1 Abbruch"
DEMO_DIR = Path(__file__).resolve().parents[2] / "data" / "demo"
ESTIMATE_STEM = "kostenschaetzung_hochbauamt"
ESTIMATE_NAME = "Kostenschätzung Hochbauamt Musterstadt (fiktiv)"


@dataclass(frozen=True)
class Position:
    oz: str
    short_text: str
    long_text: str
    qty: Decimal
    unit: str
    base_price: Decimal


@dataclass(frozen=True)
class Category:
    rno: str
    label: str
    positions: tuple[Position, ...]


def _p(oz: str, short: str, long: str, qty: str, unit: str, price: str) -> Position:
    return Position(oz, short, long, Decimal(qty), unit, Decimal(price))


TENDER: tuple[Category, ...] = (
    Category(
        "01",
        "Baustelleneinrichtung",
        (
            _p(
                "01.0010",
                "Baustelle einrichten und räumen",
                "Baustelleneinrichtung für alle Leistungen dieses Loses einrichten, vorhalten "
                "und nach Abschluss räumen, "
                "einschl. Unterkunfts- und Sanitärcontainer.",
                "1",
                "psch",
                "18500.00",
            ),
            _p(
                "01.0020",
                "Bauzaun mobil aufstellen und vorhalten",
                "Mobilen Bauzaun, Höhe 2,00 m, mit Fußplatten und Sichtschutz aufstellen, für die gesamte Bauzeit "
                "vorhalten und wieder abbauen.",
                "180",
                "m",
                "14.50",
            ),
            _p(
                "01.0030",
                "Staubschutzwand herstellen",
                "Staubschutzwand aus Holzunterkonstruktion und PE-Folie zum Schutz der angrenzenden Turnhalle "
                "herstellen und wieder entfernen.",
                "120",
                "m2",
                "28.00",
            ),
            _p(
                "01.0040",
                "Baustrom und Bauwasser vorhalten",
                "Baustrom- und Bauwasseranschluss herstellen, Verbrauch vorhalten und zurückbauen.",
                "1",
                "psch",
                "4200.00",
            ),
            _p(
                "01.0050",
                "Verkehrssicherung",
                "Verkehrssicherung der Baustellenzufahrt nach RSA 21 für die gesamte Bauzeit.",
                "1",
                "psch",
                "3800.00",
            ),
        ),
    ),
    Category(
        "02",
        "Entkernung",
        (
            _p(
                "02.0010",
                "Bodenbeläge entfernen",
                "Bodenbeläge aus Floor-Flex-Platten 25 x 25 cm einschl. schwarzem Kleber von Estrich entfernen, "
                "laden und zur Entsorgung bereitstellen.",
                "2400",
                "m2",
                "6.80",
            ),
            _p(
                "02.0020",
                "Abgehängte Decken demontieren",
                "Abgehängte Mineralfaser-Rasterdecken einschl. Unterkonstruktion demontieren.",
                "2100",
                "m2",
                "9.50",
            ),
            _p("02.0030", "Innentüren ausbauen", "Innentüren mit Zarge ausbauen und laden.", "64", "St", "38.00"),
            _p(
                "02.0040",
                "Sanitärobjekte demontieren",
                "WC, Urinale, Waschtische einschl. Armaturen demontieren, Anschlüsse verschließen.",
                "48",
                "St",
                "45.00",
            ),
            _p(
                "02.0050",
                "Fenster ausbauen",
                "Holz-Alu-Fenster einschl. Fensterbänke ausbauen und laden.",
                "180",
                "St",
                "65.00",
            ),
            _p(
                "02.0060",
                "Fassadenbekleidung demontieren",
                "Vorgehängte Fassadenbekleidung aus ebenen Faserzementplatten einschl. Unterkonstruktion "
                "demontieren und laden.",
                "1150",
                "m2",
                "14.50",
            ),
            _p(
                "02.0070",
                "Elektroinstallation zurückbauen",
                "Elektroinstallation einschl. Leitungen, Verteiler und Leuchten zurückbauen.",
                "1",
                "psch",
                "6500.00",
            ),
            _p(
                "02.0080",
                "Heizkörper demontieren",
                "Gliederheizkörper einschl. Konsolen demontieren, Leitungen verschließen.",
                "140",
                "St",
                "32.00",
            ),
        ),
    ),
    Category(
        "03",
        "Abbruch Rohbau",
        (
            _p(
                "03.0010",
                "Abbruch Gebäude maschinell",
                "Stahlbeton-Skelettbau mit Mauerwerksausfachung maschinell abbrechen, Abrechnung nach "
                "Brutto-Rauminhalt.",
                "12000",
                "m3",
                "19.50",
            ),
            _p(
                "03.0020",
                "Abbruch Bodenplatte und Fundamente",
                "Bodenplatte und Streifenfundamente aus Stahlbeton aufbrechen und laden.",
                "950",
                "m3",
                "48.00",
            ),
            _p(
                "03.0030",
                "Bauschutt sortieren und brechen",
                "Abbruchmaterial sortenrein trennen und Betonbruch vor Ort brechen.",
                "3600",
                "t",
                "9.80",
            ),
            _p(
                "03.0040",
                "Baugrube verfüllen",
                "Baugrube mit Recyclingmaterial lagenweise verfüllen und verdichten.",
                "1100",
                "m3",
                "16.00",
            ),
        ),
    ),
    Category(
        "04",
        "Entsorgung",
        (
            _p(
                "04.0010",
                "Betonbruch verwerten",
                "Betonbruch (AVV 17 01 01) einer zugelassenen Verwertungsanlage zuführen, Nachweis führen.",
                "4200",
                "t",
                "14.00",
            ),
            _p(
                "04.0020",
                "Gemischte Bau- und Abbruchabfälle entsorgen",
                "Gemischte Bau- und Abbruchabfälle (AVV 17 09 04) entsorgen, Wiegescheine vorlegen.",
                "380",
                "t",
                "165.00",
            ),
            _p(
                "04.0030",
                "Altholz A IV entsorgen",
                "Behandeltes Altholz der Kategorie A IV (AVV 17 02 04*) entsorgen, Nachweis führen.",
                "60",
                "t",
                "210.00",
            ),
            _p(
                "04.0040",
                "Gipsabfälle entsorgen",
                "Gipshaltige Abfälle (AVV 17 08 02) getrennt erfassen und entsorgen.",
                "90",
                "t",
                "120.00",
            ),
        ),
    ),
    Category(
        "05",
        "Stundenlohnarbeiten",
        (
            _p(
                "05.0010",
                "Facharbeiter",
                "Stundenlohnarbeiten Facharbeiter nach Anordnung der Bauleitung.",
                "120",
                "h",
                "58.00",
            ),
            _p("05.0020", "Helfer", "Stundenlohnarbeiten Helfer nach Anordnung der Bauleitung.", "120", "h", "46.00"),
            _p(
                "05.0030",
                "Hydraulikbagger mit Fahrer",
                "Hydraulikbagger 20 t mit Fahrer nach Anordnung der Bauleitung.",
                "40",
                "h",
                "135.00",
            ),
        ),
    ),
)

TRAP_DUMPING = frozenset({"01.0010", "01.0020", "01.0040", "01.0050"})
TRAP_INFLATED = frozenset({"04.0020", "04.0030", "05.0010", "05.0020", "05.0030"})


@dataclass(frozen=True)
class Bidder:
    file_stem: str
    name: str
    factor_low: float
    factor_high: float


BIDDERS: tuple[Bidder, ...] = (
    Bidder("bieter_A_solide", "Muster-Abbruch Solide GmbH (fiktiv)", 0.95, 1.05),
    Bidder("bieter_B_mittelstand", "Mittelstand Rückbau Muster KG (fiktiv)", 1.04, 1.10),
    Bidder("bieter_C_premium", "Premium Demontage Muster AG (fiktiv)", 1.22, 1.28),
    Bidder("bieter_D_schnellabriss", "Schnellabriss Muster GmbH (fiktiv)", 0.0, 0.0),
    Bidder("bieter_E_regional", "Regionalbau Muster GmbH (fiktiv)", 0.98, 1.08),
    Bidder("bieter_F_kreisbau", "Kreisbau Rückbau Muster GmbH (fiktiv)", 1.00, 1.12),
    Bidder("bieter_G_umwelt", "Umwelttechnik Abbruch Muster GmbH (fiktiv)", 1.06, 1.16),
    Bidder("bieter_H_handwerk", "Handwerk & Abbruch Muster OHG (fiktiv)", 1.02, 1.14),
    Bidder("bieter_I_nordbau", "Nordbau Demontage Muster GmbH (fiktiv)", 1.10, 1.20),
    Bidder("bieter_J_kommunal", "Kommunal Rückbau Muster AG (fiktiv)", 1.12, 1.24),
)
TRAP_BIDDER = BIDDERS[3]

QUIRKS: dict[str, dict[str, Decimal]] = {
    "bieter_E_regional": {"01.0030": Decimal("0.2")},
    "bieter_G_umwelt": {"02.0080": Decimal("2.3"), "02.0030": Decimal("2.6")},
    "bieter_I_nordbau": {"03.0040": Decimal("0.2"), "04.0040": Decimal("2.2")},
    "bieter_J_kommunal": {"02.0050": Decimal("0.18"), "02.0040": Decimal("0.15")},
}

CENT = Decimal("0.01")


def all_positions() -> list[Position]:
    return [p for c in TENDER for p in c.positions]


def _round(value: Decimal) -> Decimal:
    return value.quantize(CENT, rounding=ROUND_HALF_UP)


def _noisy_prices(bidder: Bidder, rng: Random) -> dict[str, Decimal]:
    return {
        p.oz: _round(p.base_price * Decimal(str(rng.uniform(bidder.factor_low, bidder.factor_high))))
        for p in all_positions()
    }


def _trap_prices(reference: dict[str, Decimal], target_ratio: Decimal) -> dict[str, Decimal]:
    positions = all_positions()
    reference_total = sum(p.qty * reference[p.oz] for p in positions)
    dumping = {oz: Decimal("1.00") if oz == "01.0010" else Decimal("0.01") for oz in TRAP_DUMPING}
    inflated = {oz: _round(reference[oz] * Decimal("3.5")) for oz in TRAP_INFLATED}
    fixed = {**dumping, **inflated}
    fixed_total = sum(p.qty * fixed[p.oz] for p in positions if p.oz in fixed)
    rest = [p for p in positions if p.oz not in fixed]
    rest_reference = sum(p.qty * reference[p.oz] for p in rest)
    scale = (reference_total * target_ratio - fixed_total) / rest_reference
    return {**fixed, **{p.oz: _round(reference[p.oz] * scale) for p in rest}}


def bidder_prices(seed: int = 1972) -> dict[str, dict[str, Decimal]]:
    rng = Random(seed)
    prices: dict[str, dict[str, Decimal]] = {}
    for bidder in BIDDERS[:3]:
        prices[bidder.file_stem] = _noisy_prices(bidder, rng)
    prices[TRAP_BIDDER.file_stem] = _trap_prices(prices[BIDDERS[0].file_stem], Decimal("0.77"))
    for bidder in BIDDERS[4:]:
        prices[bidder.file_stem] = _noisy_prices(bidder, rng)
    for stem, quirks in QUIRKS.items():
        prices[stem] = {**prices[stem], **{oz: _round(prices[stem][oz] * factor) for oz, factor in quirks.items()}}
    return {b.file_stem: prices[b.file_stem] for b in BIDDERS}


def _builder(phase: str, prices: dict[str, Decimal] | None) -> BoQBuilder:
    builder = BoQBuilder(phase=phase, version="3.3")
    builder.project(no=PROJECT_NO, name=PROJECT_NAME, currency="EUR")
    lot = builder.add_lot("1", "Abbruch")
    for category in TENDER:
        cat = lot.add_category(category.rno, category.label)
        for p in category.positions:
            cat.add_item(
                p.oz,
                p.short_text,
                qty=p.qty,
                unit=p.unit,
                unit_price=prices[p.oz] if prices else None,
                long_text=RichText.from_plain(p.long_text),
            )
    return builder


def write_demo(target: Path = DEMO_DIR) -> list[Path]:
    target.mkdir(parents=True, exist_ok=True)
    written = [target / "ausschreibung_schule_1972.X83"]
    GAEBWriter.write(_builder("X83", None).build(), str(written[0]))
    estimate = {p.oz: p.base_price for p in all_positions()}
    for stem, prices in {**bidder_prices(), ESTIMATE_STEM: estimate}.items():
        path = target / f"{stem}.X84"
        GAEBWriter.write(_builder("X84", prices).build(), str(path))
        written.append(path)
    return written


if __name__ == "__main__":
    for path in write_demo():
        print(path.name)
