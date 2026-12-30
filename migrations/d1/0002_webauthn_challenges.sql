CREATE TABLE webauthn_challenges (
  user_id TEXT PRIMARY KEY NOT NULL REFERENCES users (id),
  challenge TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('registration', 'authentication')),
  expires_at TEXT NOT NULL
);