ALTER TABLE profiles ADD COLUMN tour INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE profiles ADD COLUMN discoveries INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE profiles ADD COLUMN clears INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE profiles ADD COLUMN drinks INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE profiles ADD COLUMN race_best INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE profiles ADD COLUMN race_splits TEXT NOT NULL DEFAULT '[]';
--> statement-breakpoint
ALTER TABLE messages ADD COLUMN action_batch INTEGER;
--> statement-breakpoint
CREATE UNIQUE INDEX messages_action_batch ON messages(player_id, action_batch) WHERE action_batch IS NOT NULL;
--> statement-breakpoint
CREATE TABLE orbit_finishes (
  player TEXT NOT NULL,
  run INTEGER NOT NULL,
  owner TEXT NOT NULL,
  game_bit INTEGER NOT NULL,
  race_ms INTEGER NOT NULL,
  splits TEXT NOT NULL,
  PRIMARY KEY(player, run)
);
--> statement-breakpoint
CREATE TRIGGER orbit_finish_credit AFTER INSERT ON orbit_finishes
BEGIN
  UPDATE profiles SET wins=wins+1,coins=coins+25,clears=clears|NEW.game_bit,
    race_splits=CASE WHEN NEW.race_ms>0 AND (race_best=0 OR NEW.race_ms<race_best) THEN NEW.splits ELSE race_splits END,
    race_best=CASE WHEN NEW.race_ms>0 AND (race_best=0 OR NEW.race_ms<race_best) THEN NEW.race_ms ELSE race_best END
  WHERE id=NEW.owner;
END;
--> statement-breakpoint
CREATE TABLE orbit_fish_catches (
  player TEXT NOT NULL,
  cast_at INTEGER NOT NULL,
  owner TEXT NOT NULL,
  species INTEGER NOT NULL,
  reward INTEGER NOT NULL,
  PRIMARY KEY(player, cast_at)
);
--> statement-breakpoint
CREATE TRIGGER orbit_fish_credit AFTER INSERT ON orbit_fish_catches
BEGIN
  UPDATE profiles SET coins=coins+NEW.reward,fish=fish|(1<<NEW.species) WHERE id=NEW.owner;
END;
--> statement-breakpoint
CREATE TRIGGER orbit_cafe_progress AFTER INSERT ON orbit_cafe_orders
BEGIN
  UPDATE profiles SET drinks=drinks|(1<<NEW.item) WHERE id=NEW.owner;
END;
--> statement-breakpoint
UPDATE profiles SET drinks=COALESCE((SELECT SUM(DISTINCT (1<<item)) FROM orbit_cafe_orders WHERE owner=profiles.id),0)
WHERE EXISTS (SELECT 1 FROM orbit_cafe_orders WHERE owner=profiles.id);
--> statement-breakpoint
CREATE INDEX presence_instance_mode ON presence(json_extract(state,'$.instance'),json_extract(state,'$.mode'),updated);
--> statement-breakpoint
CREATE INDEX presence_room_mode ON presence(room,json_extract(state,'$.mode'),updated) WHERE COALESCE(json_extract(state,'$.instance'),'')='';
--> statement-breakpoint
CREATE INDEX profiles_rank ON profiles(wins DESC,coins DESC) WHERE wins>0;
