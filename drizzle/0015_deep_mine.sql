ALTER TABLE profiles ADD COLUMN mine_attuned INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE profiles ADD COLUMN mine_deep INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE profiles ADD COLUMN mine_tool INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
UPDATE profiles SET mine_tool=pickaxe;
