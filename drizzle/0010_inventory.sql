CREATE TABLE orbit_bag (
  owner TEXT NOT NULL,
  slot INTEGER NOT NULL CHECK(slot BETWEEN 0 AND 9),
  item INTEGER NOT NULL,
  quantity INTEGER NOT NULL CHECK(quantity BETWEEN 0 AND 99),
  PRIMARY KEY(owner,slot),
  UNIQUE(owner,item)
);
--> statement-breakpoint
CREATE TRIGGER orbit_order_inventory AFTER INSERT ON orbit_cafe_orders
BEGIN
  INSERT INTO orbit_bag(owner,slot,item,quantity)
  SELECT NEW.owner,COALESCE(
    (SELECT slot FROM orbit_bag WHERE owner=NEW.owner AND item=NEW.item),
    (SELECT MIN(d.value) FROM json_each('[0,1,2,3,4,5,6,7,8,9]') d
      WHERE NOT EXISTS(SELECT 1 FROM orbit_bag b WHERE b.owner=NEW.owner AND b.slot=d.value))
    ),NEW.item,1
  WHERE TRUE ON CONFLICT(owner,item) DO UPDATE SET quantity=quantity+1;
END;
--> statement-breakpoint
INSERT INTO orbit_bag(owner,slot,item,quantity)
SELECT owner,item,item,MIN(COUNT(*),99) FROM orbit_cafe_orders WHERE item BETWEEN 0 AND 2 GROUP BY owner,item;
--> statement-breakpoint
INSERT INTO orbit_bag(owner,slot,item,quantity)
SELECT id,3,3,1 FROM profiles WHERE (town_goods & 1)<>0;
--> statement-breakpoint
INSERT INTO orbit_bag(owner,slot,item,quantity)
SELECT id,4,4,1 FROM profiles WHERE (town_goods & 2)<>0;
--> statement-breakpoint
CREATE TABLE orbit_item_uses (
  owner TEXT NOT NULL,
  receipt TEXT NOT NULL,
  slot INTEGER NOT NULL,
  item INTEGER NOT NULL,
  PRIMARY KEY(owner,receipt)
);
--> statement-breakpoint
CREATE TRIGGER orbit_use_inventory AFTER INSERT ON orbit_item_uses
BEGIN
  UPDATE orbit_bag SET quantity=quantity-1 WHERE owner=NEW.owner AND slot=NEW.slot AND item=NEW.item AND quantity>0;
  DELETE FROM orbit_bag WHERE owner=NEW.owner AND slot=NEW.slot AND quantity=0;
END;
