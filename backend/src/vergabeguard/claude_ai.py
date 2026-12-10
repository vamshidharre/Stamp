import os
import re
from collections.abc import Iterable

import anthropic
from anthropic.types.beta import BetaMessageParam as MessageParam
from pydantic import BaseModel

DEFAULT_MODEL = "claude-opus-5-5"
NUMBER = re.compile(r"\d+(?:[.,]\d+)*")
NUMBER_WORD = re.compile(
    r"\b(?:(?:zwei|drei|vier|fünf|zehn)(?:mal|fach\w*)?|sechs|sieben|neun|zwanzig|hundert|tausend|"
    r"hälfte|drittel|viertel|doppelt\w*)\b",
    re.IGNORECASE,
)


def model_name() -> str:
    return os.environ.get("VERGABEGUARD_MODEL", DEFAULT_MODEL)


def is_configured() -> bool:
    return bool(os.environ.get("ANTHROPIC_API_KEY"))


def numbers_in(text: str) -> set[str]:
    return set(NUMBER.findall(text))


def only_known_numbers(texts: Iterable[str], allowed: set[str]) -> bool:
    return all(numbers_in(text) <= allowed and not NUMBER_WORD.search(text) for text in texts)


def ask[Out: BaseModel](system: str, prompt: str, schema: type[Out]) -> Out | None:
    return converse(system, [{"role": "user", "content": prompt}], schema)


def converse[Out: BaseModel](system: str, messages: list[MessageParam], schema: type[Out]) -> Out | None:
    if not is_configured():
        return None
    client = anthropic.Anthropic(timeout=90.0, max_retries=1)
    try:
        response = client.beta.messages.parse(
            model=model_name(),
            max_tokens=8000,
            betas=["server-side-fallback-2026-07-01"],
            fallbacks="default",
            output_config={"effort": "low"},
            system=system,
            messages=messages,
            output_format=schema,
        )
    except anthropic.APIConnectionError:
        return None
    except anthropic.APIStatusError:
        return None
    if response.stop_reason == "refusal":
        return None
    return response.parsed_output
