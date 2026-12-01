"""Replay route.csv with the real mEgis VehicleTracker. Print one row per sample."""
import csv
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path
from megis.tracking import VehicleTracker
from shapely.geometry import box

tracker = VehicleTracker({'square': box(0, 0, 2, 2)})
start = datetime(2000, 1, 1, tzinfo=timezone.utc)
writer = csv.writer(sys.stdout, lineterminator='\n')
writer.writerow(['scenario', 'second', 'expected', 'reported', 'match'])
errors = 0
with Path(__file__).with_name('route.csv').open(newline='') as src:
    for r in csv.DictReader(src):
        when = start + timedelta(seconds=int(r['second']))
        events = tracker.update_position(r['scenario'], float(r['y']), float(r['x']), when)
        reported = ','.join(e['event'] for e in events)
        ok = reported == r['expected'] and all(e['timestamp'] == when and e['zone_id'] == 'square' for e in events)
        writer.writerow([r['scenario'], r['second'], r['expected'], reported, ok])
        errors += not ok
sys.exit(bool(errors))
