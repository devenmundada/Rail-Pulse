"""Read-only endpoints. Open to everyone, with or without an account (writes are in operator.py)."""
from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from .. import services
from ..db import get_db
from ..models import Station, Train, TrainRun, User
from ..security import optional_user
from ..seed import refresh_demo_if_stale

router = APIRouter(prefix="/api", tags=["read"])


@router.get("/runs")
def list_runs(q: str = Query("", max_length=60), db: Session = Depends(get_db), _: User | None = Depends(optional_user)):
    refresh_demo_if_stale(db)
    query = (select(TrainRun).join(Train).where(TrainRun.status != "ARCHIVED")
             .options(selectinload(TrainRun.train), selectinload(TrainRun.operator)).order_by(TrainRun.scheduled_start))
    if q.strip():
        like = f"%{q.strip()}%"
        query = query.where(or_(Train.number.ilike(like), Train.name.ilike(like)))
    return [services.run_summary(db, r) for r in db.execute(query).scalars()]


@router.get("/runs/{run_id}")
def get_run(run_id: int, db: Session = Depends(get_db), _: User | None = Depends(optional_user)):
    return services.run_view(db, services.get_run(db, run_id))


@router.get("/runs/{run_id}/trail")
def get_trail(run_id: int, db: Session = Depends(get_db), _: User | None = Depends(optional_user)):
    return services.trail(db, services.get_run(db, run_id))


@router.get("/runs/{run_id}/stops/{seq}/history")
def get_stop_history(run_id: int, seq: int, kind: str = Query("arr", pattern="^(arr|dep)$"),
                     db: Session = Depends(get_db), _: User | None = Depends(optional_user)):
    return services.stop_history(db, services.get_run(db, run_id), seq, kind)


@router.get("/stations")
def search_stations(q: str = Query("", max_length=60), db: Session = Depends(get_db), _: User | None = Depends(optional_user)):
    query = select(Station).order_by(Station.name)
    if q.strip():
        like = f"%{q.strip()}%"
        query = query.where(or_(Station.code.ilike(like), Station.name.ilike(like), Station.city.ilike(like)))
    return [{"code": s.code, "name": s.name, "city": s.city} for s in db.execute(query.limit(30)).scalars()]


@router.get("/stations/{code}/board")
def get_board(code: str, db: Session = Depends(get_db), _: User | None = Depends(optional_user)):
    station = db.get(Station, code.upper())
    if station is None:
        raise HTTPException(404, "Station not found.")
    refresh_demo_if_stale(db)
    return {"station": {"code": station.code, "name": station.name, "city": station.city},
            "trains": services.station_board(db, station.code)}
