-- users & sessions
CREATE TABLE users (
  id TEXT PRIMARY KEY NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  display_name TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users (id),
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX idx_sessions_user_id ON sessions (user_id);
CREATE INDEX idx_sessions_expires_at ON sessions (expires_at);

CREATE TABLE webauthn_credentials (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users (id),
  credential_id TEXT NOT NULL UNIQUE,
  public_key TEXT NOT NULL,
  counter INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE INDEX idx_webauthn_user_id ON webauthn_credentials (user_id);

CREATE TABLE categories (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users (id),
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('expense', 'income')),
  icon TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_fixed_cost_candidate INTEGER NOT NULL DEFAULT 0,
  deleted_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_categories_user ON categories (user_id, kind);

CREATE TABLE payment_methods (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users (id),
  name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (
    kind IN ('cash', 'card', 'bank_transfer', 'e_money', 'other')
  ),
  excludes_double_count INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  deleted_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_payment_methods_user ON payment_methods (user_id);

CREATE TABLE transactions (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users (id),
  type TEXT NOT NULL CHECK (type IN ('expense', 'income', 'transfer')),
  amount_yen INTEGER NOT NULL CHECK (amount_yen > 0),
  transaction_date TEXT NOT NULL,
  category_id TEXT REFERENCES categories (id),
  merchant TEXT,
  payment_method_id TEXT REFERENCES payment_methods (id),
  memo TEXT,
  source TEXT NOT NULL DEFAULT 'manual',
  confirmation_status TEXT NOT NULL DEFAULT 'confirmed',
  dedup_key TEXT,
  card_provider TEXT,
  notification_received_at TEXT,
  linked_transaction_id TEXT,
  recurring_expense_id TEXT,
  deleted_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX idx_transactions_dedup ON transactions (user_id, dedup_key)
WHERE dedup_key IS NOT NULL;

CREATE INDEX idx_transactions_user_date ON transactions (
  user_id,
  transaction_date DESC
);

CREATE TABLE budgets (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users (id),
  category_id TEXT NOT NULL REFERENCES categories (id),
  year_month TEXT NOT NULL,
  amount_yen INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, category_id, year_month)
);

CREATE TABLE recurring_expenses (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users (id),
  name TEXT NOT NULL,
  amount_yen INTEGER NOT NULL,
  category_id TEXT NOT NULL REFERENCES categories (id),
  payment_method_id TEXT REFERENCES payment_methods (id),
  billing_day INTEGER NOT NULL,
  interval_unit TEXT NOT NULL CHECK (interval_unit IN ('month', 'year')),
  interval_count INTEGER NOT NULL DEFAULT 1,
  start_date TEXT NOT NULL,
  end_date TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE recurring_expense_occurrences (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users (id),
  recurring_expense_id TEXT NOT NULL REFERENCES recurring_expenses (id),
  accrual_month TEXT NOT NULL,
  scheduled_date TEXT NOT NULL,
  transaction_id TEXT REFERENCES transactions (id),
  amount_yen INTEGER NOT NULL,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (user_id, recurring_expense_id, accrual_month)
);

CREATE TABLE ingestion_tokens (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users (id),
  name TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  scopes TEXT NOT NULL,
  last_used_at TEXT,
  revoked_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE notification_sources (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users (id),
  provider TEXT NOT NULL,
  sender_pattern TEXT NOT NULL,
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE merchant_category_rules (
  id TEXT PRIMARY KEY NOT NULL,
  user_id TEXT NOT NULL REFERENCES users (id),
  merchant_pattern TEXT NOT NULL,
  category_id TEXT NOT NULL REFERENCES categories (id),
  hit_count INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, merchant_pattern)
);

CREATE TABLE user_settings (
  user_id TEXT PRIMARY KEY NOT NULL REFERENCES users (id),
  timezone TEXT NOT NULL DEFAULT 'Asia/Tokyo',
  week_start INTEGER NOT NULL DEFAULT 0,
  default_payment_method_id TEXT,
  analysis_prefs TEXT,
  updated_at TEXT NOT NULL
);