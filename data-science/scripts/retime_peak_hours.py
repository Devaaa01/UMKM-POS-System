"""Move the synthetic history's busiest hours to 17.00-19.59, in place and reproducibly.

The hourly weights are a simulation assumption taken from the use case, not observed data.
Only the time of day changes. Dates, IDs, row counts, amounts, completion/void durations,
each cell's date format, null markers and the intentional defects stay as they are.
Running it again produces the same files.
"""
import argparse
import random
from collections import defaultdict
from datetime import datetime, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SEED = 217
HOUR_WEIGHTS = {10: 4, 11: 6, 12: 10, 13: 8, 14: 5, 15: 5, 16: 8, 17: 18, 18: 19, 19: 11, 20: 6}
FORMATS = ('%Y-%m-%d %H:%M:%S', '%Y/%m/%d %H:%M:%S', '%d/%m/%Y %H:%M:%S', '%d-%m-%Y %H:%M:%S')
NULLS = {'', '-', 'N/A', 'NULL'}
# file name -> the timestamp that happens after created_at
FILES = {'orders_raw.csv': 'completed_at', 'transactions_raw.csv': 'voided_at'}


def parse(value):
    """Return (datetime, format), or (None, None) for a null marker."""
    if value.strip().upper() in NULLS:
        return None, None
    for fmt in FORMATS:
        try:
            return datetime.strptime(value, fmt), fmt
        except ValueError:
            pass
    raise ValueError(f'Unknown timestamp: {value!r}')


def read_table(path):
    # The raw files have no quoted fields, so a plain split keeps every other byte untouched.
    text = path.read_bytes().decode('utf-8')
    if '"' in text:
        raise ValueError(f'{path.name}: quoted fields are not supported')
    newline = '\r\n' if '\r\n' in text else '\n'
    lines = text.split(newline)
    header = lines[0].lstrip('﻿').split(',')
    rows = [line.split(',') if line else [] for line in lines[1:]]
    return lines[0], header, rows, newline


def order_key(row_id):
    return row_id.replace('TX-SYN', 'Q-SYN')


def new_times(keys):
    """Draw one day's times from HOUR_WEIGHTS and hand them out in order-number order."""
    by_day = defaultdict(list)
    for key in keys:
        by_day[key.split('-')[2]].append(key)
    result = {}
    for day, day_keys in by_day.items():
        rng = random.Random(f'{SEED}-{day}')
        hours = rng.choices(list(HOUR_WEIGHTS), list(HOUR_WEIGHTS.values()), k=len(day_keys))
        seconds = sorted(hour * 3600 + rng.randrange(3600) for hour in hours)
        midnight = datetime.strptime(day, '%Y%m%d')
        day_keys.sort(key=lambda k: int(k.split('-')[3]))
        for key, offset in zip(day_keys, seconds):
            result[key] = midnight + timedelta(seconds=offset)
    return result


def retime(raw_dir):
    tables = {name: read_table(raw_dir / name) for name in FILES}

    old = {}
    for _, header, rows, _ in tables.values():
        id_col, created_col = header.index('id'), header.index('created_at')
        for row in filter(None, rows):
            key = order_key(row[id_col])
            value = parse(row[created_col])[0]
            old.setdefault(key, None)
            if value:
                if old[key] and old[key] != value:
                    raise ValueError(f'{key}: conflicting created_at')
                old[key] = value
    missing = [key for key, value in old.items() if not value]
    if missing:
        raise ValueError(f'No created_at anywhere for: {missing[:5]}')

    new = new_times(old)
    for name, (first_line, header, rows, newline) in tables.items():
        id_col, created_col = header.index('id'), header.index('created_at')
        later_col = header.index(FILES[name])
        for row in filter(None, rows):
            key = order_key(row[id_col])
            created_fmt = parse(row[created_col])[1]
            if created_fmt:
                row[created_col] = new[key].strftime(created_fmt)
            later, later_fmt = parse(row[later_col])
            if later:
                row[later_col] = (new[key] + (later - old[key])).strftime(later_fmt)
        text = newline.join([first_line] + [','.join(row) for row in rows])
        (raw_dir / name).write_bytes(text.encode('utf-8'))
    return len(new)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--raw', type=Path, default=ROOT / 'data' / 'raw')
    args = parser.parse_args()
    print(f'Retimed {retime(args.raw)} orders in {args.raw}')
