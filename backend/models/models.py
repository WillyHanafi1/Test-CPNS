import secrets
import uuid
from datetime import date, datetime, timezone
from typing import Optional
from sqlalchemy import String, Boolean, Date, DateTime, ForeignKey, Integer, Text, JSON, Index, UniqueConstraint, CheckConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship
from backend.db.session import Base


def new_referral_code() -> str:
    return "".join(secrets.choice("23456789ABCDEFGHJKMNPQRSTVWXYZ") for _ in range(8))


class User(Base):
    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    hashed_password: Mapped[str] = mapped_column(String(255))
    auth_version: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    referral_code: Mapped[str] = mapped_column(String(16), unique=True, index=True, default=new_referral_code)
    referred_by_id: Mapped[Optional[uuid.UUID]] = mapped_column(ForeignKey("users.id"), index=True)
    canonical_email_hash: Mapped[Optional[str]] = mapped_column(String(64), index=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    role: Mapped[str] = mapped_column(String(20), default="participant")  # admin, participant
    auth_provider: Mapped[str] = mapped_column(String(20), default="local")  # local, google
    is_pro: Mapped[bool] = mapped_column(Boolean, default=False)
    pro_expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        CheckConstraint("role IN ('admin', 'participant')", name="check_user_role"),
        CheckConstraint("auth_provider IN ('local', 'google')", name="check_auth_provider"),
    )

    @property
    def is_pro_active(self) -> bool:
        now = datetime.now(timezone.utc)
        expiry = self.pro_expires_at
        if expiry and expiry.tzinfo is None:
            expiry = expiry.replace(tzinfo=timezone.utc)
        return self.is_pro and (not expiry or expiry > now)

    profile: Mapped["UserProfile"] = relationship(back_populates="user", uselist=False, cascade="all, delete-orphan")
    sessions: Mapped[list["ExamSession"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    transactions: Mapped[list["UserTransaction"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    chat_sessions: Mapped[list["ChatSession"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    feedbacks: Mapped[list["Feedback"]] = relationship(back_populates="user", cascade="all, delete-orphan")

    def __repr__(self) -> str:
        return f"<User id={self.id} email={self.email!r} role={self.role}>"


class UserProfile(Base):
    __tablename__ = "user_profiles"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), unique=True, index=True)
    full_name: Mapped[str] = mapped_column(String(255))
    phone_number: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    target_instansi: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)

    user: Mapped["User"] = relationship(back_populates="profile")


class Package(Base):
    __tablename__ = "packages"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    title: Mapped[str] = mapped_column(String(255))
    description: Mapped[str] = mapped_column(Text)
    price: Mapped[int] = mapped_column(Integer, default=0)
    is_premium: Mapped[bool] = mapped_column(Boolean, default=False)
    referral_tier: Mapped[Optional[int]] = mapped_column(Integer, unique=True)
    # Exact pre-migration flag for restoring the catalog on a schema downgrade.
    pre_referral_premium: Mapped[Optional[bool]] = mapped_column(Boolean)
    category: Mapped[str] = mapped_column(String(50))  # TWK, TIU, TKP, Mix
    is_published: Mapped[bool] = mapped_column(Boolean, default=False)
    is_weekly: Mapped[bool] = mapped_column(Boolean, default=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    published_revision_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        ForeignKey("package_revisions.id", use_alter=True, name="fk_package_published_revision"), nullable=True)
    start_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    end_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    __table_args__ = (
        Index("ix_package_published_active", "is_published", "is_active"),
        Index("ix_package_category", "category"),
    )

    questions: Mapped[list["Question"]] = relationship(back_populates="package", cascade="all, delete-orphan")
    transactions: Mapped[list["UserTransaction"]] = relationship(back_populates="package")
    sessions: Mapped[list["ExamSession"]] = relationship(back_populates="package", cascade="all, delete-orphan")

    def __repr__(self) -> str:
        return f"<Package id={self.id} title={self.title!r} category={self.category}>"


class Question(Base):
    __tablename__ = "questions"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    package_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("packages.id"))
    content: Mapped[str] = mapped_column(Text)
    image_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    discussion: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    segment: Mapped[str] = mapped_column(String(50))  # TWK, TIU, TKP
    sub_category: Mapped[Optional[str]] = mapped_column(String(100))  # Analogi, Pelayanan Publik, dll
    number: Mapped[int] = mapped_column(Integer)  # Question number in package (1-110)

    __table_args__ = (
        UniqueConstraint("package_id", "number", name="uq_package_question_number"),
        CheckConstraint("segment IN ('TWK', 'TIU', 'TKP')", name="check_question_segment"),
    )

    package: Mapped["Package"] = relationship(back_populates="questions")
    options: Mapped[list["QuestionOption"]] = relationship(back_populates="question", cascade="all, delete-orphan")
    answers: Mapped[list["Answer"]] = relationship(back_populates="question")


class QuestionOption(Base):
    __tablename__ = "question_options"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    question_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("questions.id"))
    label: Mapped[str] = mapped_column(String(10))  # A, B, C, D, E
    content: Mapped[str] = mapped_column(Text)
    image_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    score: Mapped[int] = mapped_column(Integer, default=0)

    question: Mapped["Question"] = relationship(back_populates="options")


class ExamSession(Base):
    __tablename__ = "exam_sessions"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    package_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("packages.id"), index=True)
    start_time: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    end_time: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    total_score: Mapped[int] = mapped_column(Integer, default=0)
    score_twk: Mapped[int] = mapped_column(Integer, default=0)
    score_tiu: Mapped[int] = mapped_column(Integer, default=0)
    score_tkp: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(String(20), default="ongoing", index=True)
    is_preview: Mapped[bool] = mapped_column(Boolean, default=False)
    is_passed: Mapped[bool] = mapped_column(Boolean, default=False)
    revision_id: Mapped[Optional[uuid.UUID]] = mapped_column(ForeignKey("package_revisions.id"), nullable=True)
    writer_epoch: Mapped[int] = mapped_column(Integer, default=1, server_default="1")
    writer_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    submitted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)

    # Legacy AI columns: no longer read or written. Kept until a separate
    # contraction migration drops them after a backup.
    ai_analysis: Mapped[Optional[dict]] = mapped_column(JSON, nullable=True)
    ai_status: Mapped[str] = mapped_column(String(20), default="none")

    updated_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=True
    )

    __table_args__ = (
        Index("ix_exam_session_user_status", "user_id", "status"),
        Index("ix_exam_session_user_package", "user_id", "package_id"),
        Index("uq_modern_active_session", "user_id", unique=True,
              postgresql_where=(revision_id.is_not(None) & (status == "ongoing")),
              sqlite_where=(revision_id.is_not(None) & (status == "ongoing"))),
    )

    user: Mapped["User"] = relationship(back_populates="sessions")
    package: Mapped["Package"] = relationship(back_populates="sessions")
    answers: Mapped[list["Answer"]] = relationship(back_populates="session", cascade="all, delete-orphan")

    def __repr__(self) -> str:
        return f"<ExamSession id={self.id} status={self.status} score={self.total_score}>"


class PackageRevision(Base):
    """Immutable, server-private snapshot shared by attempts on the same content."""
    __tablename__ = "package_revisions"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    package_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("packages.id"), index=True)
    digest: Mapped[str] = mapped_column(String(64))
    payload: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    __table_args__ = (UniqueConstraint("package_id", "digest", name="uq_package_revision_digest"),)


class ExamResponse(Base):
    __tablename__ = "exam_responses"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    session_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("exam_sessions.id"), index=True)
    # IDs refer to the immutable revision payload, never mutable draft rows.
    question_id: Mapped[uuid.UUID] = mapped_column()
    option_id: Mapped[uuid.UUID] = mapped_column()
    revision: Mapped[int] = mapped_column(Integer, default=1)
    mutation_id: Mapped[str] = mapped_column(String(100))
    saved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    __table_args__ = (UniqueConstraint("session_id", "question_id", name="uq_response_session_question"),)


class LearningPlan(Base):
    """Separate practice state, never used to grade or rank a tryout."""
    __tablename__ = "learning_plans"
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    profile: Mapped[str] = mapped_column(String(24), default="package")
    progress: Mapped[dict] = mapped_column(JSON, default=dict)
    version: Mapped[int] = mapped_column(Integer, default=0)


class ExamStudy(Base):
    """Personal study state belongs only to the owner of the finished attempt."""
    __tablename__ = "exam_study"
    session_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("exam_sessions.id", ondelete="CASCADE"), primary_key=True)
    entries: Mapped[dict] = mapped_column(JSON, default=dict)
    goal: Mapped[Optional[dict]] = mapped_column(JSON(none_as_null=True), nullable=True)
    version: Mapped[int] = mapped_column(Integer, default=0)


class ExamSessionAnalytics(Base):
    """Best-effort activity, isolated from the authoritative answer rows."""
    __tablename__ = "exam_session_analytics"
    session_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("exam_sessions.id", ondelete="CASCADE"), primary_key=True)
    version: Mapped[int] = mapped_column(Integer, default=1)
    # v1 intervals or a sealed v2 envelope with visible menu totals.
    events: Mapped[list | dict] = mapped_column(JSON, default=list)
    cursors: Mapped[dict] = mapped_column(JSON, default=dict)
    complete: Mapped[bool] = mapped_column(Boolean, default=False)
    summary: Mapped[Optional[dict]] = mapped_column(JSON(none_as_null=True), nullable=True)
    materialized_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    __table_args__ = (
        Index(
            "ix_exam_session_analytics_pending",
            "session_id",
            postgresql_where=(materialized_at.is_(None)),
            sqlite_where=(materialized_at.is_(None)),
        ),
    )


class ExamQuestionAnalytics(Base):
    __tablename__ = "exam_question_analytics"
    session_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("exam_session_analytics.session_id", ondelete="CASCADE"), primary_key=True)
    # Both IDs refer to the immutable revision, never to editable draft questions.
    question_id: Mapped[uuid.UUID] = mapped_column(primary_key=True)
    revision_id: Mapped[uuid.UUID] = mapped_column()
    segment: Mapped[str] = mapped_column(String(16), default="", server_default="")
    topic: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    active_ms: Mapped[int] = mapped_column(Integer)
    visits: Mapped[int] = mapped_column(Integer)
    changes: Mapped[int] = mapped_column(Integer)
    points: Mapped[int] = mapped_column(Integer)
    max_points: Mapped[int] = mapped_column(Integer, default=5, server_default="5")
    delta: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    skipped: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    doubted: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    first_answer_ms: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    review_ms: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    is_complete: Mapped[bool] = mapped_column(Boolean, default=False, server_default="false")
    metrics: Mapped[dict] = mapped_column(JSON)
    __table_args__ = (
        Index("ix_exam_activity_revision_question", "revision_id", "question_id"),
        Index("ix_exam_q_analytics_rev_complete", "revision_id", "is_complete", "question_id"),
    )


class ReferralIdentity(Base):
    """Recent server-observed login/signup fingerprints, distinct per browser and network."""
    __tablename__ = "referral_identities"
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), primary_key=True)
    fingerprint: Mapped[str] = mapped_column(String(64), primary_key=True)
    device_hash: Mapped[Optional[str]] = mapped_column(String(64))
    ip_agent_hash: Mapped[Optional[str]] = mapped_column(String(64))
    last_seen_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))


class Referral(Base):
    __tablename__ = "referrals"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    referrer_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    referee_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), unique=True)
    referral_code_used: Mapped[str] = mapped_column(String(16))
    status: Mapped[str] = mapped_column(String(20), index=True, default="pending")
    reject_reason: Mapped[Optional[str]] = mapped_column(String(60))
    signup_ip_hash: Mapped[Optional[str]] = mapped_column(String(64))
    ip_agent_hash: Mapped[Optional[str]] = mapped_column(String(64))
    device_hash: Mapped[Optional[str]] = mapped_column(String(64))
    referrer_was_pro: Mapped[bool] = mapped_column(Boolean)
    qualified_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    qualification_session_id: Mapped[Optional[uuid.UUID]] = mapped_column(ForeignKey("exam_sessions.id"), unique=True)
    pro_reward_days: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    __table_args__ = (
        CheckConstraint("status IN ('pending','qualified','rejected')", name="check_referral_status"),
        CheckConstraint("pro_reward_days IN (0,30)", name="check_referral_pro_days"),
        Index("ix_referrals_ip_created", "signup_ip_hash", "created_at"),
        Index("ix_referrals_inviter_qualified", "referrer_id", "qualified_at"),
    )


class UserPackageUnlock(Base):
    __tablename__ = "user_package_unlocks"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    package_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("packages.id"), index=True)
    source: Mapped[str] = mapped_column(String(24))
    referral_id: Mapped[Optional[uuid.UUID]] = mapped_column(ForeignKey("referrals.id"))
    granted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    __table_args__ = (
        UniqueConstraint("user_id", "package_id", name="uq_user_package_unlock"),
        CheckConstraint("source IN ('referral_referrer','referral_referee','admin_grant')", name="check_unlock_source"),
    )


class ExamJob(Base):
    """Durable scoring intent; replay is safe under the session row lock."""
    __tablename__ = "exam_jobs"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    session_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("exam_sessions.id"), unique=True)
    status: Mapped[str] = mapped_column(String(20), default="pending", index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    attempts: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    next_attempt_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    last_error: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)


class Answer(Base):
    __tablename__ = "answers"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    session_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("exam_sessions.id"), index=True)
    question_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("questions.id"))
    option_id: Mapped[Optional[uuid.UUID]] = mapped_column(ForeignKey("question_options.id"), nullable=True)
    # Snapshot of option label at time of answer, kept for historical accuracy
    selected_option: Mapped[str] = mapped_column(String(10))
    points_earned: Mapped[int] = mapped_column(Integer, default=0)

    __table_args__ = (
        Index("ix_answer_session_question", "session_id", "question_id"),
    )

    session: Mapped["ExamSession"] = relationship(back_populates="answers")
    question: Mapped["Question"] = relationship(back_populates="answers")


class UserTransaction(Base):
    __tablename__ = "user_transactions"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    # package_id is nullable — null for pro_upgrade and donation transactions
    package_id: Mapped[Optional[uuid.UUID]] = mapped_column(ForeignKey("packages.id"), nullable=True, index=True)
    transaction_type: Mapped[str] = mapped_column(String(50), default="pro_upgrade")  # pro_upgrade, donation
    order_id: Mapped[Optional[str]] = mapped_column(String(100), unique=True, index=True, nullable=True)
    payment_status: Mapped[str] = mapped_column(String(20), default="pending", index=True)  # pending, success, failed
    amount: Mapped[int] = mapped_column(Integer)
    duration_days: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    granted_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    payment_url: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)  # For DOKU Checkout Link
    payment_environment: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    payment_client_id: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    payment_request_body: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    payment_expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    payment_checked_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    paid_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True, index=True)
    message: Mapped[Optional[str]] = mapped_column(Text, nullable=True)  # For donation message
    is_anonymous: Mapped[bool] = mapped_column(Boolean, default=False)
    access_expires_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
        nullable=True
    )

    __table_args__ = (
        CheckConstraint("payment_status IN ('pending', 'success', 'failed')", name="check_payment_status"),
        CheckConstraint("transaction_type IN ('pro_upgrade', 'donation')", name="check_transaction_type"),
    )

    user: Mapped["User"] = relationship(back_populates="transactions")
    package: Mapped["Package"] = relationship(back_populates="transactions")


class PaymentEvent(Base):
    """Small provider receipt ledger. No raw body, bank details, or provider secrets."""
    __tablename__ = "payment_events"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    environment: Mapped[str] = mapped_column(String(20))
    client_id: Mapped[str] = mapped_column(String(100))
    request_id: Mapped[str] = mapped_column(String(128))
    body_hash: Mapped[str] = mapped_column(String(64))
    order_id: Mapped[str] = mapped_column(String(100), index=True)
    payload: Mapped[dict] = mapped_column(JSON)
    status: Mapped[str] = mapped_column(String(20), default="pending", index=True)
    attempts: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    last_error: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    next_attempt_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    processed_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True), nullable=True)
    __table_args__ = (
        UniqueConstraint("environment", "client_id", "request_id", "body_hash", name="uq_payment_event_receipt"),
        Index("ix_payment_events_retry", "status", "next_attempt_at"),
    )


class AuditEvent(Base):
    __tablename__ = "audit_events"
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    actor_id: Mapped[Optional[uuid.UUID]] = mapped_column(nullable=True)
    action: Mapped[str] = mapped_column(String(80), index=True)
    entity_id: Mapped[str] = mapped_column(String(100), index=True)
    details: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))


class ChatSession(Base):
    """Legacy AI mentor history. Read-only archive; no code path creates rows.

    Kept so existing data and FK cascades stay intact until a separate
    contraction migration drops chat_sessions/chat_messages after a backup.
    """
    __tablename__ = "chat_sessions"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"))
    exam_session_id: Mapped[Optional[uuid.UUID]] = mapped_column(ForeignKey("exam_sessions.id"), nullable=True)
    question_id: Mapped[Optional[uuid.UUID]] = mapped_column(ForeignKey("questions.id"), nullable=True)
    title: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        Index("ix_chat_session_user_question", "user_id", "question_id"),
        Index("ix_chat_session_user_exam", "user_id", "exam_session_id"),
    )

    user: Mapped["User"] = relationship(back_populates="chat_sessions")
    messages: Mapped[list["ChatMessage"]] = relationship(back_populates="session", cascade="all, delete-orphan")


class ChatMessage(Base):
    __tablename__ = "chat_messages"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    session_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("chat_sessions.id"))
    role: Mapped[str] = mapped_column(String(20))  # user, assistant
    content: Mapped[str] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    session: Mapped["ChatSession"] = relationship(back_populates="messages")


class Feedback(Base):
    __tablename__ = "feedbacks"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id"), index=True)
    category: Mapped[str] = mapped_column(String(50), default="suggestion")  # suggestion, bug, correction, other
    content: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(20), default="pending", index=True)  # pending, reviewed, in_progress, resolved
    priority: Mapped[str] = mapped_column(String(10), default="medium")  # low, medium, high, urgent
    admin_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    path_context: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)  # Page URL context
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    __table_args__ = (
        CheckConstraint("status IN ('pending', 'reviewed', 'in_progress', 'resolved')", name="check_feedback_status"),
        CheckConstraint("priority IN ('low', 'medium', 'high', 'urgent')", name="check_feedback_priority"),
        CheckConstraint("category IN ('suggestion', 'bug', 'correction', 'other')", name="check_feedback_category"),
    )

    user: Mapped["User"] = relationship(back_populates="feedbacks")


class SiteDailyStats(Base):
    """Aggregated daily visitor and pageview counts in Asia/Jakarta (WIB) calendar date."""
    __tablename__ = "site_daily_stats"

    stat_date: Mapped[date] = mapped_column(Date, primary_key=True)
    pageviews: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    unique_visitors: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )


class SiteVisitorDaily(Base):
    """Privacy-friendly anonymized visitor deduplication per WIB day (monthly rotating HMAC hash; zero raw IP)."""
    __tablename__ = "site_visitor_daily"

    visit_date: Mapped[date] = mapped_column(Date, primary_key=True)
    visitor_hash: Mapped[str] = mapped_column(String(32), primary_key=True)
    first_path: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    last_seen_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=lambda: datetime.now(timezone.utc),
        index=True,
    )


class SitePageDailyStats(Base):
    """Normalized pageview counters per public route per WIB day."""
    __tablename__ = "site_page_daily_stats"

    stat_date: Mapped[date] = mapped_column(Date, primary_key=True)
    path: Mapped[str] = mapped_column(String(120), primary_key=True)
    pageviews: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
