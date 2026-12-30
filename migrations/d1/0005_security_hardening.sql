CREATE TABLE auth_rate_buckets (
  bucket_key TEXT NOT NULL,
  minute_bucket TEXT NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (bucket_key, minute_bucket)
);

CREATE UNIQUE INDEX idx_ingestion_tokens_hash ON ingestion_tokens (token_hash);