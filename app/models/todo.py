from datetime import datetime

from pydantic import BaseModel, Field


class TodoBase(BaseModel):
    title: str = Field(min_length=1, max_length=140)
    description: str = Field(default="", max_length=500)


class TodoCreate(TodoBase):
    pass


class TodoUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=140)
    description: str | None = Field(default=None, max_length=500)
    completed: bool | None = None


class TodoResponse(TodoBase):
    id: str
    completed: bool
    created_at: datetime
    updated_at: datetime
