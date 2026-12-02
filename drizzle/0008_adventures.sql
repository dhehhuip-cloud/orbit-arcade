CREATE TABLE orbit_friend_requests(sender TEXT NOT NULL,receiver TEXT NOT NULL,created INTEGER NOT NULL,PRIMARY KEY(sender,receiver));
--> statement-breakpoint
CREATE INDEX orbit_friend_inbox ON orbit_friend_requests(receiver,created);
--> statement-breakpoint
ALTER TABLE profiles ADD COLUMN pickaxe INTEGER NOT NULL DEFAULT 1;
--> statement-breakpoint
ALTER TABLE profiles ADD COLUMN egg_haul INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE profiles ADD COLUMN hatch_rig INTEGER NOT NULL DEFAULT 1;
--> statement-breakpoint
CREATE TABLE orbit_veins(scope TEXT NOT NULL,slot INTEGER NOT NULL,tier INTEGER NOT NULL,hp INTEGER NOT NULL,reward INTEGER NOT NULL,
  cycle INTEGER NOT NULL DEFAULT 1,ready INTEGER NOT NULL DEFAULT 0,miner TEXT,PRIMARY KEY(scope,slot));
--> statement-breakpoint
CREATE TRIGGER orbit_vein_credit AFTER UPDATE OF hp ON orbit_veins WHEN OLD.hp>0 AND NEW.hp=0 AND NEW.miner IS NOT NULL BEGIN
  UPDATE profiles SET coins=coins+NEW.reward WHERE id=NEW.miner;
END;
--> statement-breakpoint
ALTER TABLE pulse_players ADD COLUMN round_no INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE pulse_rounds ADD COLUMN round_no INTEGER NOT NULL DEFAULT 1;
--> statement-breakpoint
ALTER TABLE pulse_rounds ADD COLUMN wins_blue INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE pulse_rounds ADD COLUMN wins_red INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE pulse_rounds ADD COLUMN next_at INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE profiles ADD COLUMN hatch_bonus INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TABLE orbit_hatches(owner TEXT NOT NULL,run INTEGER NOT NULL,slot INTEGER NOT NULL,pay INTEGER NOT NULL,PRIMARY KEY(owner,run,slot));
--> statement-breakpoint
CREATE TRIGGER orbit_credit_hatch AFTER INSERT ON orbit_hatches BEGIN
  UPDATE profiles SET egg_collection=egg_collection|(1<<NEW.slot),egg_haul=egg_haul+1,coins=coins+NEW.pay WHERE id=NEW.owner;
END;
--> statement-breakpoint
CREATE INDEX orbit_veins_ready ON orbit_veins(scope,ready);
--> statement-breakpoint
CREATE TABLE orbit_egg_drops(scope TEXT NOT NULL,id TEXT NOT NULL,slot INTEGER NOT NULL,x REAL NOT NULL,z REAL NOT NULL,expires INTEGER NOT NULL,PRIMARY KEY(scope,id));
--> statement-breakpoint
CREATE INDEX orbit_egg_drop_expiry ON orbit_egg_drops(scope,expires);
