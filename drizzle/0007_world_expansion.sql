ALTER TABLE profiles ADD COLUMN friend_code TEXT;
--> statement-breakpoint
UPDATE profiles SET friend_code=upper(hex(randomblob(6))) WHERE friend_code IS NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX profile_friend_code ON profiles(friend_code);
--> statement-breakpoint
CREATE INDEX profile_search_name ON profiles(name COLLATE NOCASE);
--> statement-breakpoint
ALTER TABLE profiles ADD COLUMN teleporter INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE profiles ADD COLUMN pet INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE profiles ADD COLUMN story INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE profiles ADD COLUMN town_goods INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TABLE ore_claims(owner TEXT NOT NULL, day INTEGER NOT NULL, vein INTEGER NOT NULL,pay INTEGER NOT NULL,PRIMARY KEY(owner,day,vein));
--> statement-breakpoint
CREATE TRIGGER credit_ore AFTER INSERT ON ore_claims BEGIN
 UPDATE profiles SET coins=coins+NEW.pay WHERE id=NEW.owner;
END;
--> statement-breakpoint
CREATE TABLE play_feedback(owner TEXT PRIMARY KEY, stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5),category TEXT NOT NULL,updated INTEGER NOT NULL);
--> statement-breakpoint
ALTER TABLE orbit_parties ADD COLUMN arena_size INTEGER NOT NULL DEFAULT 5;
--> statement-breakpoint
CREATE TABLE pulse_players(id TEXT PRIMARY KEY, match_id TEXT NOT NULL,team INTEGER NOT NULL, hp INTEGER NOT NULL DEFAULT 100,
  score INTEGER NOT NULL DEFAULT 0, life INTEGER NOT NULL DEFAULT 1,respawn INTEGER NOT NULL DEFAULT 0,attacker TEXT,updated INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX pulse_match ON pulse_players(match_id,updated);
--> statement-breakpoint
CREATE TRIGGER pulse_score AFTER UPDATE OF hp ON pulse_players WHEN OLD.hp>0 AND NEW.hp=0 AND NEW.attacker IS NOT NULL BEGIN
 UPDATE pulse_players SET score=score+1 WHERE id=NEW.attacker AND match_id=NEW.match_id;
END;
--> statement-breakpoint
CREATE TABLE pulse_rounds(match_id TEXT PRIMARY KEY, started INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE pulse_queue(size INTEGER PRIMARY KEY, token TEXT NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
ALTER TABLE profiles ADD COLUMN egg_collection INTEGER NOT NULL DEFAULT 0;
