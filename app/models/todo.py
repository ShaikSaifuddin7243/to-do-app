from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

PriorityLevel = Literal["low", "medium", "high"]
RepeatRule = Literal["none", "daily", "weekly", "monthly"]
SortBy = Literal["created_at", "due_at", "priority"]
SortOrder = Literal["asc", "desc"]


class TodoBase(BaseModel):
    title: str = Field(min_length=1, max_length=140)
    description: str = Field(default="", max_length=500)
    priority: PriorityLevel = "medium"
    due_at: datetime | None = None
    reminder_at: datetime | None = None
    repeat_rule: RepeatRule = "none"


class TodoCreate(TodoBase):
    pass


class TodoUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=140)
    description: str | None = Field(default=None, max_length=500)
    completed: bool | None = None
    priority: PriorityLevel | None = None
    due_at: datetime | None = None
    reminder_at: datetime | None = None
    repeat_rule: RepeatRule | None = None


class TodoResponse(TodoBase):
    id: str
    completed: bool
    created_at: datetime
    updated_at: datetime
    last_completed_at: datetime | None = None
