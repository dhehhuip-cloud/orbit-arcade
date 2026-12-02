CREATE TABLE orbit_cafe_orders (
  owner TEXT NOT NULL,
  receipt TEXT NOT NULL,
  item INTEGER NOT NULL,
  price INTEGER NOT NULL CHECK(price>0),
  placed INTEGER NOT NULL,
  PRIMARY KEY(owner,receipt)
);
--> statement-breakpoint
CREATE TRIGGER orbit_cafe_charge AFTER INSERT ON orbit_cafe_orders
BEGIN
  UPDATE profiles SET coins=coins-NEW.price WHERE id=NEW.owner;
END;
--> statement-breakpoint
CREATE TABLE orbit_high_fives (
  first TEXT NOT NULL,
  second TEXT NOT NULL,
  scope TEXT NOT NULL,
  started INTEGER NOT NULL,
  PRIMARY KEY(first,second)
);
--> statement-breakpoint
CREATE INDEX orbit_high_fives_scope ON orbit_high_fives(scope,started);
