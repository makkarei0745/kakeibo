import type { ParsedCardNotification } from './types';
import { extractLineValue, parseJapaneseDate, parseYenAmount } from './utils';

export function parsePaypayMailBody(body: string): ParsedCardNotification | null {
  const amountLine =
    extractLineValue(body, ['利用金額', '決済金額', '金額']) ?? body;
  const amountYen = parseYenAmount(amountLine);
  if (!amountYen) return null;

  const merchant = extractLineValue(body, ['利用先', '店舗名', 'ご利用先']) ?? null;

  const dateLine = extractLineValue(body, ['利用日時', '利用日', '決済日時']) ?? body;
  const transactionDate = parseJapaneseDate(dateLine);

  return {
    amountYen,
    merchant,
    usedAt: null,
    transactionDate,
  };
}