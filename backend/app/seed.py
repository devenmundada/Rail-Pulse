"""Mocked reference data and demo runs (see README "What is mocked").

Timetables are realistic but not official. "Fastest run" and "shortest halt" values are
estimates (about 90-95% of the scheduled run, plus known slack such as Chandrapur -> Ballarshah).
Past journeys (HISTORY_DAYS per train) are simulated so the engine has something to learn
typical section times from; in production that history is simply the journeys crews reported.
"""
from __future__ import annotations

import random
from datetime import datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .config import settings
from .db import aware, utcnow
from .engine import StopPlan, recompute
from .models import (ACTUAL, ADMIN, OPERATOR, OVERRIDE, PASSENGER, DemoRefresh, RouteStop, RunEvent, Station,
                     Train, TrainRun, User)
from .security import hash_password
from .services import IST, apply_event, plan_for, route_stops, write_revisions

DEMO_PASSWORD = "railpulse123"

STATIONS = {
    "NZM": ("Hazrat Nizamuddin", "Delhi"), "AGC": ("Agra Cantt", "Agra"),
    "VGLJ": ("Jhansi", "Jhansi"), "ET": ("Itarsi Jn", "Itarsi"), "NGP": ("Nagpur", "Nagpur"),
    "CD": ("Chandrapur", "Chandrapur"), "BPQ": ("Ballarshah", "Ballarshah"),
    "KZJ": ("Kazipet Jn", "Warangal"), "SC": ("Secunderabad", "Hyderabad"),
    "MMCT": ("Mumbai Central", "Mumbai"), "BVI": ("Borivali", "Mumbai"), "ST": ("Surat", "Surat"),
    "BRC": ("Vadodara", "Vadodara"), "RTM": ("Ratlam Jn", "Ratlam"), "KOTA": ("Kota Jn", "Kota"),
    "NDLS": ("New Delhi", "Delhi"),
    "CSMT": ("Mumbai CSMT", "Mumbai"), "KYN": ("Kalyan Jn", "Kalyan"), "NK": ("Nashik Road", "Nashik"),
    "BSL": ("Bhusaval Jn", "Bhusaval"), "AK": ("Akola Jn", "Akola"), "BD": ("Badnera Jn", "Amravati"),
    "WR": ("Wardha Jn", "Wardha"), "G": ("Gondia Jn", "Gondia"),
}

# (code, arr_offset, dep_offset, fastest_run_from_previous, shortest_halt)
ROUTES = {
    ("12722", "Dakshin Express"): [
        ("NZM", None, 0, 0, 0), ("AGC", 150, 155, 140, 2), ("VGLJ", 310, 320, 145, 3),
        ("ET", 600, 610, 260, 3), ("NGP", 900, 910, 275, 3), ("CD", 1045, 1047, 130, 1),
        ("BPQ", 1080, 1090, 13, 3),           # scheduled 33 min, really ~10-13: the classic slack
        ("KZJ", 1300, 1302, 195, 1), ("SC", 1440, None, 125, 0),
    ],
    ("12951", "Mumbai Rajdhani"): [
        ("MMCT", None, 0, 0, 0), ("BVI", 22, 24, 19, 1), ("ST", 163, 168, 128, 2),
        ("BRC", 246, 256, 70, 3), ("RTM", 425, 428, 155, 1), ("KOTA", 615, 625, 170, 3),
        ("NDLS", 932, None, 280, 0),
    ],
    ("12105", "Vidarbha Express"): [
        ("CSMT", None, 0, 0, 0), ("KYN", 52, 55, 46, 1), ("NK", 195, 200, 128, 2),
        ("BSL", 375, 385, 160, 3), ("AK", 520, 525, 122, 2), ("BD", 610, 615, 77, 2),
        ("WR", 705, 708, 82, 1), ("NGP", 790, 805, 75, 3), ("G", 935, None, 118, 0),
    ],
}

USERS = [
    ("admin@railpulse.demo", "Control Room Admin", ADMIN),
    ("op.dakshin@railpulse.demo", "R. Sharma (Train Manager, 12722)", OPERATOR),
    ("op.rajdhani@railpulse.demo", "S. Iyer (Train Manager, 12951)", OPERATOR),
    ("op.vidarbha@railpulse.demo", "A. Khan (Train Manager, 12105)", OPERATOR),
    ("passenger@railpulse.demo", "Priya (Passenger)", PASSENGER),
]
OPERATOR_FOR = {"12722": "op.dakshin@railpulse.demo", "12951": "op.rajdhani@railpulse.demo",
                "12105": "op.vidarbha@railpulse.demo"}


def seed_reference(db: Session) -> None:
    for code, (name, city) in STATIONS.items():
        if db.get(Station, code) is None:
            db.add(Station(code=code, name=name, city=city))
    for (number, name), rows in ROUTES.items():
        if db.get(Train, number) is None:
            db.add(Train(number=number, name=name))
            for seq, (code, arr, dep, run, halt) in enumerate(rows, start=1):
                db.add(RouteStop(train_number=number, seq=seq, station_code=code, arr_offset_min=arr,
                                 dep_offset_min=dep, min_run_min=run, min_halt_min=halt, is_commercial=True))
    for email, name, role in USERS:
        if db.execute(select(User).where(User.email == email)).scalar_one_or_none() is None:
            db.add(User(email=email, name=name, role=role, password_hash=hash_password(DEMO_PASSWORD)))
    db.commit()
    seed_history(db)


HISTORY_DAYS = 10        # simulated past journeys per train (see seed_history)


def _simulate(rng: random.Random, plan: list[StopPlan], late_at_start: int,
              effort: dict[int, float]) -> list[tuple[int, str, datetime]]:
    """One plausible past journey: (seq, kind, actual time) for every arrival and departure.
    A late train runs each section `effort` of the way from its scheduled to its fastest time
    (sections differ: some always run fast, like Chandrapur -> Ballarshah); on time it keeps to
    the timetable with a minute or two of noise."""
    out: list[tuple[int, str, datetime]] = []
    t = plan[0].sched_dep + timedelta(minutes=late_at_start)
    out.append((plan[0].seq, "dep", t))
    for prev, stop in zip(plan, plan[1:]):
        sched_run = (stop.sched_arr - prev.sched_dep).total_seconds() / 60
        late = (t - prev.sched_dep).total_seconds() / 60
        if late >= 5:
            run = sched_run - effort[stop.seq] * (sched_run - stop.min_run_min) + rng.uniform(-1.5, 1.5)
        else:
            run = sched_run + rng.uniform(-1, 2)
        t = t + timedelta(minutes=round(max(run, stop.min_run_min)))
        out.append((stop.seq, "arr", t))
        if stop.sched_dep is None:
            break
        sched_halt = (stop.sched_dep - stop.sched_arr).total_seconds() / 60
        halt = stop.min_halt_min + 0.5 * (sched_halt - stop.min_halt_min) + rng.uniform(-0.5, 0.5)
        dep = t + timedelta(minutes=max(stop.min_halt_min, round(halt)))
        t = max(dep, stop.sched_dep) if stop.is_commercial else dep   # never leave passengers early
        out.append((stop.seq, "dep", t))
    return out


def seed_history(db: Session, now: datetime | None = None) -> None:
    """Simulated past journeys, once per train (a marker row makes it idempotent and race-safe).
    Stored like any reported journey (archived runs + ACTUAL events), so the engine learns from
    them exactly as it would from real crew reports."""
    now = (aware(now) or utcnow()).replace(second=0, microsecond=0)
    for (number, _name) in ROUTES:
        if db.execute(select(DemoRefresh).where(DemoRefresh.replaces == f"history-{number}")).first():
            continue
        op = db.execute(select(User).where(User.email == OPERATOR_FOR[number])).scalar_one_or_none()
        if op is None:
            continue
        db.add(DemoRefresh(replaces=f"history-{number}", created_at=now))
        try:
            db.flush()
        except IntegrityError:
            db.rollback()
            continue
        rng = random.Random(f"railpulse-history-{number}")
        stops = route_stops(db, number)
        # How hard crews can push on each section (1 = always the fastest time); fixed per section.
        effort = {s.seq: rng.uniform(0.35, 0.8) for s in stops}
        if number == "12722":
            effort[7] = 0.9          # Chandrapur -> Ballarshah: scheduled 33, really ~13-15
        for day in range(HISTORY_DAYS, 0, -1):
            start = now - timedelta(days=day, minutes=rng.randint(0, 30))
            run = TrainRun(train_number=number, run_date=start.astimezone(IST).date(), scheduled_start=start,
                           operator_id=op.id, status="ARCHIVED", created_at=start - timedelta(hours=6))
            db.add(run)
            db.flush()
            late = 0 if day % 4 == 0 else rng.randint(40, 150)   # most of these journeys ran late
            for seq, kind, at in _simulate(rng, plan_for(run, stops), late, effort):
                db.add(RunEvent(run_id=run.id, stop_seq=seq, event_type=ACTUAL, kind=kind, value_time=at,
                                created_by=op.id, created_at=at + timedelta(minutes=1)))
        db.commit()


def _new_run(db: Session, number: str, start: datetime) -> TrainRun:
    op = db.execute(select(User).where(User.email == OPERATOR_FOR[number])).scalar_one()
    run = TrainRun(train_number=number, run_date=start.astimezone(IST).date(), scheduled_start=start,
                   operator_id=op.id, status="SCHEDULED")
    db.add(run)
    db.flush()
    plan = plan_for(run, route_stops(db, number))
    write_revisions(db, run.id, recompute(plan, {}, None), None, created_at=start - timedelta(hours=6))
    db.commit()
    return run


def create_demo_runs(db: Session, now: datetime | None = None) -> list[int]:
    """Archive old runs (history is kept) and start a fresh story relative to the real clock:
    - 12722 Dakshin: left Delhi on time; due at Agra 5 minutes ago, no report yet (try the operator flow)
    - 12951 Rajdhani: ~7 h into the journey, with recorded delays and one crew estimate
    - 12105 Vidarbha: starts in 90 minutes (timetable only)
    """
    now = aware(now) or utcnow()
    now = now.replace(second=0, microsecond=0)
    # Keep the demo accounts' display names in line with USERS (users is mutable reference data).
    for email, name, _role in USERS:
        user = db.execute(select(User).where(User.email == email)).scalar_one_or_none()
        if user is not None and user.name != name:
            user.name = name
    for run in db.execute(select(TrainRun).where(TrainRun.status != "ARCHIVED")).scalars():
        run.status = "ARCHIVED"
    db.commit()
    seed_history(db, now)          # databases created before history existed get it here

    ops = {n: db.execute(select(User).where(User.email == e)).scalar_one() for n, e in OPERATOR_FOR.items()}

    dakshin = _new_run(db, "12722", now - timedelta(minutes=155))
    apply_event(db, dakshin, ops["12722"], ACTUAL, "dep", 1, aware(dakshin.scheduled_start), None,
                now=aware(dakshin.scheduled_start) + timedelta(minutes=1))

    rajdhani = _new_run(db, "12951", now - timedelta(minutes=420))
    s = aware(rajdhani.scheduled_start)
    story = [(1, "dep", 5), (2, "arr", 27), (2, "dep", 30), (3, "arr", 183), (3, "dep", 185),
             (4, "arr", 261), (4, "dep", 266)]   # minutes after scheduled start
    for seq, kind, minute in story:
        at = s + timedelta(minutes=minute)
        apply_event(db, rajdhani, ops["12951"], ACTUAL, kind, seq, at, None, now=at + timedelta(minutes=1))
    try:
        apply_event(db, rajdhani, ops["12951"], OVERRIDE, "arr", 6, s + timedelta(minutes=640),
                    "Speed restriction near Kota", now=now - timedelta(minutes=20))
    except Exception:  # noqa: BLE001 - the demo story should never block a reset
        db.rollback()

    vidarbha = _new_run(db, "12105", now + timedelta(minutes=90))
    return [dakshin.id, rajdhani.id, vidarbha.id]


def demo_last_activity(db: Session) -> datetime | None:
    """When the current demo last moved: its newest run was created, or someone recorded something on it."""
    active = select(TrainRun.id).where(TrainRun.status != "ARCHIVED")
    last_run = db.execute(select(func.max(TrainRun.created_at)).where(TrainRun.status != "ARCHIVED")).scalar()
    last_event = db.execute(select(func.max(RunEvent.created_at)).where(RunEvent.run_id.in_(active))).scalar()
    times = [aware(t) for t in (last_run, last_event) if t is not None]
    return max(times) if times else None


def refresh_demo_if_stale(db: Session, now: datetime | None = None) -> bool:
    """Demo journeys are timed from the last reset, so after a quiet spell they look absurdly late.
    If nothing happened for `DEMO_AUTO_RESET_MINUTES`, start fresh journeys (old ones are archived).
    Returns True if this call refreshed the demo."""
    if settings.demo_auto_reset_min <= 0:
        return False
    now = aware(now) or utcnow()
    last = demo_last_activity(db)
    if last is not None and now - last < timedelta(minutes=settings.demo_auto_reset_min):
        return False
    # Claim this refresh: the unique key lets exactly one concurrent request do it.
    newest = db.execute(select(func.max(TrainRun.id))).scalar() or 0
    db.add(DemoRefresh(replaces=f"after-run-{newest}", created_at=now))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        return False
    create_demo_runs(db, now)
    return True


def seed_all(db: Session) -> None:
    seed_reference(db)
    if db.execute(select(TrainRun).where(TrainRun.status != "ARCHIVED")).first() is None:
        create_demo_runs(db)
