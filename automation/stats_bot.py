#!/usr/bin/env python3
"""Telegram control room for Meta stats.

The bot is read-only by default. A campaign can be paused only by an allowed
Telegram user, after a second confirmation, and only when the live campaign
belongs to the configured ad account and namespace.
"""

from __future__ import annotations

import argparse
import html
import json
import os
import re
import secrets
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from pathlib import Path
from statistics import median
from typing import Any

from meta_ads import CAMPAIGN_PREFIX, MetaClient, action_count, log_action, money, required


ROOT = Path(__file__).resolve().parent
STATE_PATH = Path(os.environ.get("STATS_BOT_STATE", ROOT / "data" / "stats-bot-state.json"))
FEEDBACK_LOG = Path(os.environ.get("STATS_FEEDBACK_LOG", ROOT / "data" / "quality-feedback.jsonl"))
PENDING_TTL_SECONDS = 10 * 60


def csv_values(name: str) -> list[str]:
    return [value.strip() for value in os.environ.get(name, "").split(",") if value.strip()]


def telegram_ids(name: str, *, required_value: bool = True) -> set[int]:
    raw = csv_values(name)
    if required_value and not raw:
        raise RuntimeError(f"Missing required environment variable: {name}")
    try:
        return {int(value) for value in raw}
    except ValueError as exc:
        raise RuntimeError(f"{name} must contain comma-separated numeric ids") from exc


class TelegramClient:
    def __init__(self) -> None:
        self.token = required("TELEGRAM_STATS_BOT_TOKEN")
        self.base = f"https://api.telegram.org/bot{self.token}"

    def request(self, method: str, payload: dict[str, Any] | None = None) -> dict[str, Any]:
        body = urllib.parse.urlencode({
            key: json.dumps(value, ensure_ascii=False) if isinstance(value, (dict, list)) else value
            for key, value in (payload or {}).items()
        }).encode()
        request = urllib.request.Request(f"{self.base}/{method}", data=body, method="POST")
        try:
            with urllib.request.urlopen(request, timeout=40) as response:
                result = json.load(response)
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode(errors="replace")[:1000]
            raise RuntimeError(f"Telegram API error {exc.code}: {detail}") from exc
        if not result.get("ok"):
            raise RuntimeError(f"Telegram API error: {result.get('description', 'unknown')}")
        return result

    def send(self, chat_id: int | str, text: str, keyboard: list[list[dict[str, str]]] | None = None) -> None:
        payload: dict[str, Any] = {
            "chat_id": chat_id,
            "text": text,
            "parse_mode": "HTML",
            "disable_web_page_preview": True,
        }
        if keyboard:
            payload["reply_markup"] = {"inline_keyboard": keyboard}
        self.request("sendMessage", payload)

    def answer_callback(self, callback_id: str, text: str, *, alert: bool = False) -> None:
        self.request("answerCallbackQuery", {
            "callback_query_id": callback_id,
            "text": text[:180],
            "show_alert": "true" if alert else "false",
        })


class LeadClient:
    def __init__(self) -> None:
        self.url = os.environ.get("LEADS_ADMIN_URL", "").strip().rstrip("/")
        self.key = os.environ.get("LEADS_ADMIN_API_KEY", "").strip()

    @property
    def configured(self) -> bool:
        return bool(self.url and self.key)

    def recent(self, limit: int = 200) -> list[dict[str, Any]]:
        if not self.configured:
            return []
        url = f"{self.url}/api/admin/leads?limit={min(max(limit, 1), 200)}"
        request = urllib.request.Request(url, headers={"Authorization": f"Bearer {self.key}"})
        try:
            with urllib.request.urlopen(request, timeout=30) as response:
                result = json.load(response)
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode(errors="replace")[:1000]
            raise RuntimeError(f"Leads API error {exc.code}: {detail}") from exc
        if not result.get("ok"):
            raise RuntimeError("Leads API returned an invalid response")
        return list(result.get("leads", []))


@dataclass
class CampaignRow:
    campaign_id: str
    name: str
    spend: float
    impressions: int
    clicks: int
    ctr: float
    meta_leads: int
    site_leads: int
    cpl: float | None
    reviewed_leads: int
    good_leads: int
    bad_leads: int
    qualified_leads: int
    cpql: float | None
    flag: str
    reason: str


def parse_timestamp(value: Any) -> datetime | None:
    if not value:
        return None
    try:
        parsed = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def site_leads_by_campaign(leads: list[dict[str, Any]], days: int, now: datetime | None = None) -> dict[str, int]:
    cutoff = (now or datetime.now(timezone.utc)) - timedelta(days=days)
    counts: dict[str, int] = {}
    for lead in leads:
        created = parse_timestamp(lead.get("created_at"))
        campaign = str(lead.get("utm_campaign") or "").strip()
        if created and created >= cutoff and campaign.startswith(CAMPAIGN_PREFIX):
            counts[campaign] = counts.get(campaign, 0) + 1
    return counts


def site_quality_by_campaign(
    leads: list[dict[str, Any]], days: int, now: datetime | None = None,
) -> dict[str, dict[str, int]]:
    cutoff = (now or datetime.now(timezone.utc)) - timedelta(days=days)
    result: dict[str, dict[str, int]] = {}
    for lead in leads:
        created = parse_timestamp(lead.get("created_at"))
        campaign = str(lead.get("utm_campaign") or "").strip()
        if not created or created < cutoff or not campaign.startswith(CAMPAIGN_PREFIX):
            continue
        metrics = result.setdefault(campaign, {"reviewed": 0, "good": 0, "bad": 0, "qualified": 0})
        quality = str(lead.get("quality") or "pending").lower()
        status = str(lead.get("status") or "new").lower()
        if quality in {"good", "bad"}:
            metrics["reviewed"] += 1
            metrics[quality] += 1
        if status in {"qualified", "converted"}:
            metrics["qualified"] += 1
    return result


def campaign_rows(
    insights: list[dict[str, Any]],
    site_counts: dict[str, int] | None,
    site_quality: dict[str, dict[str, int]] | None = None,
    *,
    zero_lead_spend: float = 6.0,
    low_ctr_threshold: float = 0.7,
    low_ctr_min_impressions: int = 1500,
) -> list[CampaignRow]:
    preliminary: list[dict[str, Any]] = []
    for row in insights:
        name = str(row.get("campaign_name") or "")
        if not name.startswith(CAMPAIGN_PREFIX):
            continue
        spend = money(row.get("spend"))
        meta_leads = action_count(row, {"lead", "onsite_conversion.lead_grouped", "offsite_conversion.fb_pixel_lead"})
        site_leads = site_counts.get(name, 0) if site_counts is not None else meta_leads
        quality = (site_quality or {}).get(name, {})
        reviewed_leads = int(quality.get("reviewed", 0))
        good_leads = int(quality.get("good", 0))
        bad_leads = int(quality.get("bad", 0))
        qualified_leads = int(quality.get("qualified", 0))
        preliminary.append({
            "campaign_id": str(row.get("campaign_id") or ""),
            "name": name,
            "spend": spend,
            "impressions": int(money(row.get("impressions"))),
            "clicks": int(money(row.get("clicks"))),
            "ctr": money(row.get("ctr")),
            "meta_leads": meta_leads,
            "site_leads": site_leads,
            "cpl": spend / site_leads if site_leads else None,
            "reviewed_leads": reviewed_leads,
            "good_leads": good_leads,
            "bad_leads": bad_leads,
            "qualified_leads": qualified_leads,
            "cpql": spend / qualified_leads if qualified_leads else None,
        })

    mature_cpls = [item["cpl"] for item in preliminary if item["site_leads"] >= 3 and item["cpl"] is not None]
    baseline_cpl = median(mature_cpls) if mature_cpls else None
    result: list[CampaignRow] = []
    for item in preliminary:
        flag = "ok"
        reason = "даних ще мало"
        if item["spend"] >= zero_lead_spend and item["site_leads"] == 0:
            flag, reason = "bad", f"витрачено {item['spend']:.2f} без заявок"
        elif item["reviewed_leads"] >= 3 and item["good_leads"] == 0:
            flag, reason = "bad", f"0 якісних із {item['reviewed_leads']} перевірених заявок"
        elif item["good_leads"] > 0 or item["qualified_leads"] > 0:
            flag, reason = "ok", "якість кандидаток підтверджена"
        elif item["impressions"] >= low_ctr_min_impressions and item["ctr"] < low_ctr_threshold:
            flag, reason = "bad", f"CTR {item['ctr']:.2f}% після {item['impressions']} показів"
        elif baseline_cpl and item["site_leads"] >= 3 and item["cpl"] and item["cpl"] > baseline_cpl * 1.75:
            flag, reason = "watch", f"CPL у 1.75× вище медіани"
        elif item["site_leads"] > 0:
            flag, reason = "ok", "є заявки; якість треба звірити вручну"
        result.append(CampaignRow(**item, flag=flag, reason=reason))
    order = {"bad": 0, "watch": 1, "ok": 2}
    return sorted(result, key=lambda row: (order[row.flag], -(row.cpl or row.spend)))


def extract_campaign_ratings(text: str) -> dict[str, str]:
    """Extract optional C01..C99 quality labels from a natural batch summary."""
    ratings: dict[str, str] = {}
    positive = re.compile(r"\b(найкращ\w*|хорош\w*|добр\w*|якісн\w*|качествен\w*|сильн\w*)", re.I)
    negative = re.compile(r"\b(слабк\w*|поган\w*|неякісн\w*|некачествен\w*|мусор\w*)", re.I)
    for match in re.finditer(r"\bC(\d{1,2})\b", text, re.I):
        creative = f"C{int(match.group(1)):02d}"
        fragment = text[match.end():match.end() + 60].split(",", 1)[0].split(";", 1)[0]
        if negative.search(fragment):
            ratings[creative] = "bad"
        elif positive.search(fragment):
            ratings[creative] = "good"
    return ratings


def load_latest_feedback(max_age_days: int = 7) -> dict[str, Any] | None:
    if not FEEDBACK_LOG.exists():
        return None
    cutoff = datetime.now(timezone.utc) - timedelta(days=max_age_days)
    latest: dict[str, Any] | None = None
    try:
        for line in FEEDBACK_LOG.read_text(encoding="utf-8").splitlines():
            try:
                item = json.loads(line)
            except json.JSONDecodeError:
                continue
            created = parse_timestamp(item.get("at"))
            if created and created >= cutoff:
                latest = item
    except OSError:
        return None
    return latest


def apply_feedback(rows: list[CampaignRow], feedback: dict[str, Any] | None) -> list[CampaignRow]:
    if not feedback:
        return rows
    ratings = feedback.get("campaign_ratings") or {}
    for row in rows:
        rating = next((value for creative, value in ratings.items() if f"_{creative}_" in row.name), None)
        if rating == "bad":
            row.flag = "bad"
            row.reason = "пакетний фідбек: слабка якість кандидаток"
        elif rating == "good":
            row.flag = "ok"
            row.reason = "пакетний фідбек: хороша якість кандидаток"
    order = {"bad": 0, "watch": 1, "ok": 2}
    return sorted(rows, key=lambda row: (order[row.flag], -(row.cpl or row.spend)))


def build_report(
    rows: list[CampaignRow],
    days: int,
    feedback: dict[str, Any] | None = None,
    lead_source: str = "site",
) -> tuple[str, list[list[dict[str, str]]]]:
    total_spend = sum(row.spend for row in rows)
    total_leads = sum(row.site_leads for row in rows)
    total_cpl = total_spend / total_leads if total_leads else None
    lines = [
        f"📊 <b>Europe Agency · звіт за {days} дні</b>",
        "",
        f"Витрати: <b>{total_spend:.2f}</b>",
        f"Заявки ({'сайт' if lead_source == 'site' else 'Meta'}): <b>{total_leads}</b>",
        f"Середній CPL: <b>{total_cpl:.2f}</b>" if total_cpl is not None else "Середній CPL: <b>—</b>",
        "",
    ]
    keyboard: list[list[dict[str, str]]] = []
    icons = {"bad": "🔴", "watch": "🟡", "ok": "🟢"}
    for row in rows[:20]:
        cpl = f"{row.cpl:.2f}" if row.cpl is not None else "—"
        lines.append(
            f"{icons[row.flag]} <b>{html.escape(row.name)}</b> · {row.site_leads} заявок · CPL {cpl} · CTR {row.ctr:.2f}%"
        )
        if row.reviewed_leads:
            lines.append(
                f"└ якість: {row.good_leads} хороших / {row.reviewed_leads} перевірених"
                + (f" · CPQL {row.cpql:.2f}" if row.cpql is not None else "")
            )
        if row.flag != "ok":
            lines.append(f"└ {html.escape(row.reason)}")
        if row.flag == "bad" and row.campaign_id.isdigit():
            keyboard.append([{
                "text": f"⏸ Перевірити паузу {row.name[:24]}",
                "callback_data": f"pause1:{row.campaign_id}",
            }])
    lines.extend([
        "",
        "<b>Важливо:</b> червона позначка — це слабкий сирий результат, а не остаточний вирок. Якість кандидаток звіряємо з твоїм пакетним фідбеком раз на 3 дні.",
    ])
    if feedback:
        summary = str(feedback.get("summary") or "").strip().replace("\n", " ")
        if summary:
            lines.extend(["", f"🗣 <b>Останній фідбек:</b> {html.escape(summary[:500])}"])
    keyboard.append([{"text": "📝 Як дати фідбек за 3 дні", "callback_data": "feedback_help"}])
    return "\n".join(lines), keyboard


def load_state() -> dict[str, Any]:
    if not STATE_PATH.exists():
        return {"offset": 0, "pending": {}}
    try:
        return json.loads(STATE_PATH.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return {"offset": 0, "pending": {}}


def save_state(state: dict[str, Any]) -> None:
    STATE_PATH.parent.mkdir(parents=True, exist_ok=True)
    temporary = STATE_PATH.with_suffix(".tmp")
    temporary.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding="utf-8")
    temporary.replace(STATE_PATH)


def store_feedback(user_id: int, chat_id: int, text: str) -> None:
    FEEDBACK_LOG.parent.mkdir(parents=True, exist_ok=True)
    record = {
        "at": datetime.now(timezone.utc).isoformat(),
        "user_id": user_id,
        "chat_id": chat_id,
        "summary": text[:8000],
        "campaign_ratings": extract_campaign_ratings(text),
    }
    with FEEDBACK_LOG.open("a", encoding="utf-8") as handle:
        handle.write(json.dumps(record, ensure_ascii=False) + "\n")


def report_once(meta: MetaClient, leads: LeadClient, telegram: TelegramClient, days: int) -> None:
    recent_leads = leads.recent() if leads.configured else []
    counts = site_leads_by_campaign(recent_leads, days) if leads.configured else None
    quality = site_quality_by_campaign(recent_leads, days) if leads.configured else None
    rows = campaign_rows(
        meta.insights("campaign", f"last_{days}d"),
        counts,
        quality,
        zero_lead_spend=float(os.environ.get("STATS_BAD_ZERO_LEAD_SPEND", "6")),
    )
    feedback = load_latest_feedback()
    rows = apply_feedback(rows, feedback)
    text, keyboard = build_report(rows, days, feedback, "site" if leads.configured else "meta")
    for chat_id in telegram_ids("TELEGRAM_STATS_CHAT_IDS"):
        telegram.send(chat_id, text, keyboard)


def feedback_help_text() -> str:
    return (
        "📝 <b>Пакетний фідбек за 3 дні</b>\n\n"
        "Надішли одним повідомленням команду <code>/feedback</code>, а після неї коротку сводку. Наприклад:\n\n"
        "<code>/feedback\n"
        "Отримали 12 заявок, відповіли 8, після пояснення Онліку продовжили 5, реально підходять 3. "
        "C04 — слабкі, C11 — найкращі. Основна причина відмов — ...</code>\n\n"
        "Не треба оцінювати кожну кандидатку окремою кнопкою."
    )


def verify_campaign_for_confirmation(meta: MetaClient, campaign_id: str) -> dict[str, Any]:
    campaign = meta.campaign(campaign_id)
    expected = meta.account.removeprefix("act_")
    actual = str(campaign.get("account_id", "")).removeprefix("act_")
    if actual != expected:
        raise RuntimeError("Campaign belongs to another ad account")
    if not str(campaign.get("name", "")).startswith(CAMPAIGN_PREFIX):
        raise RuntimeError("Campaign is outside the Europe Agency namespace")
    return campaign


def handle_callback(
    update: dict[str, Any],
    *,
    meta: MetaClient,
    telegram: TelegramClient,
    allowed_users: set[int],
    state: dict[str, Any],
) -> None:
    callback = update.get("callback_query") or {}
    callback_id = str(callback.get("id") or "")
    user_id = int((callback.get("from") or {}).get("id") or 0)
    message = callback.get("message") or {}
    chat_id = int((message.get("chat") or {}).get("id") or 0)
    data = str(callback.get("data") or "")
    if user_id not in allowed_users:
        telegram.answer_callback(callback_id, "Немає доступу", alert=True)
        return
    if data == "feedback_help":
        telegram.answer_callback(callback_id, "Інструкція надіслана")
        telegram.send(chat_id, feedback_help_text())
        return
    if data.startswith("pause1:"):
        campaign_id = data.split(":", 1)[1]
        campaign = verify_campaign_for_confirmation(meta, campaign_id)
        nonce = secrets.token_urlsafe(6)
        state.setdefault("pending", {})[nonce] = {
            "campaign_id": campaign_id,
            "user_id": user_id,
            "expires_at": int(time.time()) + PENDING_TTL_SECONDS,
        }
        save_state(state)
        telegram.answer_callback(callback_id, "Потрібне друге підтвердження")
        telegram.send(chat_id, (
            "⚠️ <b>Підтвердити паузу?</b>\n\n"
            f"Кампанія: <b>{html.escape(str(campaign.get('name', campaign_id)))}</b>\n"
            f"Статус зараз: <b>{html.escape(str(campaign.get('effective_status', 'unknown')))}</b>\n\n"
            "Це призупинить покази, але нічого не видалить."
        ), [[
            {"text": "Так, призупинити", "callback_data": f"pause2:{nonce}"},
            {"text": "Скасувати", "callback_data": f"cancel:{nonce}"},
        ]])
        return
    if data.startswith("cancel:"):
        nonce = data.split(":", 1)[1]
        state.setdefault("pending", {}).pop(nonce, None)
        save_state(state)
        telegram.answer_callback(callback_id, "Скасовано")
        return
    if data.startswith("pause2:"):
        nonce = data.split(":", 1)[1]
        pending = state.setdefault("pending", {}).pop(nonce, None)
        save_state(state)
        if not pending or pending.get("user_id") != user_id or int(pending.get("expires_at", 0)) < int(time.time()):
            telegram.answer_callback(callback_id, "Підтвердження застаріло", alert=True)
            return
        campaign_id = str(pending["campaign_id"])
        campaign, result = meta.pause_campaign(campaign_id)
        log_action({
            "mode": "telegram_execute",
            "action": "pause_campaign",
            "campaign": campaign,
            "telegram_user_id": user_id,
            "result": result,
        })
        telegram.answer_callback(callback_id, "Кампанію призупинено", alert=True)
        telegram.send(chat_id, f"⏸ <b>{html.escape(str(campaign.get('name', campaign_id)))}</b> призупинено.")


def handle_message(
    update: dict[str, Any],
    *,
    meta: MetaClient,
    leads: LeadClient,
    telegram: TelegramClient,
    allowed_users: set[int],
    days: int,
) -> None:
    message = update.get("message") or {}
    user_id = int((message.get("from") or {}).get("id") or 0)
    chat_id = int((message.get("chat") or {}).get("id") or 0)
    text = str(message.get("text") or "").strip()
    if user_id not in allowed_users or not text:
        return
    command = text.split(maxsplit=1)[0].split("@", 1)[0].lower()
    if command in {"/start", "/help"}:
        telegram.send(chat_id, (
            "📊 <b>Europe Agency Stats</b>\n\n"
            "<code>/report</code> — свіжий звіт і слабкі кампанії\n"
            "<code>/feedback</code> — один пакетний фідбек по кандидатках\n\n"
            "Пауза доступна тільки через звіт і завжди потребує другого підтвердження."
        ))
    elif command == "/report":
        counts = site_leads_by_campaign(leads.recent(), days) if leads.configured else None
        rows = campaign_rows(meta.insights("campaign", f"last_{days}d"), counts)
        feedback = load_latest_feedback()
        rows = apply_feedback(rows, feedback)
        report, keyboard = build_report(rows, days, feedback, "site" if leads.configured else "meta")
        telegram.send(chat_id, report, keyboard)
    elif command == "/feedback":
        parts = text.split(maxsplit=1)
        if len(parts) == 1:
            telegram.send(chat_id, feedback_help_text())
        else:
            store_feedback(user_id, chat_id, parts[1])
            telegram.send(chat_id, "✅ Сводку збережено. Вона буде врахована разом із рекламними метриками.")


def serve(meta: MetaClient, leads: LeadClient, telegram: TelegramClient, days: int) -> None:
    allowed_users = telegram_ids("TELEGRAM_STATS_ALLOWED_USER_IDS")
    state = load_state()
    while True:
        result = telegram.request("getUpdates", {
            "offset": int(state.get("offset", 0)),
            "timeout": 30,
            "allowed_updates": ["message", "callback_query"],
        })
        for update in result.get("result", []):
            update_id = int(update.get("update_id", 0))
            try:
                if update.get("callback_query"):
                    handle_callback(update, meta=meta, telegram=telegram, allowed_users=allowed_users, state=state)
                else:
                    handle_message(update, meta=meta, leads=leads, telegram=telegram, allowed_users=allowed_users, days=days)
            except RuntimeError as error:
                callback_id = str((update.get("callback_query") or {}).get("id") or "")
                if callback_id:
                    telegram.answer_callback(callback_id, str(error), alert=True)
            finally:
                state["offset"] = max(int(state.get("offset", 0)), update_id + 1)
                save_state(state)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["serve", "report"])
    parser.add_argument("--days", type=int, default=3, choices=[1, 3, 7, 14, 28])
    args = parser.parse_args()
    meta = MetaClient()
    leads = LeadClient()
    telegram = TelegramClient()
    if args.command == "report":
        report_once(meta, leads, telegram, args.days)
        return 0
    serve(meta, leads, telegram, args.days)
    return 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except RuntimeError as error:
        print(json.dumps({"ok": False, "error": str(error)}, ensure_ascii=False), file=sys.stderr)
        raise SystemExit(2)
