from datetime import date
from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Path, Query

from .repositories import item_repository
from .schemas import ItemPublic, ItemTracking
from .security import require_internal_key

router = APIRouter(prefix='/items', tags=['Lost & Found'], dependencies=[Depends(require_internal_key)])


@router.get('', response_model=list[ItemPublic])
def search_items(
    item_type: Annotated[Literal['HILANG', 'TEMUAN'] | None, Query(alias='type')] = None,
    category: Annotated[str | None, Query(min_length=1, max_length=120)] = None,
    location: Annotated[str | None, Query(min_length=1, max_length=240)] = None,
    date_from: date | None = None,
    date_to: date | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 25,
    offset: Annotated[int, Query(ge=0)] = 0,
):
    if date_from and date_to and date_from > date_to:
        raise HTTPException(status_code=400, detail='date_from must be on or before date_to')
    return item_repository.search(item_type, category, location, date_from, date_to, limit, offset)


@router.get('/track/{tracking_code}', response_model=ItemTracking)
def track_item(tracking_code: Annotated[str, Path(min_length=16, max_length=128)]):
    result = item_repository.track(tracking_code)
    if result is None:
        raise HTTPException(status_code=404, detail='Tracking code was not found')
    return result


@router.get('/{item_id}', response_model=ItemPublic)
def get_item(item_id: UUID):
    item = item_repository.get(item_id)
    if item is None:
        raise HTTPException(status_code=404, detail='Item was not found')
    return item
