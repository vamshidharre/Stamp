import json
from dataclasses import dataclass
from functools import cache
from pathlib import Path

LAW_FILE = Path(__file__).resolve().parents[2] / "data" / "law" / "sources.json"


@dataclass(frozen=True)
class LawSource:
    id: str
    level: str
    cite: str
    title: str
    quote: str
    version: str
    url: str


@dataclass(frozen=True)
class LawStore:
    checked: str
    sources: tuple[LawSource, ...]

    def get(self, source_id: str) -> LawSource:
        for source in self.sources:
            if source.id == source_id:
                return source
        raise KeyError(source_id)


@cache
def load_law() -> LawStore:
    raw = json.loads(LAW_FILE.read_text(encoding="utf-8"))
    return LawStore(checked=raw["checked"], sources=tuple(LawSource(**s) for s in raw["sources"]))
