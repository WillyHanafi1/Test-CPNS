from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel


class ReferralFriend(BaseModel):
    name: str
    status: Literal["pending", "qualified", "rejected"]
    created_at: datetime


class ReferralSummary(BaseModel):
    code: str
    share_url: str
    qualified_count: int
    pending_count: int
    friends: list[ReferralFriend]
    unlocked_package_ids: list[UUID]
    base_package_id: UUID | None
    bonus_package_id: UUID | None
    third_package_id: UUID | None = None
    pro_bonus_days_this_year: int
    qualified_pro_count_this_year: int
    qualified_pro_count_total: int
    qualification_session_id: UUID | None = None
    incoming_status: str | None = None
    is_pro: bool
    thresholds: list[int]
    enabled: bool = True


class ReferralValidation(BaseModel):
    valid: bool
    first_name: str | None = None


class ReferralShare(BaseModel):
    channel: Literal["copy", "whatsapp", "telegram"]
