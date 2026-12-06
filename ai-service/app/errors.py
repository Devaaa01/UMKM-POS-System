"""Error codes of the API contract, with their HTTP status and user message."""

_FALLBACK_NOTE = " Berikut ringkasan otomatis sementara."

ERRORS: dict[str, tuple[int, str]] = {
    "unauthorized": (401, "Akses ke asisten AI ditolak."),
    "invalid_request": (422, "Data yang dikirim ke asisten AI tidak sesuai format."),
    "rate_limited": (429, "Kuota asisten AI sedang habis." + _FALLBACK_NOTE),
    "upstream_invalid_response": (502, "Jawaban asisten AI tidak bisa dipakai." + _FALLBACK_NOTE),
    "upstream_unavailable": (503, "Asisten AI tidak bisa dihubungi." + _FALLBACK_NOTE),
    "upstream_timeout": (504, "Asisten AI sedang lambat merespons." + _FALLBACK_NOTE),
}


class ServiceError(Exception):
    """Raised anywhere in the service; `code` is a key of ERRORS."""

    def __init__(self, code: str, detail: str = ""):
        super().__init__(detail or code)
        self.code = code
