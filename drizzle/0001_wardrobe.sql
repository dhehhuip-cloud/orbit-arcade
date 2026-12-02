ALTER TABLE profiles ADD COLUMN owned INTEGER NOT NULL DEFAULT 1;
--> statement-breakpoint
UPDATE profiles SET owned = 1 | (1 << color);
