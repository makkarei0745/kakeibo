export function parseYenAmount(text: string): number | null {
  const m = text.match(/([0-9]{1,3}(?:,[0-9]{3})*|[0-9]+)\s*円/);
  if (!m) return null;
  return Number(m[1].replace(/,/g, ''));
}

/** 2026/12/16 or 2026-12-16 or 2026年12月16日 → YYYY-MM-DD */
export function parseJapaneseDate(text: string): string | null {
  const slash = text.match(/(20\d{2})[/.年](\d{1,2})[/.月](\d{1,2})/);
  if (slash) {
    const y = slash[1];
    const mo = slash[2].padStart(2, '0');
    const d = slash[3].padStart(2, '0');
    return `${y}-${mo}-${d}`;
  }
  return null;
}

export function extractLineValue(body: string, labels: string[]): string | null {
  for (const label of labels) {
    const re = new RegExp(`${label}\\s*[:：]?\\s*(.+)`, 'i');
    const m = body.match(re);
    if (m?.[1]) return m[1].trim().split(/\r?\n/)[0].trim();
  }
  return null;
}