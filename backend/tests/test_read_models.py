"""Read models: station history always ends at the time the other screens show; demo names stay in sync."""
from datetime import datetime, timedelta

import pytest
from sqlalchemy import select
from sqlalchemy.orm import sessionmaker

from app.db import aware, create_schema, make_engine, utcnow
from app.models import TrainRun, User
from app.seed import create_demo_runs, seed_reference
from app.services import run_view, stop_history


@pytest.fixture()
def db():
    eng = make_engine("sqlite://")
    create_schema(eng)
    with sessionmaker(bind=eng, expire_on_commit=False)() as session:
        seed_reference(session)
        create_demo_runs(session)
        yield session


def dakshin(db):
    return db.execute(select(TrainRun).where(TrainRun.train_number == "12722",
                                             TrainRun.status != "ARCHIVED")).scalar_one()


def test_history_ends_with_the_live_time_when_only_the_clock_moved(db):
    run = dakshin(db)
    later = utcnow() + timedelta(hours=2)            # nobody reported Agra for two hours
    hist = stop_history(db, run, 2, "arr", now=later)
    last = hist["revisions"][-1]
    assert last["live"] is True and last["clock_adjusted"] is True and last["cause"] is None
    agra = next(s for s in run_view(db, run, later)["stops"] if s["seq"] == 2)
    assert datetime.fromisoformat(last["eta"]) == datetime.fromisoformat(agra["arr"]["value"])
    assert hist["revisions"][0]["source"] == "TIMETABLE" and not hist["revisions"][0].get("live")


def test_history_has_no_live_point_when_nothing_moved(db):
    run = dakshin(db)
    hist = stop_history(db, run, 9, "arr", now=utcnow())   # Secunderabad: still as last recorded
    assert not any(r.get("live") for r in hist["revisions"])


def test_demo_reset_keeps_account_names_in_sync(db):
    user = db.execute(select(User).where(User.email == "op.dakshin@railpulse.demo")).scalar_one()
    user.name = "R. Sharma (Loco Pilot, 12722)"           # an older database
    db.commit()
    create_demo_runs(db)
    db.refresh(user)
    assert user.name == "R. Sharma (Train Manager, 12722)"


def test_no_next_station_check_once_the_arrival_is_overdue(db):
    run = dakshin(db)                         # demo: left Delhi on time, Agra was due 5 minutes ago
    assert run_view(db, run, utcnow())["next_check"] is None
    early = run_view(db, run, aware(run.scheduled_start) + timedelta(minutes=30))   # Agra still ahead
    assert early["next_check"]["name"] == "Agra Cantt"
