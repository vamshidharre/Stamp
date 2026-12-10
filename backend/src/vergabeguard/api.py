import tempfile
from dataclasses import asdict, dataclass
from datetime import date
from decimal import Decimal
from pathlib import Path
from typing import Annotated
from uuid import uuid4

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from vergabeguard.claude_ai import is_configured, model_name
from vergabeguard.gaeb_io import Bid, Tender, read_bid, read_tender
from vergabeguard.law import load_law
from vergabeguard.review import Explanation, Risk, draft_letter, explain_flags, tender_risks
from vergabeguard.scenario import load_demo
from vergabeguard.scoring import Analysis, analyse

MAX_UPLOAD_BYTES = 5_000_000
DEMO_CASE = "demo"


@dataclass
class Case:
    tender: Tender
    bids: list[Bid]
    analysis: Analysis
    risks: list[Risk] | None = None
    explanations: list[Explanation] | None = None


class LetterRequest(BaseModel):
    bidder_id: str
    flag_ids: list[str]


app = FastAPI(title="VergabeGuard", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)
cases: dict[str, Case] = {}


def _jsonable(value: object) -> object:
    if isinstance(value, Decimal):
        return str(value)
    if isinstance(value, dict):
        return {k: _jsonable(v) for k, v in value.items()}
    if isinstance(value, list | tuple):
        return [_jsonable(v) for v in value]
    return value


def _make_case(tender: Tender, bids: list[Bid]) -> Case:
    return Case(tender=tender, bids=bids, analysis=analyse(tender, bids))


def _case(case_id: str) -> Case:
    if case_id == DEMO_CASE and DEMO_CASE not in cases:
        cases[DEMO_CASE] = _make_case(*load_demo())
    if case_id not in cases:
        raise HTTPException(status_code=404, detail="Unbekannter Vorgang")
    return cases[case_id]


def _case_view(case_id: str, case: Case) -> object:
    price_table = [
        {
            "oz": item.oz,
            "short_text": item.short_text,
            "qty": item.qty,
            "unit": item.unit,
            "prices": {b.bidder_id: b.unit_prices.get(item.oz) for b in case.bids},
        }
        for item in case.tender.items
    ]
    return _jsonable({"case_id": case_id, "analysis": asdict(case.analysis), "items": price_table})


@app.get("/api/health")
def health() -> dict[str, object]:
    return {"ok": True, "claude": is_configured(), "model": model_name()}


@app.get("/api/law")
def law() -> object:
    store = load_law()
    return {"checked": store.checked, "sources": [asdict(s) for s in store.sources]}


@app.get("/api/cases/{case_id}")
def get_case(case_id: str) -> object:
    return _case_view(case_id, _case(case_id))


async def _save(upload: UploadFile, folder: Path) -> Path:
    name = Path(upload.filename or "").name
    if Path(name).suffix.upper() not in {".X83", ".X84"}:
        raise HTTPException(status_code=422, detail=f"Nur GAEB X83/X84: {name}")
    data = await upload.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail=f"Datei zu groß: {name}")
    path = folder / name
    path.write_bytes(data)
    return path


@app.post("/api/cases", status_code=201)
async def create_case(tender: Annotated[UploadFile, File()], bids: Annotated[list[UploadFile], File()]) -> object:
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        tender_path = await _save(tender, folder)
        bid_paths = [await _save(b, folder) for b in bids]
        try:
            parsed = _make_case(read_tender(tender_path), [read_bid(p, p.stem) for p in bid_paths])
        except ValueError as error:
            raise HTTPException(status_code=422, detail=str(error)) from error
    case_id = uuid4().hex
    cases[case_id] = parsed
    return _case_view(case_id, parsed)


@app.get("/api/cases/{case_id}/risks")
def get_risks(case_id: str) -> object:
    case = _case(case_id)
    if case.risks is None:
        case.risks = tender_risks(case.tender)
    return _jsonable([asdict(r) for r in case.risks])


@app.get("/api/cases/{case_id}/explanations")
def get_explanations(case_id: str) -> object:
    case = _case(case_id)
    if case.explanations is None:
        case.explanations = explain_flags(case.analysis)
    return [asdict(e) for e in case.explanations]


@app.post("/api/cases/{case_id}/letter")
def post_letter(case_id: str, request: LetterRequest) -> object:
    case = _case(case_id)
    if request.bidder_id not in {b.bidder_id for b in case.bids}:
        raise HTTPException(status_code=422, detail="Unbekannter Bieter")
    try:
        letter = draft_letter(case.analysis, request.bidder_id, request.flag_ids, date.today())
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
    return asdict(letter)
