CREATE TABLE IF NOT EXISTS orbit_fling_rooms (
  scope TEXT PRIMARY KEY,
  revision INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  state TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS orbit_fling_rooms_updated ON orbit_fling_rooms(updated);
