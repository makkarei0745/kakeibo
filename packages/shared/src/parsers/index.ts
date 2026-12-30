import { parseJalMailBody } from './jal';
import { parsePaypayMailBody } from './paypay';
import { parseSmbcMailBody } from './smbc';
import type { CardProvider, ParsedCardNotification } from './types';

export type { CardProvider, ParsedCardNotification };

export function parseCardMailBody(
  provider: CardProvider,
  body: string,
): ParsedCardNotification | null {
  switch (provider) {
    case 'smbc':
      return parseSmbcMailBody(body);
    case 'jal':
      return parseJalMailBody(body);
    case 'paypay':
      return parsePaypayMailBody(body);
    default:
      return null;
  }
}