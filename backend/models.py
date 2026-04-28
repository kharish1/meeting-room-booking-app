from pydantic import BaseModel, field_validator
from typing import Optional
import re


class LoginRequest(BaseModel):
    username: str
    password: str


class BookingCreate(BaseModel):
    room_id: int
    title: str
    start_dt: str   # "YYYY-MM-DDTHH:MM"
    end_dt: str
    recurrence_type: Optional[str] = None       # "daily" | "weekly" | None
    recurrence_end_date: Optional[str] = None   # "YYYY-MM-DD"
    recurrence_count: Optional[int] = None

    @field_validator("start_dt", "end_dt")
    @classmethod
    def validate_dt(cls, v):
        if not re.match(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$", v):
            raise ValueError("Datetime must be YYYY-MM-DDTHH:MM")
        return v

    @field_validator("recurrence_type")
    @classmethod
    def validate_recurrence(cls, v):
        if v is not None and v not in ("daily", "weekly"):
            raise ValueError("recurrence_type must be 'daily', 'weekly', or null")
        return v


class BookingMove(BaseModel):
    room_id: int
    start_dt: str
    end_dt: str

    @field_validator("start_dt", "end_dt")
    @classmethod
    def validate_dt(cls, v):
        if not re.match(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$", v):
            raise ValueError("Datetime must be YYYY-MM-DDTHH:MM")
        return v
