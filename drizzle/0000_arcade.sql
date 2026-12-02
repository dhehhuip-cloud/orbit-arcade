CREATE TABLE profiles (id TEXT PRIMARY KEY, name TEXT NOT NULL, wins INTEGER NOT NULL DEFAULT 0, coins INTEGER NOT NULL DEFAULT 0, color INTEGER NOT NULL DEFAULT 0);
--> statement-breakpoint
CREATE TABLE presence (id TEXT PRIMARY KEY, owner TEXT NOT NULL, room TEXT NOT NULL, state TEXT NOT NULL, updated INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX presence_room ON presence(room, updated);
--> statement-breakpoint
CREATE TABLE messages (seq INTEGER PRIMARY KEY AUTOINCREMENT, room TEXT NOT NULL, name TEXT NOT NULL, text TEXT NOT NULL, sent INTEGER NOT NULL);
--> statement-breakpoint
CREATE INDEX messages_room ON messages(room, seq);
--> statement-breakpoint
CREATE TABLE friends (owner TEXT NOT NULL, friend TEXT NOT NULL, PRIMARY KEY(owner,friend));
