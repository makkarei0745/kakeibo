import type { ParsedCardNotification } from './types';
import { extractLineValue, parseJapaneseDate, parseYenAmount } from './utils';

export function parseSmbcMailBody(body: string): ParsedCardNotification | null {
  const amountLine =
    extractLineValue(body, ['利用金額', 'ご利用金額', '金額']) ?? body;
  const amountYen = parseYenAmount(amountLine);
  if (!amountYen) return null;

  const merchant =
    extractLineValue(body, ['利用先', 'ご利用先', '利用店舗', 'ご利用店舗']) ?? null;

  const dateLine =
    extractLineValue(body, ['利用日', '利用日時', 'ご利用日時', 'ご利用日']) ?? body;
  const transactionDate = parseJapaneseDate(dateLine);

  return {
    amountYen,
    merchant,
    usedAt: null,
    transactionDate,
  };
}