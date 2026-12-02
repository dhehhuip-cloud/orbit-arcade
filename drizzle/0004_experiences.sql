ALTER TABLE profiles ADD COLUMN vehicles INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE profiles ADD COLUMN fish INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
ALTER TABLE profiles ADD COLUMN house INTEGER NOT NULL DEFAULT 0;
--> statement-breakpoint
CREATE TABLE orbit_parties (
  id TEXT PRIMARY KEY,
  leader TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'hub',
  revision INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE orbit_party_members (
  account TEXT PRIMARY KEY,
  party TEXT NOT NULL REFERENCES orbit_parties(id)
);
--> statement-breakpoint
CREATE INDEX orbit_party_members_party ON orbit_party_members(party);
--> statement-breakpoint
CREATE TABLE orbit_party_invites (
  guest TEXT NOT NULL,
  party TEXT NOT NULL REFERENCES orbit_parties(id),
  expires INTEGER NOT NULL,
  PRIMARY KEY(guest,party)
);
--> statement-breakpoint
CREATE INDEX presence_world_instance ON presence(json_extract(state,'$.instance'),updated);
