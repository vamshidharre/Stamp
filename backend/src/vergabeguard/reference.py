import json
from functools import cache
from pathlib import Path

BASIS_FILE = Path(__file__).resolve().parents[2] / "data" / "reference" / "estimate_basis.json"


@cache
def load_demo_estimate_basis() -> dict[str, object]:
    return json.loads(BASIS_FILE.read_text(encoding="utf-8"))
