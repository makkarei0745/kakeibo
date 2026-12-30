-- 履歴・分析のフィルタ用（論理削除を除く取引）
CREATE INDEX IF NOT EXISTS idx_transactions_user_type_date ON transactions (
  user_id,
  type,
  transaction_date DESC
)
WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_transactions_user_category ON transactions (user_id, category_id)
WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_transactions_user_source ON transactions (user_id, source)
WHERE deleted_at IS NULL;