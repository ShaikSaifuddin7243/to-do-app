from datetime import UTC, datetime, timedelta

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Query, status
from pymongo import ReturnDocument

from app.db.mongo import mongo
from app.models.todo import SortBy, SortOrder, TodoCreate, TodoResponse, TodoUpdate

router = APIRouter(prefix="/api/todos", tags=["todos"])

PRIORITY_RANK = {"high": 0, "medium": 1, "low": 2}


def _collection():
    if mongo.database is None:
        raise HTTPException(status_code=500, detail="Database is not connected")
    return mongo.database["todos"]


def _serialize(doc: dict) -> TodoResponse:
    return TodoResponse(
        id=str(doc["_id"]),
        title=doc["title"],
        description=doc.get("description", ""),
        completed=doc.get("completed", False),
        priority=doc.get("priority", "medium"),
        due_at=doc.get("due_at"),
        reminder_at=doc.get("reminder_at"),
        repeat_rule=doc.get("repeat_rule", "none"),
        created_at=doc["created_at"],
        updated_at=doc["updated_at"],
        last_completed_at=doc.get("last_completed_at"),
    )


def _object_id(todo_id: str) -> ObjectId:
    if not ObjectId.is_valid(todo_id):
        raise HTTPException(status_code=400, detail="Invalid todo id")
    return ObjectId(todo_id)


def _normalize_and_validate(update_data: dict):
    if "title" in update_data and update_data["title"] is not None:
        update_data["title"] = update_data["title"].strip()
        if not update_data["title"]:
            raise HTTPException(status_code=422, detail="Title cannot be empty")

    if "description" in update_data and update_data["description"] is not None:
        update_data["description"] = update_data["description"].strip()

    due_at = update_data.get("due_at")
    reminder_at = update_data.get("reminder_at")
    if due_at and reminder_at and reminder_at > due_at:
        raise HTTPException(
            status_code=422,
            detail="Reminder time must be before or equal to due date/time",
        )


def _advance_datetime(dt: datetime | None, repeat_rule: str) -> datetime | None:
    if dt is None:
        return None

    if repeat_rule == "daily":
        return dt + timedelta(days=1)
    if repeat_rule == "weekly":
        return dt + timedelta(weeks=1)
    if repeat_rule == "monthly":
        return dt + timedelta(days=30)
    return dt


def _sort_docs(docs: list[dict], sort_by: str, sort_order: str) -> list[dict]:
    reverse = sort_order == "desc"

    if sort_by == "priority":
        priority_reverse = sort_order == "asc"
        return sorted(
            docs,
            key=lambda doc: (
                PRIORITY_RANK.get(doc.get("priority", "medium"), 1),
                doc.get("due_at") or datetime.max.replace(tzinfo=UTC),
            ),
            reverse=priority_reverse,
        )

    if sort_by == "due_at":
        if reverse:
            return sorted(
                docs,
                key=lambda doc: doc.get("due_at") or datetime.min.replace(tzinfo=UTC),
                reverse=True,
            )
        return sorted(
            docs,
            key=lambda doc: doc.get("due_at") or datetime.max.replace(tzinfo=UTC),
        )

    return sorted(docs, key=lambda doc: doc.get("created_at"), reverse=reverse)


@router.get("", response_model=list[TodoResponse])
async def list_todos(
    q: str | None = Query(default=None, max_length=140),
    filter_by: str = Query(default="all", pattern="^(all|active|completed)$"),
    sort_by: SortBy = Query(default="created_at"),
    sort_order: SortOrder = Query(default="desc"),
):
    query: dict = {}

    if q:
        query["$or"] = [
            {"title": {"$regex": q, "$options": "i"}},
            {"description": {"$regex": q, "$options": "i"}},
        ]

    if filter_by == "active":
        query["completed"] = False
    elif filter_by == "completed":
        query["completed"] = True

    docs = await _collection().find(query).to_list(length=1000)
    sorted_docs = _sort_docs(docs, sort_by, sort_order)
    return [_serialize(doc) for doc in sorted_docs]


@router.post("", response_model=TodoResponse, status_code=status.HTTP_201_CREATED)
async def create_todo(payload: TodoCreate):
    now = datetime.now(UTC)
    todo = {
        "title": payload.title.strip(),
        "description": payload.description.strip(),
        "completed": False,
        "priority": payload.priority,
        "due_at": payload.due_at,
        "reminder_at": payload.reminder_at,
        "repeat_rule": payload.repeat_rule,
        "created_at": now,
        "updated_at": now,
        "last_completed_at": None,
    }

    _normalize_and_validate(todo)

    result = await _collection().insert_one(todo)
    created = await _collection().find_one({"_id": result.inserted_id})
    if created is None:
        raise HTTPException(status_code=500, detail="Failed to create todo")

    return _serialize(created)


@router.get("/reminders/upcoming", response_model=list[TodoResponse])
async def upcoming_reminders(hours: int = Query(default=24, ge=1, le=168)):
    now = datetime.now(UTC)
    until = now + timedelta(hours=hours)

    docs = await _collection().find(
        {
            "completed": False,
            "reminder_at": {"$ne": None, "$gte": now, "$lte": until},
        }
    ).to_list(length=500)

    sorted_docs = sorted(docs, key=lambda doc: doc.get("reminder_at") or until)
    return [_serialize(doc) for doc in sorted_docs]


@router.delete("/completed", status_code=status.HTTP_204_NO_CONTENT)
async def clear_completed():
    await _collection().delete_many({"completed": True, "repeat_rule": "none"})


@router.put("/{todo_id}", response_model=TodoResponse)
async def update_todo(todo_id: str, payload: TodoUpdate):
    update_data = payload.model_dump(exclude_unset=True)
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")

    _normalize_and_validate(update_data)
    update_data["updated_at"] = datetime.now(UTC)

    oid = _object_id(todo_id)
    result = await _collection().find_one_and_update(
        {"_id": oid},
        {"$set": update_data},
        return_document=ReturnDocument.AFTER,
    )

    if result is None:
        raise HTTPException(status_code=404, detail="Todo not found")

    return _serialize(result)


@router.patch("/{todo_id}/toggle", response_model=TodoResponse)
async def toggle_todo(todo_id: str):
    oid = _object_id(todo_id)
    existing = await _collection().find_one({"_id": oid})
    if existing is None:
        raise HTTPException(status_code=404, detail="Todo not found")

    next_completed = not existing.get("completed", False)
    repeat_rule = existing.get("repeat_rule", "none")
    updates: dict = {"updated_at": datetime.now(UTC)}

    if next_completed and repeat_rule != "none":
        updates["completed"] = False
        updates["last_completed_at"] = datetime.now(UTC)
        updates["due_at"] = _advance_datetime(existing.get("due_at"), repeat_rule)
        updates["reminder_at"] = _advance_datetime(existing.get("reminder_at"), repeat_rule)
    else:
        updates["completed"] = next_completed
        if next_completed:
            updates["last_completed_at"] = datetime.now(UTC)

    result = await _collection().find_one_and_update(
        {"_id": oid},
        {"$set": updates},
        return_document=ReturnDocument.AFTER,
    )

    if result is None:
        raise HTTPException(status_code=404, detail="Todo not found")

    return _serialize(result)


@router.delete("/{todo_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_todo(todo_id: str):
    oid = _object_id(todo_id)
    result = await _collection().delete_one({"_id": oid})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Todo not found")
