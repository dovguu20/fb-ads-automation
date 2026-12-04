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
    quality TEXT NOT NULL DEFAULT 'pending',
    outcome TEXT,
    review_notes TEXT,
    reviewed_at TEXT,
    telegram_notified INTEGER NOT NULL DEFAULT 0,
    meta_capi_sent INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE INDEX IF NOT EXISTS idx_leads_created_at ON leads(created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_leads_status_created_at ON leads(status, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_leads_ip_hash_created_at ON leads(ip_hash, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_leads_telegram_created_at ON leads(telegram, created_at)`,
  `CREATE TABLE IF NOT EXISTS delivery_tasks (
    id TEXT PRIMARY KEY NOT NULL,
    lead_id TEXT NOT NULL,
    channel TEXT NOT NULL,
    payload TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    attempts INTEGER NOT NULL DEFAULT 0,
    available_at TEXT NOT NULL,
    last_error TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    delivered_at TEXT,
    FOREIGN KEY (lead_id) REFERENCES leads(id) ON DELETE CASCADE,
    UNIQUE (lead_id, channel)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_delivery_tasks_due
    ON delivery_tasks(status, available_at)`,
  `CREATE INDEX IF NOT EXISTS idx_delivery_tasks_lead
    ON delivery_tasks(lead_id)`,
] as const;

let schemaReady: Promise<void> | null = null;

export async function ensureLeadSchema(db: D1Database) {
  if (!schemaReady) {
    schemaReady = db.batch(leadTableStatements.map((statement) => db.prepare(statement)))
      .then(async () => {
        const columns = await db.prepare('PRAGMA table_info(leads)').all<{ name: string }>();
        const existing = new Set(columns.results.map((column) => column.name));
        const migrations = [
          ['quality', "ALTER TABLE leads ADD COLUMN quality TEXT NOT NULL DEFAULT 'pending'"],
          ['outcome', 'ALTER TABLE leads ADD COLUMN outcome TEXT'],
          ['review_notes', 'ALTER TABLE leads ADD COLUMN review_notes TEXT'],
          ['reviewed_at', 'ALTER TABLE leads ADD COLUMN reviewed_at TEXT'],
        ].filter(([name]) => !existing.has(name));
        if (migrations.length) {
          await db.batch(migrations.map(([, statement]) => db.prepare(statement)));
        }
      })
      .catch((error) => {
        schemaReady = null;
        throw error;
      });
  }
  await schemaReady;
}
