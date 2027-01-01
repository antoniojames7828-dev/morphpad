CREATE TABLE users (
  id TEXT PRIMARY KEY,
  google_id TEXT UNIQUE,
  handle TEXT UNIQUE COLLATE NOCASE,
  name TEXT,
  photo TEXT,
  terms_version INTEGER,
  suspended INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires INTEGER NOT NULL
);
CREATE INDEX sessions_by_user ON sessions(user_id);

CREATE TABLE follows (
  follower TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  followed TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created INTEGER NOT NULL,
  PRIMARY KEY (follower, followed)
);
CREATE INDEX follows_by_followed ON follows(followed);

CREATE TABLE blocks (
  blocker TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created INTEGER NOT NULL,
  PRIMARY KEY (blocker, blocked)
);
CREATE INDEX blocks_by_blocked ON blocks(blocked);

-- `pair` is the two ids in order, so both people share one conversation.
CREATE TABLE messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pair TEXT NOT NULL,
  sender TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  created INTEGER NOT NULL
);
CREATE INDEX messages_by_pair ON messages(pair, id);
CREATE INDEX messages_by_sender ON messages(sender);
CREATE INDEX messages_by_recipient ON messages(recipient);

-- One row for each person's side of a conversation: what the chat list shows.
CREATE TABLE chats (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  other_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  last_text TEXT NOT NULL,
  last_mine INTEGER NOT NULL,
  unread INTEGER NOT NULL DEFAULT 0,
  updated INTEGER NOT NULL,
  PRIMARY KEY (user_id, other_id)
);
CREATE INDEX chats_by_time ON chats(user_id, updated);

CREATE TABLE notices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  actor TEXT REFERENCES users(id) ON DELETE CASCADE,
  room_id TEXT,
  seen INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL
);
CREATE INDEX notices_by_user ON notices(user_id, id);

-- News from MorphPad, the same for everyone.
CREATE TABLE news (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  text TEXT NOT NULL,
  created INTEGER NOT NULL
);

CREATE TABLE rooms (
  id TEXT PRIMARY KEY,
  host TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game TEXT NOT NULL,
  title TEXT NOT NULL,
  max_players INTEGER NOT NULL,
  viewers INTEGER NOT NULL DEFAULT 0,
  likes INTEGER NOT NULL DEFAULT 0,
  started INTEGER NOT NULL,
  ended INTEGER
);
CREATE INDEX rooms_live ON rooms(ended, viewers);
CREATE INDEX rooms_by_host ON rooms(host);

-- Kept after an account is deleted, so a report cannot be escaped that way.
CREATE TABLE reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reporter TEXT,
  kind TEXT NOT NULL,
  person TEXT,
  room_id TEXT,
  quote TEXT,
  reason TEXT NOT NULL,
  created INTEGER NOT NULL,
  handled TEXT
);
CREATE INDEX reports_open ON reports(handled, id);
