-- D1 database "damagecheck-users": run this once in the D1 console (Cloudflare → Storage & Databases → D1 → damagecheck-users → Console)
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT, avatar TEXT, data TEXT, updated INTEGER DEFAULT 0, created INTEGER);
CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, user TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user);
