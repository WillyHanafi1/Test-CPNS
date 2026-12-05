"""Seed or clean up realistic dummy leaderboard participants for published SKD packages.

All dummy accounts use the dedicated ``@dummy.local`` email domain so they can be
audited or removed cleanly at any time without touching real users.

Usage:
    python scripts/seed_leaderboard_dummy.py --status
    python scripts/seed_leaderboard_dummy.py --apply
    python scripts/seed_leaderboard_dummy.py --apply --reset
    python scripts/seed_leaderboard_dummy.py --cleanup
"""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import os
import random
import re
import secrets
import sys
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from statistics import median
from typing import Sequence

from sqlalchemy import delete, func, select

# Add project root to sys.path so `backend.*` imports resolve when run from anywhere.
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from backend.core.constants import PASSING_GRADE
from backend.core.security import get_password_hash
from backend.db.session import async_session_maker, engine
from backend.models.models import (
    Answer,
    ChatMessage,
    ChatSession,
    ExamJob,
    ExamResponse,
    ExamSession,
    Feedback,
    Package,
    Referral,
    ReferralIdentity,
    User,
    UserPackageUnlock,
    UserProfile,
    UserTransaction,
)

DUMMY_EMAIL_DOMAIN = "@dummy.local"
RNG_SEED = 20261205


@dataclass(frozen=True)
class DummyPersona:
    code: str
    full_name: str
    target_instansi: str
    tier: str  # "top" | "strong" | "mid" | "developing" | "beginner"

    @property
    def email(self) -> str:
        return f"sim.peserta.{self.code}{DUMMY_EMAIL_DOMAIN}"


# 26 realistic personas across 5 SKD skill tiers (from beginner to top scorer).
# Leaderboard anonymizes names into "Peserta <sha256[:6]>", while Admin Users
# can immediately recognize these accounts by their @dummy.local email domain.
DUMMY_PERSONAS: tuple[DummyPersona, ...] = (
    # Top tier (3)
    DummyPersona("01", "Raka Pratama", "Kementerian Keuangan", "top"),
    DummyPersona("02", "Nadia Kusuma", "Kementerian Keuangan", "top"),
    DummyPersona("03", "Dimas Mahendra", "Badan Pemeriksa Keuangan", "top"),
    # Strong tier (6)
    DummyPersona("04", "Aulia Rahmawati", "Kementerian Kesehatan", "strong"),
    DummyPersona("05", "Bagus Saputra", "Kejaksaan Agung", "strong"),
    DummyPersona("06", "Citra Wulandari", "Pemprov DKI Jakarta", "strong"),
    DummyPersona("07", "Fajar Nugroho", "Mahkamah Agung", "strong"),
    DummyPersona("08", "Gita Permata", "Badan Pusat Statistik", "strong"),
    DummyPersona("09", "Hendra Wijaya", "Kementerian Hukum dan HAM", "strong"),
    # Mid tier (8) - mix of passing PG and narrowly missing 1 subtest
    DummyPersona("10", "Intan Sari", "Kemdikbudristek", "mid"),
    DummyPersona("11", "Joko Santoso", "Badan Kepegawaian Negara", "mid"),
    DummyPersona("12", "Kartika Dewi", "Pemprov Jawa Barat", "mid"),
    DummyPersona("13", "Lukman Hakim", "Kementerian PUPR", "mid"),
    DummyPersona("14", "Mega Puspita", "Kementerian Sosial", "mid"),
    DummyPersona("15", "Nanda Kurniawan", "Pemkot Surabaya", "mid"),
    DummyPersona("16", "Putri Handayani", "Kementerian Perhubungan", "mid"),
    DummyPersona("17", "Rizky Ramadhan", "Pemprov Jawa Tengah", "mid"),
    # Developing tier (5)
    DummyPersona("18", "Siti Nurhaliza", "Pemkot Bandung", "developing"),
    DummyPersona("19", "Taufik Hidayat", "Kementerian Pertanian", "developing"),
    DummyPersona("20", "Umi Kulsum", "Pemprov Jawa Timur", "developing"),
    DummyPersona("21", "Vina Melati", "Kementerian Agama", "developing"),
    DummyPersona("22", "Wahyu Setiawan", "Pemkab Sleman", "developing"),
    # Beginner tier (4) - low scores to show full realistic range
    DummyPersona("23", "Yuni Astuti", "Pemkot Makassar", "beginner"),
    DummyPersona("24", "Ilham Firmansyah", "Pemprov Sumatera Utara", "beginner"),
    DummyPersona("25", "Arif Budiman", "Pemkab Bogor", "beginner"),
    DummyPersona("26", "Bella Oktaviani", "Pemkot Semarang", "beginner"),
)

# Varied, realistic participant counts per package number (5 to 20).
# Package #1 (free) attracts the largest cohort; paid packages taper organically
# while keeping natural package-to-package variance and testing both <=10 and >10 UI states.
PACKAGE_TARGET_COUNTS: dict[int, int] = {
    1: 20,
    2: 17,
    3: 15,
    4: 18,
    5: 13,
    6: 14,
    7: 11,
    8: 16,
    9: 9,
    10: 12,
    11: 8,
    12: 13,
    13: 10,
    14: 7,
    15: 11,
    16: 6,
    17: 9,
    18: 7,
    19: 5,
    20: 8,
    21: 6,
}


def extract_package_number(title: str) -> int | None:
    match = re.search(r"#(\d+)", title)
    return int(match.group(1)) if match else None


def target_count_for_package(pkg: Package) -> int:
    num = extract_package_number(pkg.title)
    if num is not None and num in PACKAGE_TARGET_COUNTS:
        return PACKAGE_TARGET_COUNTS[num]
    digest = int(hashlib.sha256(str(pkg.id).encode()).hexdigest()[:8], 16)
    return 6 + (digest % 9)  # 6..14


def round_to_5(value: float, low: int, high: int) -> int:
    rounded = int(round(value / 5.0)) * 5
    return max(low, min(high, rounded))


def clamp_int(value: float, low: int, high: int) -> int:
    return max(low, min(high, int(round(value))))


def generate_skd_scores(
    tier: str, rng: random.Random, pkg_difficulty_shift: float
) -> tuple[int, int, int]:
    """Generate mathematically valid SKD BKN scores (TWK/TIU multiples of 5, TKP integer)."""
    if tier == "top":
        twk = round_to_5(rng.gauss(120 + pkg_difficulty_shift, 8), 100, 140)
        tiu = round_to_5(rng.gauss(145 + pkg_difficulty_shift, 10), 120, 165)
        tkp = clamp_int(rng.gauss(198 + pkg_difficulty_shift * 0.4, 6), 186, 213)
    elif tier == "strong":
        twk = round_to_5(rng.gauss(98 + pkg_difficulty_shift, 11), 75, 125)
        tiu = round_to_5(rng.gauss(122 + pkg_difficulty_shift, 14), 95, 150)
        tkp = clamp_int(rng.gauss(187 + pkg_difficulty_shift * 0.4, 7), 172, 204)
    elif tier == "mid":
        # Realistic CPNS pattern: some pass all 3 PGs, others miss 1 subtest narrowly
        twk = round_to_5(rng.gauss(76 + pkg_difficulty_shift, 13), 50, 105)
        tiu = round_to_5(rng.gauss(95 + pkg_difficulty_shift, 16), 60, 125)
        tkp = clamp_int(rng.gauss(175 + pkg_difficulty_shift * 0.4, 10), 156, 195)
    elif tier == "developing":
        twk = round_to_5(rng.gauss(60 + pkg_difficulty_shift, 11), 40, 85)
        tiu = round_to_5(rng.gauss(72 + pkg_difficulty_shift, 14), 45, 105)
        tkp = clamp_int(rng.gauss(163 + pkg_difficulty_shift * 0.4, 11), 142, 182)
    else:  # beginner
        twk = round_to_5(rng.gauss(45 + pkg_difficulty_shift, 10), 25, 65)
        tiu = round_to_5(rng.gauss(48 + pkg_difficulty_shift, 12), 25, 75)
        tkp = clamp_int(rng.gauss(145 + pkg_difficulty_shift * 0.4, 12), 120, 165)

    return twk, tiu, tkp


def select_personas_for_package(
    personas: Sequence[DummyPersona], count: int, rng: random.Random
) -> list[DummyPersona]:
    """Select `count` distinct personas ensuring every package spans low-to-high tiers."""
    by_tier: dict[str, list[DummyPersona]] = {
        "top": [],
        "strong": [],
        "mid": [],
        "developing": [],
        "beginner": [],
    }
    for p in personas:
        by_tier[p.tier].append(p)
    for group in by_tier.values():
        rng.shuffle(group)

    # Guarantee broad spread from low to high even for small cohorts (5-8)
    selected: list[DummyPersona] = []
    guaranteed_order = ["top", "strong", "mid", "developing", "beginner"]
    for tier in guaranteed_order:
        if len(selected) < count and by_tier[tier]:
            selected.append(by_tier[tier].pop())

    # Fill remaining slots from weighted pool
    remaining_pool: list[DummyPersona] = []
    for tier in ("strong", "mid", "mid", "developing", "top", "beginner"):
        for p in by_tier[tier]:
            if p not in remaining_pool:
                remaining_pool.append(p)
    rng.shuffle(remaining_pool)

    for p in remaining_pool:
        if len(selected) >= count:
            break
        selected.append(p)

    return selected


async def cleanup_dummy_data(db) -> tuple[int, int]:
    """Delete all @dummy.local users and their related rows in strict FK order."""
    dummy_user_ids = list(
        (
            await db.scalars(
                select(User.id).where(User.email.like(f"%{DUMMY_EMAIL_DOMAIN}"))
            )
        ).all()
    )
    if not dummy_user_ids:
        return 0, 0

    session_ids = list(
        (
            await db.scalars(
                select(ExamSession.id).where(ExamSession.user_id.in_(dummy_user_ids))
            )
        ).all()
    )
    chat_ids = list(
        (
            await db.scalars(
                select(ChatSession.id).where(ChatSession.user_id.in_(dummy_user_ids))
            )
        ).all()
    )

    if chat_ids:
        await db.execute(delete(ChatMessage).where(ChatMessage.session_id.in_(chat_ids)))
        await db.execute(delete(ChatSession).where(ChatSession.id.in_(chat_ids)))

    if session_ids:
        await db.execute(delete(Answer).where(Answer.session_id.in_(session_ids)))
        await db.execute(delete(ExamResponse).where(ExamResponse.session_id.in_(session_ids)))
        await db.execute(delete(ExamJob).where(ExamJob.session_id.in_(session_ids)))
        await db.execute(
            delete(Referral).where(Referral.qualification_session_id.in_(session_ids))
        )
        await db.execute(delete(ExamSession).where(ExamSession.id.in_(session_ids)))

    await db.execute(
        delete(UserPackageUnlock).where(UserPackageUnlock.user_id.in_(dummy_user_ids))
    )
    await db.execute(
        delete(Referral).where(
            (Referral.referrer_id.in_(dummy_user_ids))
            | (Referral.referee_id.in_(dummy_user_ids))
        )
    )
    await db.execute(
        delete(ReferralIdentity).where(ReferralIdentity.user_id.in_(dummy_user_ids))
    )
    await db.execute(delete(Feedback).where(Feedback.user_id.in_(dummy_user_ids)))
    await db.execute(
        delete(UserTransaction).where(UserTransaction.user_id.in_(dummy_user_ids))
    )
    await db.execute(delete(UserProfile).where(UserProfile.user_id.in_(dummy_user_ids)))
    await db.execute(delete(User).where(User.id.in_(dummy_user_ids)))
    await db.commit()
    return len(dummy_user_ids), len(session_ids)


async def show_status(db) -> None:
    dummy_users = (
        await db.scalars(
            select(User.id).where(User.email.like(f"%{DUMMY_EMAIL_DOMAIN}"))
        )
    ).all()
    total_users = await db.scalar(select(func.count(User.id))) or 0

    pkgs = (
        await db.scalars(
            select(Package).where(
                Package.is_published.is_(True),
                Package.is_active.is_(True),
            )
        )
    ).all()
    pkgs.sort(key=lambda p: (extract_package_number(p.title) or 9999, p.title))

    print(f"Users total: {total_users} (dummy: {len(dummy_users)}, real: {total_users - len(dummy_users)})")
    print(f"Published active packages: {len(pkgs)}\n")
    print(f"{'Package':30s} | {'Total':>5s} | {'Dummy':>5s} | {'Min':>4s} | {'Med':>5s} | {'Max':>4s} | {'Pass':>4s}")
    print("-" * 74)

    dummy_id_set = set(dummy_users)
    for pkg in pkgs:
        if not pkg.published_revision_id:
            print(f"{pkg.title:30s} | (no published_revision_id)")
            continue
        rows = (
            await db.execute(
                select(
                    ExamSession.user_id,
                    ExamSession.total_score,
                    ExamSession.is_passed,
                ).where(
                    ExamSession.package_id == pkg.id,
                    ExamSession.revision_id == pkg.published_revision_id,
                    ExamSession.status == "finished",
                    ExamSession.is_preview.is_(False),
                )
            )
        ).all()
        # Deduplicate to best score per user (same logic as leaderboard)
        best_by_user: dict = {}
        for uid, score, passed in rows:
            prev = best_by_user.get(uid)
            if prev is None or score > prev[0]:
                best_by_user[uid] = (score, passed)

        scores = [v[0] for v in best_by_user.values()]
        dummy_cnt = sum(1 for uid in best_by_user if uid in dummy_id_set)
        pass_cnt = sum(1 for v in best_by_user.values() if v[1])
        if scores:
            print(
                f"{pkg.title:30s} | {len(scores):5d} | {dummy_cnt:5d} | "
                f"{min(scores):4d} | {median(scores):5.1f} | {max(scores):4d} | {pass_cnt:4d}"
            )
        else:
            print(f"{pkg.title:30s} | {0:5d} | {0:5d} | {'-':>4s} | {'-':>5s} | {'-':>4s} | {0:4d}")


async def apply_seed(db, reset: bool = False) -> None:
    existing_dummies = (
        await db.scalars(
            select(User).where(User.email.like(f"%{DUMMY_EMAIL_DOMAIN}"))
        )
    ).all()

    if existing_dummies and not reset:
        print(
            f"Found {len(existing_dummies)} existing {DUMMY_EMAIL_DOMAIN} accounts. "
            "Use --apply --reset to replace them cleanly, or --cleanup to remove them."
        )
        await show_status(db)
        return

    if existing_dummies and reset:
        removed_u, removed_s = await cleanup_dummy_data(db)
        print(f"Reset: removed {removed_u} previous dummy users and {removed_s} sessions.")

    rng = random.Random(RNG_SEED)
    now = datetime.now(timezone.utc)

    # 1. Create dummy users + profiles (non-loginable random password hash, is_pro=False)
    shared_locked_hash = get_password_hash(secrets.token_urlsafe(32))
    user_by_code: dict[str, User] = {}
    for persona in DUMMY_PERSONAS:
        created_days_ago = rng.uniform(3.0, 21.0)
        user = User(
            email=persona.email,
            hashed_password=shared_locked_hash,
            role="participant",
            auth_provider="local",
            is_active=True,
            is_pro=False,
            created_at=now - timedelta(days=created_days_ago),
        )
        db.add(user)
        await db.flush()
        profile = UserProfile(
            user_id=user.id,
            full_name=persona.full_name,
            target_instansi=persona.target_instansi,
        )
        db.add(profile)
        user_by_code[persona.code] = user

    # 2. Fetch published active packages with an active published_revision_id
    pkgs = (
        await db.scalars(
            select(Package).where(
                Package.is_published.is_(True),
                Package.is_active.is_(True),
                Package.published_revision_id.is_not(None),
            )
        )
    ).all()
    pkgs.sort(key=lambda p: (extract_package_number(p.title) or 9999, p.title))

    total_sessions_created = 0
    for pkg in pkgs:
        pkg_num = extract_package_number(pkg.title) or 0
        count = target_count_for_package(pkg)
        chosen = select_personas_for_package(DUMMY_PERSONAS, count, rng)
        # Small per-package difficulty variation (-6 to +6) so top scores feel natural
        difficulty_shift = rng.uniform(-6.0, 6.0)

        generated: list[tuple[DummyPersona, int, int, int]] = []
        for persona in chosen:
            twk, tiu, tkp = generate_skd_scores(persona.tier, rng, difficulty_shift)
            generated.append((persona, twk, tiu, tkp))

        # On Package #1, create one deliberate total-score tie with distinct TKP/TIU/TWK
        # so the SKD tie-breaker order (Total -> TKP -> TIU -> TWK) can be verified live.
        if pkg_num == 1 and len(generated) >= 6:
            p_a, twk_a, tiu_a, tkp_a = generated[2]
            p_b, _, _, _ = generated[3]
            total_a = twk_a + tiu_a + tkp_a
            # Shift +5 on TWK and -5 on TKP -> identical total, different TKP tie-breaker
            twk_b = min(150, twk_a + 5)
            tkp_b = max(120, tkp_a - (twk_b - twk_a))
            tiu_b = total_a - twk_b - tkp_b
            if 0 <= tiu_b <= 175 and tiu_b % 5 == 0:
                generated[3] = (p_b, twk_b, tiu_b, tkp_b)

        for persona, twk, tiu, tkp in generated:
            user = user_by_code[persona.code]
            total = twk + tiu + tkp
            is_passed = (
                twk >= PASSING_GRADE["TWK"]
                and tiu >= PASSING_GRADE["TIU"]
                and tkp >= PASSING_GRADE["TKP"]
            )
            # Realistic exam timestamps within last 1..14 days (after user creation)
            max_age_days = max(0.5, (now - user.created_at).total_seconds() / 86400.0 - 0.1)
            finished_days_ago = rng.uniform(0.15, min(14.0, max_age_days))
            duration_minutes = rng.randint(58, 100)
            submitted_at = now - timedelta(days=finished_days_ago)
            start_time = submitted_at - timedelta(minutes=duration_minutes)
            end_time = start_time + timedelta(minutes=100)

            session = ExamSession(
                user_id=user.id,
                package_id=pkg.id,
                revision_id=pkg.published_revision_id,
                start_time=start_time,
                end_time=end_time,
                submitted_at=submitted_at,
                total_score=total,
                score_twk=twk,
                score_tiu=tiu,
                score_tkp=tkp,
                status="finished",
                is_preview=False,
                is_passed=is_passed,
            )
            db.add(session)
            total_sessions_created += 1

    await db.commit()
    print(
        f"Seeded {len(DUMMY_PERSONAS)} dummy participants and {total_sessions_created} "
        f"finished exam sessions across {len(pkgs)} published packages.\n"
    )
    await show_status(db)


async def main() -> None:
    parser = argparse.ArgumentParser(description="Seed or clean up dummy leaderboard data.")
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--status", action="store_true", help="Show current leaderboard participant counts.")
    group.add_argument("--apply", action="store_true", help="Insert dummy participants and sessions.")
    group.add_argument("--cleanup", action="store_true", help="Remove all @dummy.local users and sessions.")
    parser.add_argument(
        "--reset",
        action="store_true",
        help="With --apply: remove existing @dummy.local data before re-seeding.",
    )
    args = parser.parse_args()

    try:
        async with async_session_maker() as db:
            if args.status:
                await show_status(db)
            elif args.cleanup:
                u_cnt, s_cnt = await cleanup_dummy_data(db)
                print(f"Cleaned up {u_cnt} dummy users and {s_cnt} exam sessions.")
            elif args.apply:
                await apply_seed(db, reset=args.reset)
    finally:
        await engine.dispose()


if __name__ == "__main__":
    asyncio.run(main())
