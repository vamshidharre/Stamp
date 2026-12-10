from vergabeguard.demo_data import BIDDERS, DEMO_DIR, write_demo
from vergabeguard.gaeb_io import Bid, Tender, read_bid, read_tender

TENDER_FILE = "ausschreibung_schule_1972.X83"


def load_demo() -> tuple[Tender, list[Bid]]:
    if not (DEMO_DIR / TENDER_FILE).exists():
        write_demo()
    tender = read_tender(DEMO_DIR / TENDER_FILE)
    bids = [read_bid(DEMO_DIR / f"{b.file_stem}.X84", b.name) for b in BIDDERS]
    return tender, bids
