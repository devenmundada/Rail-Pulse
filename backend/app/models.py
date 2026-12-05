"""Tables.

Mutable reference data: users, stations, trains, route_stops, train_runs (status only).
Append-only history:    run_events (what people did), eta_revisions (how expected times changed).
"""
from __future__ import annotations

from datetime import date, datetime

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base, utcnow

# roles
PASSENGER, OPERATOR, ADMIN = "PASSENGER", "OPERATOR", "ADMIN"
# event types (kind = "arr" | "dep")
ACTUAL, OVERRIDE, CONFIRM = "ACTUAL", "OVERRIDE", "CONFIRM"


class User(Base):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(200), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(120))
    password_hash: Mapped[str] = mapped_column(String(200))
    role: Mapped[str] = mapped_column(String(20), default=PASSENGER)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class Station(Base):
    __tablename__ = "stations"
    code: Mapped[str] = mapped_column(String(10), primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    city: Mapped[str] = mapped_column(String(120), default="")


class Train(Base):
    __tablename__ = "trains"
    number: Mapped[str] = mapped_column(String(10), primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    stops: Mapped[list[RouteStop]] = relationship(order_by="RouteStop.seq", back_populates="train")


class RouteStop(Base):
    """One station on a train's timetable. Times are minutes after the origin departure,
    so journeys that cross midnight or last several days need no special handling."""
    __tablename__ = "route_stops"
    __table_args__ = (UniqueConstraint("train_number", "seq"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    train_number: Mapped[str] = mapped_column(ForeignKey("trains.number"), index=True)
    seq: Mapped[int] = mapped_column(Integer)
    station_code: Mapped[str] = mapped_column(ForeignKey("stations.code"), index=True)
    arr_offset_min: Mapped[int | None] = mapped_column(Integer, nullable=True)
    dep_offset_min: Mapped[int | None] = mapped_column(Integer, nullable=True)
    min_run_min: Mapped[int] = mapped_column(Integer, default=0)     # fastest run from previous stop
    min_halt_min: Mapped[int] = mapped_column(Integer, default=0)    # shortest possible halt
    is_commercial: Mapped[bool] = mapped_column(Boolean, default=True)

    train: Mapped[Train] = relationship(back_populates="stops")
    station: Mapped[Station] = relationship()


class TrainRun(Base):
    """One journey of a train on one date (12722 on 4 Dec is a different run from 12722 on 5 Dec)."""
    __tablename__ = "train_runs"
    id: Mapped[int] = mapped_column(primary_key=True)
    train_number: Mapped[str] = mapped_column(ForeignKey("trains.number"), index=True)
    run_date: Mapped[date] = mapped_column(Date, index=True)
    scheduled_start: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    operator_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="SCHEDULED")  # SCHEDULED|RUNNING|COMPLETED|ARCHIVED
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    train: Mapped[Train] = relationship()
    operator: Mapped[User | None] = relationship()


class RunEvent(Base):
    """APPEND-ONLY. Everything a person did: an actual time, an estimate, or a confirmation.
    A correction is a new ACTUAL row that points to the row it supersedes."""
    __tablename__ = "run_events"
    id: Mapped[int] = mapped_column(primary_key=True)
    run_id: Mapped[int] = mapped_column(ForeignKey("train_runs.id"), index=True)
    stop_seq: Mapped[int] = mapped_column(Integer)
    event_type: Mapped[str] = mapped_column(String(20))          # ACTUAL | OVERRIDE | CONFIRM
    kind: Mapped[str] = mapped_column(String(3))                 # arr | dep
    value_time: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    reason: Mapped[str | None] = mapped_column(Text, nullable=True)
    supersedes_event_id: Mapped[int | None] = mapped_column(ForeignKey("run_events.id"), nullable=True)
    client_event_id: Mapped[str | None] = mapped_column(String(64), unique=True, nullable=True)  # idempotency
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    author: Mapped[User] = relationship()


class DemoRefresh(Base):
    """Demo only: one row per automatic refresh of stale demo journeys (and one per train for the
    simulated history, "history-<number>"). `replaces` is unique, so when several serverless
    instances notice the same stale demo at once, only one of them acts on it."""
    __tablename__ = "demo_refreshes"
    id: Mapped[int] = mapped_column(primary_key=True)
    replaces: Mapped[str] = mapped_column(String(40), unique=True)   # "after-run-<newest run id>"
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class EtaRevision(Base):
    """APPEND-ONLY. Every time an expected time changed, and which event caused it.
    The current expected time is the newest row per (run, stop, kind)."""
    __tablename__ = "eta_revisions"
    id: Mapped[int] = mapped_column(primary_key=True)
    run_id: Mapped[int] = mapped_column(ForeignKey("train_runs.id"), index=True)
    stop_seq: Mapped[int] = mapped_column(Integer)
    kind: Mapped[str] = mapped_column(String(3))
    eta: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    source: Mapped[str] = mapped_column(String(20))             # TIMETABLE|SYSTEM|OPERATOR|ACTUAL
    needs_review: Mapped[bool] = mapped_column(Boolean, default=False)
    caused_by_event_id: Mapped[int | None] = mapped_column(ForeignKey("run_events.id"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

    cause: Mapped[RunEvent | None] = relationship()
