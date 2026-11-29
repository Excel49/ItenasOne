from datetime import datetime
from zoneinfo import ZoneInfo
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path

from .repositories import ticket_repository
from .schemas import CategoryResponse, PublicTrackingResponse, TicketCreate, TicketCreated, TicketSummary
from .security import require_internal_key, require_mhs, require_user

router = APIRouter(prefix="/complaints", tags=["Complaints"], dependencies=[Depends(require_internal_key)])


@router.get('/categories', response_model=list[CategoryResponse])
def categories():
    return ticket_repository.list_categories()


@router.post('', response_model=TicketCreated, status_code=201)
def create_ticket(body: TicketCreate, user=Depends(require_user)):
    reporter_id = require_mhs(user)
    today = datetime.now(ZoneInfo('Asia/Jakarta')).date()
    return ticket_repository.create(reporter_id, body, today)


@router.get('/mine', response_model=list[TicketSummary])
def my_tickets(user=Depends(require_user)):
    reporter_id = require_mhs(user)
    return ticket_repository.list_mine(reporter_id)


@router.get('/track/{tracking_code}', response_model=PublicTrackingResponse)
def track_ticket(tracking_code: Annotated[str, Path(min_length=16, max_length=128)]):
    result = ticket_repository.public_tracking(tracking_code)
    if result is None:
        raise HTTPException(status_code=404, detail='Tracking code was not found')
    return result
