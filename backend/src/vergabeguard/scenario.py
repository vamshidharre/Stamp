from vergabeguard.demo_data import BIDDERS, DEMO_DIR, ESTIMATE_NAME, ESTIMATE_STEM, write_demo
from vergabeguard.gaeb_io import Bid, Tender, read_bid, read_tender

TENDER_FILE = "ausschreibung_schule_1972.X83"


def _ensure_demo_files() -> None:
    if not (DEMO_DIR / TENDER_FILE).exists() or not (DEMO_DIR / f"{ESTIMATE_STEM}.X84").exists():
        write_demo()


def load_demo() -> tuple[Tender, list[Bid]]:
    _ensure_demo_files()
    tender = read_tender(DEMO_DIR / TENDER_FILE)
    bids = [read_bid(DEMO_DIR / f"{b.file_stem}.X84", b.name) for b in BIDDERS]
    return tender, bids


def load_demo_estimate() -> Bid:
    _ensure_demo_files()
    return read_bid(DEMO_DIR / f"{ESTIMATE_STEM}.X84", ESTIMATE_NAME)
