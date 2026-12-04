from pydantic import BaseModel, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime
from typing import Literal

# =====================================================================
# INTERNAL schemas (admin only — contain score/discussion)
# =====================================================================

class OptionBase(BaseModel):
    label: str  # A, B, C, D, E
    content: str
    score: int = 0
    image_url: Optional[str] = None

class OptionCreate(OptionBase):
    pass

class Option(OptionBase):
    id: uuid.UUID
    question_id: uuid.UUID

    model_config = ConfigDict(from_attributes=True)

class QuestionBase(BaseModel):
    content: str
    image_url: Optional[str] = None
    discussion: Optional[str] = None
    segment: str  # TWK, TIU, TKP
    sub_category: Optional[str] = None # Analogi, Silogisme, dll
    number: int

class QuestionCreate(QuestionBase):
    options: List[OptionCreate]

class Question(QuestionBase):
    id: uuid.UUID
    package_id: uuid.UUID
    options: List[Option]

    model_config = ConfigDict(from_attributes=True)

class PackageBase(BaseModel):
    title: str
    description: str
    price: int = 0
    is_premium: bool = False
    category: str
    is_published: bool = False
    is_weekly: bool = False
    start_at: Optional[datetime] = None
    end_at: Optional[datetime] = None

class PackageCreate(PackageBase):
    pass

class PackageAccess(BaseModel):
    access_source: Literal["free", "pro", "referral_unlock", "locked"] = "locked"
    referral_tier: Optional[int] = None
    referral_unlockable: bool = False


class Package(PackageBase, PackageAccess):
    id: uuid.UUID
    user_status: Optional[str] = None  # ongoing, finished, or None
    session_id: Optional[uuid.UUID] = None
    question_count: int = 0
    duration_minutes: int = 100
    is_ready: bool = False
    access_reason: str = "included"

    model_config = ConfigDict(from_attributes=True)

class PackageWithQuestions(Package):
    questions: List[Question] = []


# =====================================================================
# PUBLIC schemas (safe for end users — NO score, NO discussion)
# =====================================================================

class OptionPublic(BaseModel):
    id: uuid.UUID
    label: str
    content: str
    image_url: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

class QuestionPublic(BaseModel):
    id: uuid.UUID
    content: str
    image_url: Optional[str] = None
    segment: str
    number: int
    options: List[OptionPublic]

    model_config = ConfigDict(from_attributes=True)

class PackagePublic(PackageAccess):
    id: uuid.UUID
    title: str
    description: str
    price: int
    is_premium: bool
    category: str
    is_published: bool = False
    is_weekly: bool = False
    start_at: Optional[datetime] = None
    end_at: Optional[datetime] = None

    user_status: Optional[str] = None  # ongoing, finished, or None
    session_id: Optional[uuid.UUID] = None
    question_count: int = 0
    duration_minutes: int = 100
    is_ready: bool = False
    access_reason: str = "included"
 
    model_config = ConfigDict(from_attributes=True)
