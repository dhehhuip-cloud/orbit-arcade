CREATE TABLE IF NOT EXISTS orbit_fling_blocks (
  owner TEXT NOT NULL,
  target TEXT NOT NULL,
  PRIMARY KEY(owner,target)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS orbit_fling_reports (
  reporter TEXT NOT NULL,
  target TEXT NOT NULL,
  scope TEXT NOT NULL,
  reason TEXT NOT NULL,
  created INTEGER NOT NULL,
  PRIMARY KEY(reporter,target)
);
