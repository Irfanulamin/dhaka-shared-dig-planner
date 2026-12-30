class Problem(Exception):
    """An answer the person can act on: what went wrong, and what to do."""

    def __init__(self, status: int, code: str, message: str, field: str | None = None):
        self.status, self.code, self.message, self.field = status, code, message, field
        super().__init__(message)


def not_allowed(message: str) -> Problem:
    return Problem(403, "not_allowed", message)
