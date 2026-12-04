"""Stale demo journeys refresh themselves, exactly once, and archived runs become read-only."""
from datetime import timedelta

import pytest
from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import sessionmaker

from app.config import settings
from app.db import create_schema, make_engine, utcnow
from app.models import ACTUAL, DemoRefresh, TrainRun, User
from app.seed import create_demo_runs, refresh_demo_if_stale, seed_reference
from app.services import apply_event


@pytest.fixture()
def db(monkeypatch):
    monkeypatch.setattr(settings, "demo_auto_reset_min", 60)
    eng = make_engine("sqlite://")          # its own throwaway database, separate from the API tests
    create_schema(eng)
    with sessionmaker(bind=eng, expire_on_commit=False)() as session:
        seed_reference(session)
        create_demo_runs(session)
        yield session


def active_runs(db):
    return list(db.execute(select(TrainRun).where(TrainRun.status != "ARCHIVED").order_by(TrainRun.id)).scalars())


def test_recent_demo_is_left_alone(db):
    before = [r.id for r in active_runs(db)]
    assert refresh_demo_if_stale(db, now=utcnow() + timedelta(minutes=30)) is False
    assert [r.id for r in active_runs(db)] == before


def test_stale_demo_starts_fresh_journeys_and_archives_old_ones(db):
    old = [r.id for r in active_runs(db)]
    later = utcnow() + timedelta(hours=3)
    assert refresh_demo_if_stale(db, now=later) is True
    new = active_runs(db)
    assert len(new) == 3 and not set(old) & {r.id for r in new}
    assert all(db.get(TrainRun, i).status == "ARCHIVED" for i in old)     # archived, never deleted
    dakshin = next(r for r in new if r.train_number == "12722")
    # the new story is told relative to the refresh time (Dakshin left Delhi 155 min earlier)
    assert abs((later - timedelta(minutes=155)) - dakshin.scheduled_start.replace(tzinfo=later.tzinfo)) < timedelta(minutes=1)


def test_concurrent_refresh_happens_only_once(db):
    # Another request already claimed the refresh of this demo (same newest run id).
    newest = max(r.id for r in db.execute(select(TrainRun)).scalars())
    db.add(DemoRefresh(replaces=f"after-run-{newest}"))
    db.commit()
    before = [r.id for r in active_runs(db)]
    assert refresh_demo_if_stale(db, now=utcnow() + timedelta(hours=3)) is False
    assert [r.id for r in active_runs(db)] == before


def test_recorded_activity_keeps_the_demo_alive(db):
    dakshin = next(r for r in active_runs(db) if r.train_number == "12722")
    op = db.get(User, dakshin.operator_id)
    later = utcnow() + timedelta(minutes=50)
    apply_event(db, dakshin, op, ACTUAL, "arr", 2, None, None, now=later)   # crew reports 50 min later
    assert refresh_demo_if_stale(db, now=later + timedelta(minutes=40)) is False


def test_turned_off_with_zero(db, monkeypatch):
    monkeypatch.setattr(settings, "demo_auto_reset_min", 0)
    assert refresh_demo_if_stale(db, now=utcnow() + timedelta(days=3)) is False


def test_archived_run_is_read_only(db):
    dakshin = next(r for r in active_runs(db) if r.train_number == "12722")
    op = db.get(User, dakshin.operator_id)
    refresh_demo_if_stale(db, now=utcnow() + timedelta(hours=3))
    db.refresh(dakshin)
    with pytest.raises(HTTPException) as e:
        apply_event(db, dakshin, op, ACTUAL, "arr", 2, None, None)
    assert e.value.status_code == 409 and "archived" in e.value.detail
