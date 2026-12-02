ALTER TABLE profiles ADD COLUMN postcards INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE profiles ADD COLUMN wind_badges INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE profiles ADD COLUMN wind_bests TEXT NOT NULL DEFAULT '[0,0,0,0,0,0]';
