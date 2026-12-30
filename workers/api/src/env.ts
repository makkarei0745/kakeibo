export type Env = {
  DB: D1Database;
  SESSION_SECRET: string;
  WEBAUTHN_RP_ID?: string;
  WEBAUTHN_ORIGIN?: string;
  WEBAUTHN_RP_NAME?: string;
  /** カンマ区切り。未設定時は WEBAUTHN_ORIGIN または localhost のみ */
  ALLOWED_ORIGINS?: string;
  /** `true` のとき新規登録 API を拒否 */
  REGISTRATION_DISABLED?: string;
  /** テスト用。ingest 分あたり上限（未設定時 60） */
  INGEST_MAX_PER_MINUTE?: string;
};