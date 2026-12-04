from __future__ import annotations

import hashlib
import html
import os
import re
import secrets
import sqlite3
import uuid
from contextlib import asynccontextmanager, closing
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Literal

import httpx
from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, ConfigDict, Field, field_validator


DATABASE_PATH = Path(os.getenv("DATABASE_PATH", "/var/lib/traffic-models/leads.db"))
IP_HASH_SALT = os.getenv("IP_HASH_SALT", "")
ADMIN_API_KEY = os.getenv("ADMIN_API_KEY", "")
TELEGRAM_BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN", "")
TELEGRAM_CHAT_ID = os.getenv("TELEGRAM_CHAT_ID", "")
TELEGRAM_CHAT_IDS = [
    value.strip()
    for value in os.getenv("TELEGRAM_CHAT_IDS", TELEGRAM_CHAT_ID).split(",")
    if value.strip()
]
META_PIXEL_ID = os.getenv("META_PIXEL_ID", "")
META_ACCESS_TOKEN = os.getenv("META_ACCESS_TOKEN", "")
META_API_VERSION = os.getenv("META_API_VERSION", "")
CAMPAIGN_NAMESPACE = "TM_"

ALLOWED_COUNTRIES = {
    "UA", "MD", "RO", "PL", "CZ", "SK", "HU", "BG", "LT", "LV", "EE",
    "DE", "AT", "NL", "BE", "FR", "ES", "PT", "IT", "IE", "DK", "SE",
    "FI", "NO", "IS", "HR", "SI", "GR", "CY", "MT", "LU", "CH", "GB",
}
EXPERIENCE_LEVELS = {"none", "beginner", "creator", "professional"}
STATUSES = {"new", "contacted", "qualified", "rejected", "converted"}


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def connect() -> sqlite3.Connection:
    connection = sqlite3.connect(DATABASE_PATH, timeout=10)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys=ON")
    connection.execute("PRAGMA busy_timeout=10000")
    return connection


def initialize_database() -> None:
    DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)
    with closing(connect()) as db:
        db.execute("PRAGMA journal_mode=WAL")
        db.execute(
            """CREATE TABLE IF NOT EXISTS leads (
                id TEXT PRIMARY KEY,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'new',
                name TEXT NOT NULL,
                age INTEGER NOT NULL CHECK(age >= 18),
                country TEXT NOT NULL,
                telegram TEXT NOT NULL,
                instagram TEXT,
                experience TEXT NOT NULL,
                message TEXT,
                language TEXT NOT NULL,
                consent_at TEXT NOT NULL,
                analytics_consent INTEGER NOT NULL DEFAULT 0,
                ip_hash TEXT,
                user_agent TEXT,
                utm_source TEXT,
                utm_medium TEXT,
                utm_campaign TEXT,
                utm_content TEXT,
                utm_term TEXT,
                fbclid TEXT,
                landing_variant TEXT NOT NULL DEFAULT 'foundation-v1',
                telegram_notified INTEGER NOT NULL DEFAULT 0,
                meta_capi_sent INTEGER NOT NULL DEFAULT 0
            )"""
        )
        db.execute("CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads(created_at)")
        db.execute("CREATE INDEX IF NOT EXISTS idx_leads_status_created_at ON leads(status, created_at)")
        db.execute("CREATE INDEX IF NOT EXISTS idx_leads_ip_created_at ON leads(ip_hash, created_at)")
        db.execute("CREATE INDEX IF NOT EXISTS idx_leads_telegram_created_at ON leads(telegram, created_at)")
        db.execute("PRAGMA optimize")
        db.commit()


class LeadInput(BaseModel):
    model_config = ConfigDict(
        extra="ignore",
        str_strip_whitespace=True,
        populate_by_name=True,
        alias_generator=lambda field: field.split("_")[0]
        + "".join(part.capitalize() for part in field.split("_")[1:]),
    )

    name: str = Field(min_length=2, max_length=80)
    age: int = Field(ge=18, le=99)
    country: str = Field(min_length=2, max_length=2)
    telegram: str = Field(min_length=5, max_length=80)
    instagram: str | None = Field(default=None, max_length=80)
    experience: str
    message: str | None = Field(default=None, max_length=600)
    language: str = Field(default="uk", max_length=5)
    adult_confirmed: bool
    privacy_consent: bool
    analytics_consent: bool = False
    website: str = Field(default="", max_length=80)
    utm_source: str | None = Field(default=None, max_length=160)
    utm_medium: str | None = Field(default=None, max_length=160)
    utm_campaign: str | None = Field(default=None, max_length=160)
    utm_content: str | None = Field(default=None, max_length=160)
    utm_term: str | None = Field(default=None, max_length=160)
    fbclid: str | None = Field(default=None, max_length=160)
    landing_variant: str = Field(default="foundation-v1", max_length=40)

    @field_validator("country")
    @classmethod
    def valid_country(cls, value: str) -> str:
        normalized = value.upper()
        if normalized not in ALLOWED_COUNTRIES:
            raise ValueError("unsupported_country")
        return normalized

    @field_validator("telegram")
    @classmethod
    def valid_telegram(cls, value: str) -> str:
        normalized = re.sub(r"^https?://(?:www\.)?t\.me/", "", value, flags=re.I)
        normalized = normalized.removeprefix("@").split("?", 1)[0]
        if not re.fullmatch(r"[A-Za-z0-9_]{5,32}", normalized):
            raise ValueError("invalid_telegram")
        return normalized

    @field_validator("instagram")
    @classmethod
    def valid_instagram(cls, value: str | None) -> str | None:
        if not value:
            return None
        normalized = value.removeprefix("@")
        if not re.fullmatch(r"[A-Za-z0-9._]{1,30}", normalized):
            raise ValueError("invalid_instagram")
        return normalized

    @field_validator("experience")
    @classmethod
    def valid_experience(cls, value: str) -> str:
        if value not in EXPERIENCE_LEVELS:
            raise ValueError("invalid_experience")
        return value


class StatusUpdate(BaseModel):
    status: Literal["new", "contacted", "qualified", "rejected", "converted"]


def ip_hash(ip: str | None) -> str | None:
    if not ip or not IP_HASH_SALT:
        return None
    return hashlib.sha256(f"{IP_HASH_SALT}:{ip}".encode()).hexdigest()


def require_admin(authorization: str | None) -> None:
    expected = f"Bearer {ADMIN_API_KEY}"
    if not ADMIN_API_KEY or not authorization or not secrets.compare_digest(authorization, expected):
        raise HTTPException(status_code=401, detail="unauthorized")


async def notify_telegram(lead_id: str, lead: LeadInput) -> bool:
    if not TELEGRAM_BOT_TOKEN or not TELEGRAM_CHAT_IDS:
        return False
    lines = [
        "🟣 <b>Нова заявка Traffic Models</b>", "",
        f"<b>Ім’я:</b> {html.escape(lead.name)}", f"<b>Вік:</b> {lead.age}",
        f"<b>Країна:</b> {lead.country}", f"<b>Telegram:</b> @{html.escape(lead.telegram)}",
    ]
    if lead.instagram:
        lines.append(f"<b>Instagram:</b> @{html.escape(lead.instagram)}")
    lines.append(f"<b>Досвід:</b> {html.escape(lead.experience)}")
    if lead.message:
        lines.append(f"<b>Коментар:</b> {html.escape(lead.message)}")
    lines.extend(["", f"<code>{lead_id}</code>"])
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            results = []
            for chat_id in TELEGRAM_CHAT_IDS:
                response = await client.post(
                    f"https://api.telegram.org/bot{TELEGRAM_BOT_TOKEN}/sendMessage",
                    json={
                        "chat_id": chat_id,
                        "text": "\n".join(lines),
                        "parse_mode": "HTML",
                        "disable_web_page_preview": True,
                        "reply_markup": {"inline_keyboard": [[{
                            "text": "Написати кандидатці", "url": f"https://t.me/{lead.telegram}"
                        }]]},
                    },
                )
                results.append(response.is_success)
        return all(results)
    except httpx.HTTPError:
        return False


async def send_meta_lead(lead_id: str, source_url: str, ip: str | None, user_agent: str) -> bool:
    if not all((META_PIXEL_ID, META_ACCESS_TOKEN, META_API_VERSION)):
        return False
    if not re.fullmatch(r"v\d+\.\d+", META_API_VERSION):
        return False
    payload = {
        "access_token": META_ACCESS_TOKEN,
        "data": [{
            "event_name": "Lead",
            "event_time": int(datetime.now(timezone.utc).timestamp()),
            "event_id": lead_id,
            "event_source_url": source_url,
            "action_source": "website",
            "user_data": {
                **({"client_ip_address": ip} if ip else {}),
                "client_user_agent": user_agent,
            },
        }],
    }
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            response = await client.post(
                f"https://graph.facebook.com/{META_API_VERSION}/{META_PIXEL_ID}/events",
                json=payload,
            )
        return response.is_success
    except httpx.HTTPError:
        return False


@asynccontextmanager
async def lifespan(_: FastAPI):
    initialize_database()
    yield


app = FastAPI(title="Traffic Models Leads API", docs_url=None, redoc_url=None, lifespan=lifespan)
origins = [item.strip() for item in os.getenv("ALLOWED_ORIGINS", "").split(",") if item.strip()]
if origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=origins,
        allow_credentials=False,
        allow_methods=["POST", "GET", "PATCH", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type"],
    )


@app.get("/api/health")
def health() -> dict[str, object]:
    with closing(connect()) as db:
        db.execute("SELECT 1").fetchone()
    return {"ok": True, "service": "traffic-models-api", "campaign_namespace": CAMPAIGN_NAMESPACE}


@app.post("/api/leads", status_code=201)
async def create_lead(lead: LeadInput, request: Request) -> dict[str, object]:
    if lead.website:
        raise HTTPException(status_code=422, detail="spam_detected")
    if not lead.adult_confirmed:
        raise HTTPException(status_code=422, detail="adult_confirmation_required")
    if not lead.privacy_consent:
        raise HTTPException(status_code=422, detail="privacy_consent_required")

    forwarded = request.headers.get("x-forwarded-for", "").split(",", 1)[0].strip()
    client_ip = forwarded or (request.client.host if request.client else None)
    hashed_ip = ip_hash(client_ip)
    created = now_iso()
    duplicate_since = (datetime.now(timezone.utc) - timedelta(hours=6)).isoformat()

    with closing(connect()) as db:
        if hashed_ip:
            rate_since = (datetime.now(timezone.utc) - timedelta(minutes=10)).isoformat()
            recent = db.execute(
                "SELECT COUNT(*) FROM leads WHERE ip_hash = ? AND created_at >= ?",
                (hashed_ip, rate_since),
            ).fetchone()[0]
            if recent >= 3:
                raise HTTPException(status_code=429, detail="rate_limited")
        duplicate = db.execute(
            "SELECT id FROM leads WHERE telegram = ? AND created_at >= ? LIMIT 1",
            (lead.telegram, duplicate_since),
        ).fetchone()
        if duplicate:
            return {"ok": True, "lead_id": duplicate["id"], "duplicate": True}

        lead_id = str(uuid.uuid4())
        db.execute(
            """INSERT INTO leads (
                id, created_at, updated_at, name, age, country, telegram, instagram,
                experience, message, language, consent_at, analytics_consent, ip_hash,
                user_agent, utm_source, utm_medium, utm_campaign, utm_content, utm_term,
                fbclid, landing_variant
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                lead_id, created, created, lead.name, lead.age, lead.country, lead.telegram,
                lead.instagram, lead.experience, lead.message, lead.language, created,
                int(lead.analytics_consent), hashed_ip, request.headers.get("user-agent", "")[:300],
                lead.utm_source, lead.utm_medium, lead.utm_campaign, lead.utm_content,
                lead.utm_term, lead.fbclid, lead.landing_variant,
            ),
        )
        db.commit()

    telegram_sent = await notify_telegram(lead_id, lead)
    meta_sent = lead.analytics_consent and await send_meta_lead(
        lead_id, str(request.base_url), client_ip, request.headers.get("user-agent", "")[:300]
    )
    with closing(connect()) as db:
        db.execute(
            "UPDATE leads SET telegram_notified = ?, meta_capi_sent = ?, updated_at = ? WHERE id = ?",
            (int(telegram_sent), int(meta_sent), now_iso(), lead_id),
        )
        db.commit()
    return {"ok": True, "lead_id": lead_id}


@app.get("/api/admin/leads")
def list_leads(
    authorization: str | None = Header(default=None),
    status: str | None = None,
    limit: int = 100,
) -> dict[str, object]:
    require_admin(authorization)
    safe_limit = min(max(limit, 1), 200)
    with closing(connect()) as db:
        if status:
            if status not in STATUSES:
                raise HTTPException(status_code=422, detail="invalid_status")
            rows = db.execute(
                "SELECT * FROM leads WHERE status = ? ORDER BY created_at DESC LIMIT ?",
                (status, safe_limit),
            ).fetchall()
        else:
            rows = db.execute("SELECT * FROM leads ORDER BY created_at DESC LIMIT ?", (safe_limit,)).fetchall()
    return {"ok": True, "leads": [dict(row) for row in rows]}


@app.patch("/api/admin/leads/{lead_id}")
def update_status(
    lead_id: str,
    update: StatusUpdate,
    authorization: str | None = Header(default=None),
) -> dict[str, object]:
    require_admin(authorization)
    with closing(connect()) as db:
        cursor = db.execute(
            "UPDATE leads SET status = ?, updated_at = ? WHERE id = ?",
            (update.status, now_iso(), lead_id),
        )
        db.commit()
    if not cursor.rowcount:
        raise HTTPException(status_code=404, detail="not_found")
    return {"ok": True, "status": update.status}
