export const leadTableStatements = [
  `CREATE TABLE IF NOT EXISTS leads (
    id TEXT PRIMARY KEY NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'new',
    name TEXT NOT NULL,
    age INTEGER NOT NULL,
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
  )`,
  `CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads(created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_leads_status_created_at ON leads(status, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_leads_ip_hash_created_at ON leads(ip_hash, created_at)`,
] as const;

export async function ensureLeadSchema(db: D1Database) {
  await db.batch(leadTableStatements.map((statement) => db.prepare(statement)));
}
