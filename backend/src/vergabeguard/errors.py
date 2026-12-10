from typing import Any


class InputError(ValueError):
    def __init__(self, code: str, message: str, **params: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.params = params

    def detail(self) -> dict[str, Any]:
        return {"code": self.code, "message": self.message, "params": self.params}
