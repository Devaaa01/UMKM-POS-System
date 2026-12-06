from datetime import datetime, timedelta, timezone

# A fixed offset avoids needing the tzdata package on Windows; WIB has no DST.
WIB = timezone(timedelta(hours=7))


def now_wib() -> datetime:
    return datetime.now(WIB)
