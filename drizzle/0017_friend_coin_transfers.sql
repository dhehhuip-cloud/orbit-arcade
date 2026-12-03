CREATE TABLE orbit_coin_transfers (
  sender TEXT NOT NULL,
  receipt TEXT NOT NULL,
  receiver TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK(amount>0),
  treasury INTEGER NOT NULL DEFAULT 0 CHECK(treasury IN (0,1)),
  created INTEGER NOT NULL,
  PRIMARY KEY(sender,receipt)
);
--> statement-breakpoint
CREATE INDEX orbit_coin_transfers_inbox ON orbit_coin_transfers(receiver,created);
--> statement-breakpoint
CREATE TRIGGER orbit_credit_friend_transfer AFTER INSERT ON orbit_coin_transfers BEGIN
  UPDATE profiles SET coins=coins-NEW.amount WHERE id=NEW.sender AND NEW.treasury=0;
  UPDATE profiles SET coins=coins+NEW.amount WHERE id=NEW.receiver;
END;
