import { describe, expect, it } from 'vitest';
import { cardNotificationDedupPayload, shortcutDedupPayload } from './ingestDedup';

describe('ingest dedup payloads', () => {
  it('builds stable shortcut payload', () => {
    expect(shortcutDedupPayload('user-1', 'req-abc')).toBe('shortcut:user-1:req-abc');
  });

  it('builds stable card payload with empty merchant', () => {
    expect(cardNotificationDedupPayload('smbc', '2026-12-16', 580, null)).toBe(
      'smbc:2026-12-16:580:',
    );
    expect(cardNotificationDedupPayload('smbc', '2026-12-16', 580, '店舗')).toBe(
      'smbc:2026-12-16:580:店舗',
    );
  });
});