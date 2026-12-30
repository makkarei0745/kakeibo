/** 差出人照合用（`*@example.com` 形式のみサポート） */
export function senderMatchesPattern(pattern: string, senderEmail: string): boolean {
  const sender = senderEmail.toLowerCase().trim();
  const pat = pattern.toLowerCase().trim();
  if (!sender || !pat) return false;
  if (pat.startsWith('*@')) {
    const domain = pat.slice(1);
    return sender.endsWith(domain) || sender === domain.slice(1);
  }
  return sender === pat;
}

export function anySenderMatches(patterns: string[], senderEmail: string): boolean {
  return patterns.some((p) => senderMatchesPattern(p, senderEmail));
}