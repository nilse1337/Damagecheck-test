-- D1 database "damagecheck-users": run this once in the D1 console (Cloudflare → Storage & Databases → D1 → damagecheck-users → Console)
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT, avatar TEXT, data TEXT, updated INTEGER DEFAULT 0, created INTEGER);
CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, user TEXT NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user);
-- made automatically by the Worker (no need to run): bans, reports (scanner reports per Discord user, written by the debug relay), audit (admin log)
CREATE TABLE IF NOT EXISTS bans (id TEXT PRIMARY KEY, name TEXT, reason TEXT, t INTEGER);
CREATE TABLE IF NOT EXISTS reports (id TEXT PRIMARY KEY, user TEXT, name TEXT, kind TEXT, slot TEXT, item TEXT, reason TEXT, note TEXT, t INTEGER);
CREATE INDEX IF NOT EXISTS reports_user ON reports(user);
CREATE TABLE IF NOT EXISTS admins (id TEXT PRIMARY KEY, name TEXT, by TEXT, t INTEGER);
CREATE TABLE IF NOT EXISTS audit (t INTEGER, admin TEXT, action TEXT, target TEXT, detail TEXT);
CREATE TABLE IF NOT EXISTS online (id TEXT PRIMARY KEY, t INTEGER);   -- "N online" under the logo: random browser id + last seen
