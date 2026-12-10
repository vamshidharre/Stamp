import tempfile
import threading
from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from dataclasses import asdict, dataclass, field
from datetime import date
from decimal import Decimal
from pathlib import Path
from typing import Annotated
from uuid import uuid4

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from vergabeguard.chat import ChatRequest, ReviewTrail, answer_question
from vergabeguard.claude_ai import is_configured, model_name
from vergabeguard.errors import InputError
from vergabeguard.gaeb_io import Bid, Tender, read_bid, read_tender
from vergabeguard.grouping import GroupingResult, apply_group_feedback, group_items
from vergabeguard.history import HistoryStore
from vergabeguard.law import load_law
from vergabeguard.reference import load_demo_estimate_basis
from vergabeguard.review import Explanation, Letter, Risk, draft_letter, explain_flags, tender_risks
from vergabeguard.scenario import load_demo, load_demo_estimate
from vergabeguard.scoring import Analysis, analyse

MAX_UPLOAD_BYTES = 5_000_000
MAX_CASES = 50
DEMO_CASE = "demo"
TENDER_SUFFIXES = {".X83", ".P83", ".D83"}
BID_SUFFIXES = {".X84", ".P84", ".D84"}


def _fail(status: int, error: ValueError) -> HTTPException:
    coded = error if isinstance(error, InputError) else InputError("invalid_input", str(error))
    return HTTPException(status_code=status, detail=coded.detail())


@dataclass
class Case:
    tender: Tender
    bids: list[Bid]
    estimate: Bid | None
    analysis: Analysis
    estimate_basis: dict[str, object] | None = None
    risks: list[Risk] | None = None
    explanations: list[Explanation] | None = None
    grouping: GroupingResult | None = None
    letters: dict[tuple[str, tuple[str, ...]], Letter] = field(default_factory=dict)
    lock: threading.Lock = field(default_factory=threading.Lock)


class LetterRequest(BaseModel):
    bidder_id: str
    flag_ids: list[str]


class GroupFeedbackRequest(BaseModel):
    oz: str = ""
    target_group_id: str | None = None
    new_label: str | None = None
    note: str = ""
    reset: bool = False


class OutcomeRequest(BaseModel):
    bidder_id: str
    bidder_name: str
    project_title: str
    year: int
    awarded_total: Decimal
    final_total: Decimal
    delay_days: int = 0
    note: str = ""
    credit_note: str = ""


def _warm_demo() -> None:
    case = _case(DEMO_CASE)
    _risks(case)
    _explanations(case)
    _groups(case)


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncGenerator[None]:
    if is_configured():
        threading.Thread(target=_warm_demo, daemon=True).start()
    yield


app = FastAPI(title="Vergabekompass", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)
cases: dict[str, Case] = {}
cases_lock = threading.Lock()
history_store = HistoryStore()


def _jsonable(value: object) -> object:
    if isinstance(value, Decimal):
        return str(value)
    if isinstance(value, dict):
        return {k: _jsonable(v) for k, v in value.items()}
    if isinstance(value, list | tuple):
        return [_jsonable(v) for v in value]
    return value


def _make_case(tender: Tender, bids: list[Bid], estimate: Bid | None) -> Case:
    return Case(tender=tender, bids=bids, estimate=estimate, analysis=analyse(tender, bids, estimate))


def _case(case_id: str) -> Case:
    with cases_lock:
        if case_id == DEMO_CASE and DEMO_CASE not in cases:
            demo = _make_case(*load_demo(), load_demo_estimate())
            demo.estimate_basis = load_demo_estimate_basis()
            cases[DEMO_CASE] = demo
        if case_id not in cases:
            raise _fail(404, InputError("unknown_case", "Unbekannter Vorgang"))
        return cases[case_id]


def _store(case: Case) -> str:
    case_id = uuid4().hex
    with cases_lock:
        uploaded = [key for key in cases if key != DEMO_CASE]
        for key in uploaded[: max(0, len(uploaded) - MAX_CASES + 1)]:
            del cases[key]
        cases[case_id] = case
    return case_id


def _case_view(case_id: str, case: Case) -> object:
    price_table = [
        {
            "oz": item.oz,
            "short_text": item.short_text,
            "qty": item.qty,
            "unit": item.unit,
            "prices": {b.bidder_id: b.unit_prices.get(item.oz) for b in case.bids},
            "estimate": case.estimate.unit_prices.get(item.oz) if case.estimate else None,
        }
        for item in case.tender.items
    ]
    return _jsonable(
        {
            "case_id": case_id,
            "analysis": asdict(case.analysis),
            "items": price_table,
            "estimate_basis": case.estimate_basis,
        }
    )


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


async def _save(upload: UploadFile, folder: Path, suffixes: set[str], expected_label: str) -> Path:
    name = Path(upload.filename or "").name
    if Path(name).suffix.upper() not in suffixes:
        raise _fail(
            422,
            InputError(
                "wrong_file_type",
                f"Erwartet wird eine {expected_label}-Datei: {name}",
                file=name,
                suffix=expected_label,
            ),
        )
    path = folder / name
    if path.exists():
        raise _fail(422, InputError("duplicate_file", f"Dateiname doppelt: {name}", file=name))
    data = await upload.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise _fail(413, InputError("file_too_large", f"Datei zu groß: {name}", file=name))
    path.write_bytes(data)
    return path


@app.post("/api/cases", status_code=201)
async def create_case(
    tender: Annotated[UploadFile, File()],
    bids: Annotated[list[UploadFile], File()],
    estimate: Annotated[UploadFile | None, File()] = None,
) -> object:
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        tender_path = await _save(tender, folder, TENDER_SUFFIXES, ".X83")
        bid_paths = [await _save(b, folder, BID_SUFFIXES, ".X84") for b in bids]
        estimate_path = await _save(estimate, folder, BID_SUFFIXES, ".X84") if estimate is not None else None
        stems = [p.stem.lower() for p in bid_paths]
        if len(set(stems)) != len(stems):
            raise _fail(422, InputError("duplicate_bid_name", "Zwei Angebote haben denselben Dateinamen"))
        try:
            parsed = _make_case(
                read_tender(tender_path),
                [read_bid(p, p.stem) for p in bid_paths],
                read_bid(estimate_path, "Kostenschätzung") if estimate_path is not None else None,
            )
        except ValueError as error:
            raise _fail(422, error) from error
    case_id = _store(parsed)
    return _case_view(case_id, parsed)


def _risks(case: Case) -> list[Risk]:
    with case.lock:
        if case.risks is None:
            case.risks = tender_risks(case.tender)
        return case.risks


def _explanations(case: Case) -> list[Explanation]:
    with case.lock:
        if case.explanations is None:
            case.explanations = explain_flags(case.analysis)
        return case.explanations


def _groups(case: Case) -> GroupingResult:
    with case.lock:
        if case.grouping is None:
            case.grouping = group_items(case.tender)
        return case.grouping


@app.get("/api/cases/{case_id}/risks")
def get_risks(case_id: str) -> object:
    return _jsonable([asdict(r) for r in _risks(_case(case_id))])


@app.get("/api/cases/{case_id}/explanations")
def get_explanations(case_id: str) -> object:
    return [asdict(e) for e in _explanations(_case(case_id))]


@app.get("/api/cases/{case_id}/groups")
def get_groups(case_id: str) -> object:
    return asdict(_groups(_case(case_id)))


@app.post("/api/cases/{case_id}/groups/feedback")
def post_group_feedback(case_id: str, request: GroupFeedbackRequest) -> object:
    case = _case(case_id)
    with case.lock:
        current = case.grouping or group_items(case.tender)
        try:
            updated = apply_group_feedback(
                case.tender,
                current,
                oz=request.oz,
                target_group_id=request.target_group_id,
                new_label=request.new_label,
                note=request.note,
                reset=request.reset,
            )
        except ValueError as error:
            raise _fail(422, error) from error
        case.grouping = updated
        return asdict(updated)


@app.post("/api/cases/{case_id}/letter")
def post_letter(case_id: str, request: LetterRequest) -> object:
    case = _case(case_id)
    if request.bidder_id not in {b.bidder_id for b in case.bids}:
        raise _fail(422, InputError("unknown_bidder", "Unbekannter Bieter"))
    key = (request.bidder_id, tuple(sorted(set(request.flag_ids))))
    if key not in case.letters:
        try:
            case.letters[key] = draft_letter(case.analysis, request.bidder_id, list(key[1]), date.today())
        except ValueError as error:
            raise _fail(422, error) from error
    return asdict(case.letters[key])


@app.post("/api/cases/{case_id}/chat")
def post_chat(case_id: str, request: ChatRequest) -> object:
    case = _case(case_id)
    trail = ReviewTrail(
        explanations=_explanations(case),
        histories=[history_store.summary(b.bidder_id, b.bidder_name) for b in case.bids],
    )
    return asdict(answer_question(case.analysis, _risks(case), request, trail))


@app.get("/api/cases/{case_id}/history")
def get_history(case_id: str) -> object:
    case = _case(case_id)
    return _jsonable([asdict(history_store.summary(b.bidder_id, b.bidder_name)) for b in case.bids])


@app.post("/api/history", status_code=201)
def add_history(request: OutcomeRequest) -> object:
    try:
        updated = history_store.add(
            bidder_id=request.bidder_id,
            bidder_name=request.bidder_name,
            project_title=request.project_title,
            year=request.year,
            awarded_total=request.awarded_total,
            final_total=request.final_total,
            delay_days=request.delay_days,
            note=request.note,
            credit_note=request.credit_note,
        )
    except ValueError as error:
        raise _fail(422, error) from error
    return _jsonable(asdict(updated))
