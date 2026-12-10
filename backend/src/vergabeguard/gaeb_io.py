from dataclasses import dataclass
from decimal import Decimal
from pathlib import Path

from pygaeb import GAEBParser
from pygaeb.exceptions import PyGAEBError
from pygaeb.models.item import Item

from vergabeguard.errors import InputError


@dataclass(frozen=True)
class TenderItem:
    oz: str
    short_text: str
    long_text: str
    qty: Decimal
    unit: str


@dataclass(frozen=True)
class Tender:
    project_name: str
    items: tuple[TenderItem, ...]


@dataclass(frozen=True)
class Bid:
    bidder_id: str
    bidder_name: str
    unit_prices: dict[str, Decimal]


def _long_text(item: Item) -> str:
    if item.long_text is None:
        return ""
    return " ".join(item.long_text.paragraphs)


def _items(path: Path) -> tuple[str, list[Item]]:
    try:
        doc = GAEBParser.parse(str(path))
    except PyGAEBError as error:
        raise InputError("unreadable_gaeb", f"Keine lesbare GAEB-Datei: {path.name}", file=path.name) from error
    award = doc.award
    name = award.project_name or award.description or path.stem
    items = list(award.boq.iter_items())
    if not items:
        raise InputError("no_items", f"Keine Positionen gefunden: {path.name}", file=path.name)
    seen: set[str] = set()
    for item in items:
        if item.oz in seen:
            raise InputError(
                "duplicate_item",
                f"{path.name}: OZ {item.oz} ist mehrfach vorhanden",
                file=path.name,
                items=item.oz,
            )
        seen.add(item.oz)
    return name, items


def read_tender(path: Path) -> Tender:
    name, items = _items(path)
    return Tender(
        project_name=name,
        items=tuple(
            TenderItem(
                oz=item.oz,
                short_text=item.short_text,
                long_text=_long_text(item),
                qty=item.qty or Decimal(0),
                unit=item.unit or "",
            )
            for item in items
        ),
    )


def read_bid(path: Path, bidder_name: str) -> Bid:
    _, items = _items(path)
    prices = {item.oz: item.unit_price for item in items if item.unit_price is not None}
    if not prices:
        raise InputError("no_unit_prices", f"Keine Einheitspreise gefunden: {path.name}", file=path.name)
    return Bid(bidder_id=path.stem, bidder_name=bidder_name, unit_prices=prices)
