/** レシート OCR テキストから店舗名らしき行を推定（ヒューリスティック） */
export function guessMerchantFromReceiptOcr(text: string): string | null {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  for (const line of lines.slice(0, 8)) {
    if (line.length < 2 || line.length > 40) continue;
    if (/^\d+([.,]\d+)?$/.test(line)) continue;
    if (/合計|小計|消費税|領収|レシート|ありがとう/i.test(line)) continue;
    if (/^\d{4}[年\/-]\d{1,2}/.test(line)) continue;
    return line;
  }
  return null;
}