import { describe, expect, it } from 'vitest';
import { anySenderMatches, senderMatchesPattern } from './senderPattern';

describe('senderMatchesPattern', () => {
  it('matches wildcard domain', () => {
    expect(senderMatchesPattern('*@smbc-card.com', 'notice@smbc-card.com')).toBe(true);
    expect(senderMatchesPattern('*@smbc-card.com', 'notice@other.com')).toBe(false);
  });

  it('matches exact address', () => {
    expect(senderMatchesPattern('a@b.c', 'a@b.c')).toBe(true);
  });
});

describe('anySenderMatches', () => {
  it('returns true if any pattern matches', () => {
    expect(anySenderMatches(['*@a.com', '*@b.com'], 'x@b.com')).toBe(true);
  });
});