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

export interface Migration {
  version: number;
  sql: string;
}

// The schema above is version 1: what the first app version created on the phones. SQLite reports
// version 0 for it, because nothing has been recorded yet. Every later change is a migration here,
// applied once, in order, when the database's version is lower than the migration's.
export const MIGRATIONS: Migration[] = [
  {
    version: 2,
    // Post number and vehicle type, so the many posts of one stop name can be told apart.
    // The cached stops lack this data, so the cache is emptied and the list downloads once more.
    // Favorites are kept: they only get empty new columns.
    sql: `
      ALTER TABLE stops ADD COLUMN stopCode TEXT;
      ALTER TABLE stops ADD COLUMN stopType TEXT;
      ALTER TABLE favorites ADD COLUMN stopCode TEXT;
      ALTER TABLE favorites ADD COLUMN stopType TEXT;
      DELETE FROM stops;
    `,
  },
  {
    version: 3,
    // The map asks for the stops inside a rectangle (a range on the latitude and on the longitude).
    // The index lets SQLite jump to that range instead of reading every stop. No data changes, so
    // the stop cache is kept.
    sql: `
      CREATE INDEX IF NOT EXISTS idx_stops_coords ON stops (stopLat, stopLon);
    `,
  },
];
