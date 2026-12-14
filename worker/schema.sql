-- Cloudflare D1 schema for Glide Fleet Telemetry, Geography, Demography & Feedback
-- Zero PII: raw IP addresses are NEVER stored; only coarse CF edge country/continent/region + opt-in install metadata.

CREATE TABLE IF NOT EXISTS downloads (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL,
  os TEXT NOT NULL,
  arch TEXT NOT NULL,
  version TEXT NOT NULL,
  channel TEXT NOT NULL,
  country TEXT NOT NULL,
  continent TEXT NOT NULL,
  region TEXT NOT NULL,
  timezone TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS install_pings (
  install_id TEXT PRIMARY KEY,
  first_seen TEXT NOT NULL,
  last_seen TEXT NOT NULL,
  app_version TEXT NOT NULL,
  os TEXT NOT NULL,
  arch TEXT NOT NULL,
  os_locale TEXT NOT NULL,
  country TEXT NOT NULL,
  continent TEXT NOT NULL,
  region TEXT NOT NULL,
  timezone TEXT NOT NULL,
  role_segment TEXT NOT NULL,
  team_size_bucket TEXT NOT NULL,
  primary_use_case TEXT NOT NULL,
  tokens_saved INTEGER NOT NULL DEFAULT 0,
  zero_token_runs INTEGER NOT NULL DEFAULT 0,
  active_profiles INTEGER NOT NULL DEFAULT 0,
  active_routines INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS daily_active (
  day TEXT NOT NULL,
  install_id TEXT NOT NULL,
  app_version TEXT NOT NULL,
  country TEXT NOT NULL,
  role_segment TEXT NOT NULL,
  PRIMARY KEY (day, install_id)
);

CREATE TABLE IF NOT EXISTS update_checks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL,
  current_version TEXT NOT NULL,
  latest_version TEXT NOT NULL,
  os TEXT NOT NULL,
  country TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS crashes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT NOT NULL,
  app_version TEXT NOT NULL,
  os TEXT NOT NULL,
  arch TEXT NOT NULL,
  source TEXT NOT NULL,
  error_message TEXT NOT NULL,
  stack_summary TEXT NOT NULL,
  country TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS feedback (
  id TEXT PRIMARY KEY,
  ts TEXT NOT NULL,
  install_id TEXT NOT NULL,
  category TEXT NOT NULL,
  message TEXT NOT NULL,
  app_version TEXT NOT NULL,
  os TEXT NOT NULL,
  country TEXT NOT NULL,
  role_segment TEXT NOT NULL,
  timezone TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open'
);

CREATE INDEX IF NOT EXISTS idx_daily_active_day ON daily_active(day);
CREATE INDEX IF NOT EXISTS idx_installs_country ON install_pings(country);
CREATE INDEX IF NOT EXISTS idx_installs_role ON install_pings(role_segment);
CREATE INDEX IF NOT EXISTS idx_crashes_ts ON crashes(ts);
CREATE INDEX IF NOT EXISTS idx_feedback_status ON feedback(status);
