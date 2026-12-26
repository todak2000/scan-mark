from datetime import datetime
from typing import Literal

from app.schemas.common import StrictBaseModel

RoleLiteral = Literal["admin", "lecturer", "student"]


class UserCreate(StrictBaseModel):
    full_name: str
    email: str
    role: RoleLiteral


class UserProfile(StrictBaseModel):
    uid: str
    email: str
    full_name: str
    role: RoleLiteral
    is_active: bool
    created_at: datetime | None = None
