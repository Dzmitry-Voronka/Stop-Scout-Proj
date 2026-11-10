// Run once per connection. IF NOT EXISTS makes it safe to run on every app start.
// WAL lets reads continue while a write is in progress.
// Foreign keys are off by default in SQLite, so they are switched on here; without it the
// "ON DELETE CASCADE" of favorites would silently do nothing.
export const SCHEMA_SQL = `
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY NOT NULL,
    username TEXT UNIQUE NOT NULL,
    passwordHash TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS stops (
    stopId INTEGER PRIMARY KEY NOT NULL,
    stopName TEXT NOT NULL,
    stopDesc TEXT,
    stopLat REAL NOT NULL,
    stopLon REAL NOT NULL
  );

  CREATE TABLE IF NOT EXISTS favorites (
    userId TEXT NOT NULL,
    stopId INTEGER NOT NULL,
    stopName TEXT NOT NULL,
    stopDesc TEXT,
    stopLat REAL NOT NULL,
    stopLon REAL NOT NULL,
    PRIMARY KEY (userId, stopId),
    FOREIGN KEY (userId) REFERENCES users (id) ON DELETE CASCADE
  );
`;
