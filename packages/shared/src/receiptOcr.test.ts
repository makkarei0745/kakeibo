import { describe, expect, it } from 'vitest';
import { guessMerchantFromReceiptOcr } from './receiptOcr';

describe('guessMerchantFromReceiptOcr', () => {
  it('picks store-like first line', () => {
    const text = `イオンスタイル仙台
    
合計 1,580円`;
    expect(guessMerchantFromReceiptOcr(text)).toBe('イオンスタイル仙台');
  });
});