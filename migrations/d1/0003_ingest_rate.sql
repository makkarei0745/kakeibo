CREATE TABLE ingest_rate_buckets (
  token_hash TEXT NOT NULL,
  minute_bucket TEXT NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (token_hash, minute_bucket)
);