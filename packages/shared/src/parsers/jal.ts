import type { ParsedCardNotification } from './types';
import { extractLineValue, parseJapaneseDate, parseYenAmount } from './utils';

export function parseJalMailBody(body: string): ParsedCardNotification | null {
  const amountLine =
    extractLineValue(body, ['ご利用金額', '利用金額', '金額']) ?? body;
  const amountYen = parseYenAmount(amountLine);
  if (!amountYen) return null;

  const merchant =
    extractLineValue(body, ['ご利用店名', '利用店舗', 'ご利用先', '利用先']) ?? null;

  const dateLine = extractLineValue(body, ['ご利用日', '利用日', '利用日時']) ?? body;
  const transactionDate = parseJapaneseDate(dateLine);

  return {
    amountYen,
    merchant,
    usedAt: null,
    transactionDate,
  };
}