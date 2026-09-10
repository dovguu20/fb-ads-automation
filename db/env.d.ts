declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    ADMIN_API_KEY?: string;
    LEAD_IP_SALT?: string;
    TELEGRAM_BOT_TOKEN?: string;
    TELEGRAM_CHAT_ID?: string;
    TELEGRAM_CHAT_IDS?: string;
    META_PIXEL_ID?: string;
    META_ACCESS_TOKEN?: string;
    META_API_VERSION?: string;
    META_TEST_EVENT_CODE?: string;
    DELIVERY_API_KEY?: string;
    GOOGLE_SHEETS_WEBHOOK_URL?: string;
    GOOGLE_SHEETS_WEBHOOK_SECRET?: string;
  }
}
