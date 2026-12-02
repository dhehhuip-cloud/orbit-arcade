CREATE TABLE orbit_accounts (
  username TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL UNIQUE REFERENCES profiles(id),
  salt TEXT NOT NULL,
  password_hash TEXT NOT NULL
);
--> statement-breakpoint
CREATE TABLE orbit_sessions (
  digest TEXT PRIMARY KEY,
  profile_id TEXT NOT NULL REFERENCES profiles(id)
);
--> statement-breakpoint
CREATE TABLE orbit_login_limits (
  bucket TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
