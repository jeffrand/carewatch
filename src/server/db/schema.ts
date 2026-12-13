import type { DbInstance } from './client.js';

export function runMigrations(db: DbInstance): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS agencies (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      plan_tier TEXT NOT NULL DEFAULT 'starter' CHECK (plan_tier IN ('starter', 'growth', 'scale')),
      site_limit INTEGER NOT NULL DEFAULT 25,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      agency_id TEXT NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'admin', 'member')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      token_hash TEXT NOT NULL UNIQUE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      agency_id TEXT NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sites (
      id TEXT PRIMARY KEY,
      agency_id TEXT NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
      client_name TEXT NOT NULL,
      name TEXT NOT NULL,
      url TEXT NOT NULL,
      stack TEXT NOT NULL DEFAULT 'custom' CHECK (stack IN ('webflow', 'shopify', 'nextjs', 'wordpress', 'custom')),
      status TEXT NOT NULL DEFAULT 'up' CHECK (status IN ('up', 'degraded', 'down', 'paused')),
      check_interval_sec INTEGER NOT NULL DEFAULT 60,
      uptime_30d REAL NOT NULL DEFAULT 100.0,
      p95_latency_ms INTEGER NOT NULL DEFAULT 150,
      ssl_status TEXT NOT NULL DEFAULT 'valid',
      ssl_expires_at TEXT,
      ssl_issuer TEXT,
      dns_status TEXT NOT NULL DEFAULT 'ok',
      dns_records_json TEXT NOT NULL DEFAULT '{"a":[],"mx":[]}',
      dmarc_status TEXT NOT NULL DEFAULT 'ok',
      dmarc_record TEXT,
      visual_diff_status TEXT NOT NULL DEFAULT 'ok' CHECK (visual_diff_status IN ('ok', 'warning', 'broken')),
      visual_diff_summary TEXT,
      visual_baseline_json TEXT,
      visual_latest_json TEXT,
      public_slug TEXT NOT NULL UNIQUE,
      last_checked_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS check_runs (
      id TEXT PRIMARY KEY,
      site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
      agency_id TEXT NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
      checked_at TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('up', 'degraded', 'down')),
      http_status INTEGER NOT NULL DEFAULT 200,
      latency_ms INTEGER NOT NULL DEFAULT 0,
      quorum_passed INTEGER NOT NULL DEFAULT 1,
      quorum_up_count INTEGER NOT NULL DEFAULT 3,
      regions_json TEXT NOT NULL,
      ssl_days_remaining INTEGER,
      dns_ok INTEGER NOT NULL DEFAULT 1,
      dmarc_ok INTEGER NOT NULL DEFAULT 1,
      visual_diff_score REAL NOT NULL DEFAULT 0.0,
      visual_diff_status TEXT NOT NULL DEFAULT 'ok' CHECK (visual_diff_status IN ('ok', 'warning', 'broken')),
      error_message TEXT
    );

    CREATE TABLE IF NOT EXISTS incidents (
      id TEXT PRIMARY KEY,
      site_id TEXT NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
      agency_id TEXT NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'critical' CHECK (severity IN ('critical', 'warning')),
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'acknowledged', 'resolved')),
      quorum_summary TEXT NOT NULL,
      regions_failed_json TEXT NOT NULL DEFAULT '[]',
      started_at TEXT NOT NULL,
      acknowledged_at TEXT,
      resolved_at TEXT,
      acknowledged_by TEXT,
      root_cause TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS incident_events (
      id TEXT PRIMARY KEY,
      incident_id TEXT NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
      agency_id TEXT NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
      event_type TEXT NOT NULL CHECK (event_type IN ('detected', 'alert_sent', 'acknowledged', 'escalated', 'resolved', 'note')),
      actor TEXT NOT NULL,
      channel TEXT,
      message TEXT NOT NULL,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS alert_channels (
      id TEXT PRIMARY KEY,
      agency_id TEXT NOT NULL REFERENCES agencies(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK (type IN ('slack', 'webhook', 'email', 'voice_sms')),
      name TEXT NOT NULL,
      target TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      mode TEXT NOT NULL DEFAULT 'sandbox' CHECK (mode IN ('sandbox', 'live')),
      config_json TEXT NOT NULL DEFAULT '{}',
      last_delivered_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS branding_configs (
      id TEXT PRIMARY KEY,
      agency_id TEXT NOT NULL UNIQUE REFERENCES agencies(id) ON DELETE CASCADE,
      agency_display_name TEXT NOT NULL,
      logo_svg TEXT,
      logo_url TEXT,
      primary_color TEXT NOT NULL DEFAULT '#0F172A',
      accent_color TEXT NOT NULL DEFAULT '#0D9488',
      custom_domain TEXT,
      dkim_sender_email TEXT,
      dkim_selector TEXT DEFAULT 'cw2026',
      dkim_status TEXT NOT NULL DEFAULT 'unconfigured' CHECK (dkim_status IN ('verified', 'pending', 'unconfigured')),
      status_page_headline TEXT NOT NULL DEFAULT 'Live Client Infrastructure & Care-Plan Status',
      report_footer_note TEXT NOT NULL DEFAULT 'Prepared exclusively for your monthly Care-Plan retainer.',
      hide_carewatch_branding INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS subscriptions (
      id TEXT PRIMARY KEY,
      agency_id TEXT NOT NULL UNIQUE REFERENCES agencies(id) ON DELETE CASCADE,
      plan_tier TEXT NOT NULL DEFAULT 'starter' CHECK (plan_tier IN ('starter', 'growth', 'scale')),
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'trialing', 'past_due', 'canceled')),
      billing_mode TEXT NOT NULL DEFAULT 'sandbox' CHECK (billing_mode IN ('sandbox', 'live')),
      monthly_price_cents INTEGER NOT NULL DEFAULT 2900,
      site_limit INTEGER NOT NULL DEFAULT 25,
      stripe_customer_id TEXT,
      stripe_subscription_id TEXT,
      stripe_checkout_session_id TEXT,
      current_period_start TEXT NOT NULL,
      current_period_end TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_users_agency ON users(agency_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions(token_hash);
    CREATE INDEX IF NOT EXISTS idx_sites_agency ON sites(agency_id);
    CREATE INDEX IF NOT EXISTS idx_check_runs_site_checked ON check_runs(site_id, checked_at DESC);
    CREATE INDEX IF NOT EXISTS idx_incidents_agency ON incidents(agency_id, started_at DESC);
    CREATE INDEX IF NOT EXISTS idx_incident_events_incident ON incident_events(incident_id, created_at ASC);
    CREATE INDEX IF NOT EXISTS idx_alert_channels_agency ON alert_channels(agency_id);
  `);
}
