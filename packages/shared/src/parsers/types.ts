export type CardProvider = 'smbc' | 'jal' | 'paypay';

export type ParsedCardNotification = {
  amountYen: number;
  merchant: string | null;
  usedAt: string | null;
  transactionDate: string | null;
};