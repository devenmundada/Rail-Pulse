"""Write endpoints for train operators (and admins)."""
from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from .. import services
from ..db import get_db
from ..models import ADMIN, OPERATOR, TrainRun, User
from ..security import ensure_can_operate, require_roles
from ..seed import refresh_demo_if_stale

router = APIRouter(prefix="/api/operator", tags=["operator"])
operator_only = require_roles(OPERATOR, ADMIN)


class EventIn(BaseModel):
    event_type: Literal["ACTUAL", "OVERRIDE", "CONFIRM"]
    kind: Literal["arr", "dep"]
    stop_seq: int
    value_time: datetime | None = None        # ACTUAL: defaults to now; OVERRIDE: required
    reason: str | None = Field(default=None, max_length=300)
    client_event_id: str | None = Field(default=None, max_length=64)   # makes double taps harmless


@router.get("/runs")
def my_runs(db: Session = Depends(get_db), user: User = Depends(operator_only)):
    refresh_demo_if_stale(db)
    q = (select(TrainRun).where(TrainRun.status != "ARCHIVED")
         .options(selectinload(TrainRun.train), selectinload(TrainRun.operator)).order_by(TrainRun.scheduled_start))
    if user.role == OPERATOR:
        q = q.where(TrainRun.operator_id == user.id)
    return [services.run_summary(db, r) for r in db.execute(q).scalars()]


def _act(run_id: int, body: EventIn, db: Session, user: User, preview: bool) -> dict:
    run = services.get_run(db, run_id, lock=not preview)
    ensure_can_operate(user, run)
    result = services.apply_event(db, run, user, body.event_type, body.kind, body.stop_seq, body.value_time,
                                  body.reason, body.client_event_id, preview=preview)
    if not preview:
        result["run"] = services.run_view(db, services.get_run(db, run_id))
    return result


@router.post("/runs/{run_id}/preview")
def preview(run_id: int, body: EventIn, db: Session = Depends(get_db), user: User = Depends(operator_only)):
    """What would change if this were saved? Nothing is written."""
    return _act(run_id, body, db, user, preview=True)


@router.post("/runs/{run_id}/events")
def record(run_id: int, body: EventIn, db: Session = Depends(get_db), user: User = Depends(operator_only)):
    return _act(run_id, body, db, user, preview=False)
