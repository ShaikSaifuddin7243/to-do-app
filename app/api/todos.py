from datetime import UTC, datetime

from bson import ObjectId
from fastapi import APIRouter, HTTPException, Query, status
from pymongo import ReturnDocument

from app.db.mongo import mongo
from app.models.todo import TodoCreate, TodoResponse, TodoUpdate

router = APIRouter(prefix="/api/todos", tags=["todos"])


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
        created_at=doc["created_at"],
        updated_at=doc["updated_at"],
    )


def _object_id(todo_id: str) -> ObjectId:
    if not ObjectId.is_valid(todo_id):
        raise HTTPException(status_code=400, detail="Invalid todo id")
    return ObjectId(todo_id)


@router.get("", response_model=list[TodoResponse])
async def list_todos(
    q: str | None = Query(default=None, max_length=140),
    filter_by: str = Query(default="all", pattern="^(all|active|completed)$"),
):
    query: dict = {}

    if q:
        query["title"] = {"$regex": q, "$options": "i"}

    if filter_by == "active":
        query["completed"] = False
    elif filter_by == "completed":
        query["completed"] = True

    docs = (
        await _collection()
        .find(query)
        .sort("created_at", -1)
        .to_list(length=500)
    )
    return [_serialize(doc) for doc in docs]


@router.post("", response_model=TodoResponse, status_code=status.HTTP_201_CREATED)
async def create_todo(payload: TodoCreate):
    now = datetime.now(UTC)
    todo = {
        "title": payload.title.strip(),
        "description": payload.description.strip(),
        "completed": False,
        "created_at": now,
        "updated_at": now,
    }

    result = await _collection().insert_one(todo)
    created = await _collection().find_one({"_id": result.inserted_id})
    if created is None:
        raise HTTPException(status_code=500, detail="Failed to create todo")

    return _serialize(created)


@router.delete("/completed", status_code=status.HTTP_204_NO_CONTENT)
async def clear_completed():
    await _collection().delete_many({"completed": True})


@router.put("/{todo_id}", response_model=TodoResponse)
async def update_todo(todo_id: str, payload: TodoUpdate):
    update_data = payload.model_dump(exclude_none=True)
    if not update_data:
        raise HTTPException(status_code=400, detail="No fields to update")

    if "title" in update_data:
        update_data["title"] = update_data["title"].strip()
        if not update_data["title"]:
            raise HTTPException(status_code=422, detail="Title cannot be empty")
    if "description" in update_data:
        update_data["description"] = update_data["description"].strip()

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

    result = await _collection().find_one_and_update(
        {"_id": oid},
        {
            "$set": {
                "completed": not existing.get("completed", False),
                "updated_at": datetime.now(UTC),
            }
        },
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
