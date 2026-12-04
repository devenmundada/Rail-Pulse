from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import ADMIN, OPERATOR, User
from ..security import require_roles
from ..seed import create_demo_runs

router = APIRouter(prefix="/api/admin", tags=["admin"])


@router.post("/demo/reset")
def reset_demo(db: Session = Depends(get_db), _: User = Depends(require_roles(ADMIN, OPERATOR))):
    """Start fresh demo runs relative to the current time. Old runs are archived, never deleted."""
    return {"run_ids": create_demo_runs(db)}
