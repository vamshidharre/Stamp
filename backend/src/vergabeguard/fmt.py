from datetime import date
from decimal import Decimal


def eur(value: Decimal) -> str:
    text = f"{value:,.2f}"
    return text.replace(",", "_").replace(".", ",").replace("_", ".")


def pct(value: Decimal) -> str:
    return f"{value:.1f}".replace(".", ",")


def qty(value: Decimal) -> str:
    return eur(value) if value != value.to_integral_value() else f"{int(value):,}".replace(",", ".")


def day(value: date) -> str:
    return value.strftime("%d.%m.%Y")
