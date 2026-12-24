-- Telmo Partilhas Rallycross — schema novo e independente.
-- Executar apenas na nova D1 `telmo-partilhas-rx-db`.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS drivers (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  phone TEXT NOT NULL DEFAULT '',
  car_number TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Super Nacional',
  team TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  password_iterations INTEGER NOT NULL DEFAULT 210000,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS driver_sessions (
  id TEXT PRIMARY KEY,
  driver_id TEXT NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  championship TEXT NOT NULL DEFAULT 'Campeonato Nacional de Rallycross',
  venue TEXT NOT NULL DEFAULT '',
  circuit TEXT NOT NULL DEFAULT '',
  region TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT 'Portugal',
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'upcoming' CHECK(status IN ('upcoming','live','completed','cancelled')),
  description TEXT NOT NULL DEFAULT '',
  cover_media_id TEXT,
  published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS event_entries (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  driver_id TEXT NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
  car_number TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  transponder_code TEXT NOT NULL DEFAULT '' COLLATE NOCASE,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK(status IN ('confirmed','withdrawn','excluded')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(event_id, driver_id),
  UNIQUE(event_id, transponder_code)
);

CREATE TABLE IF NOT EXISTS race_sessions (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  session_type TEXT NOT NULL DEFAULT 'race' CHECK(session_type IN ('practice','qualifying','heat','semi_final','final','race')),
  classification_mode TEXT NOT NULL DEFAULT 'laps_time' CHECK(classification_mode IN ('laps_time','best_lap')),
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled','live','finished','cancelled')),
  scheduled_at TEXT NOT NULL DEFAULT '',
  started_at TEXT,
  finished_at TEXT,
  minimum_lap_ms INTEGER NOT NULL DEFAULT 8000,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS laps (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES race_sessions(id) ON DELETE CASCADE,
  entry_id TEXT NOT NULL REFERENCES event_entries(id) ON DELETE CASCADE,
  lap_number INTEGER NOT NULL,
  lap_time_ms INTEGER NOT NULL,
  passed_at TEXT NOT NULL,
  source TEXT NOT NULL DEFAULT 'manual' CHECK(source IN ('manual','transponder')),
  valid INTEGER NOT NULL DEFAULT 1,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(session_id, entry_id, lap_number)
);

CREATE TABLE IF NOT EXISTS timing_state (
  session_id TEXT NOT NULL REFERENCES race_sessions(id) ON DELETE CASCADE,
  entry_id TEXT NOT NULL REFERENCES event_entries(id) ON DELETE CASCADE,
  last_pass_at TEXT NOT NULL,
  lap_number INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(session_id, entry_id)
);

CREATE TABLE IF NOT EXISTS timing_ingest_log (
  id TEXT PRIMARY KEY,
  source_id TEXT NOT NULL UNIQUE,
  session_id TEXT NOT NULL,
  transponder_code TEXT NOT NULL,
  received_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  result TEXT NOT NULL DEFAULT 'accepted'
);

CREATE TABLE IF NOT EXISTS media (
  id TEXT PRIMARY KEY,
  object_key TEXT NOT NULL UNIQUE,
  filename TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  title TEXT NOT NULL DEFAULT '',
  caption TEXT NOT NULL DEFAULT '',
  event_id TEXT REFERENCES events(id) ON DELETE SET NULL,
  driver_id TEXT REFERENCES drivers(id) ON DELETE SET NULL,
  is_public INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  entity TEXT NOT NULL,
  entity_id TEXT,
  details TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_driver_sessions_lookup ON driver_sessions(token_hash, expires_at);
CREATE INDEX IF NOT EXISTS idx_events_public_date ON events(published, start_date DESC);
CREATE INDEX IF NOT EXISTS idx_entries_event ON event_entries(event_id, status);
CREATE INDEX IF NOT EXISTS idx_entries_transponder ON event_entries(transponder_code);
CREATE INDEX IF NOT EXISTS idx_sessions_event_status ON race_sessions(event_id, status, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_laps_session_entry ON laps(session_id, entry_id, lap_number);
CREATE INDEX IF NOT EXISTS idx_laps_passed_at ON laps(session_id, passed_at);
CREATE INDEX IF NOT EXISTS idx_media_public_date ON media(is_public, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at DESC);
