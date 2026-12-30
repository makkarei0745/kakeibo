import { describe, expect, it } from 'vitest';
import { parseCardMailBody } from './index';

const sample = `
三井住友カードご利用のお知らせ
利用日時：2026/12/16 18:30
利用先：スターバックス
利用金額：580円
`;

describe('parseCardMailBody', () => {
  it('parses SMBC sample', () => {
    const p = parseCardMailBody('smbc', sample);
    expect(p?.amountYen).toBe(580);
    expect(p?.merchant).toBe('スターバックス');
    expect(p?.transactionDate).toBe('2026-12-16');
  });
});