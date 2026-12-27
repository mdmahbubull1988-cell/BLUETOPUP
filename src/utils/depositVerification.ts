export const DEFAULT_PHONE_LAST3_FEE = 2;

export interface ParsedPhoneLast3Code {
  isPhoneLast3: true;
  last3: string;
  fee: number;
  refCode: string;
}

export type ParsedDepositRef =
  | ParsedPhoneLast3Code
  | {
      isPhoneLast3: false;
    };

const PHONE_LAST3_REGEX = /^NUM-(\d{3})(?:-F(\d{1,3}))?-([A-Z0-9]{3,12})$/;

export function getEffectivePhoneLast3Fee(settings?: {
  phoneLast3Fee?: number;
}): number {
  const raw = settings?.phoneLast3Fee;
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return DEFAULT_PHONE_LAST3_FEE;
  }
  return Math.min(500, Math.max(0, Math.round(raw)));
}

export function buildPhoneLast3Code(last3: string, fee: number): string {
  const cleanDigits = last3.replace(/\D/g, '').slice(-3);
  const cleanFee = Math.min(500, Math.max(0, Math.round(fee || 0)));
  const randPart =
    Date.now().toString(36).slice(-3).toUpperCase() +
    Math.random().toString(36).slice(2, 5).toUpperCase();
  return `NUM-${cleanDigits}-F${cleanFee}-${randPart}`;
}

export function parsePhoneLast3Code(trxId: string): ParsedDepositRef {
  const clean = String(trxId || '').trim().toUpperCase();
  const match = PHONE_LAST3_REGEX.exec(clean);
  if (!match) {
    return { isPhoneLast3: false };
  }
  const fee = match[2] !== undefined ? Math.max(0, parseInt(match[2], 10) || 0) : 0;
  return {
    isPhoneLast3: true,
    last3: match[1],
    fee,
    refCode: match[3],
  };
}

export function formatDepositRefLabel(
  trxId: string,
  netAmount?: number
): string {
  const parsed = parsePhoneLast3Code(trxId);
  if (!parsed.isPhoneLast3) {
    return `TrxID: ${trxId}`;
  }
  const parts = [`শেষ ৩ ডিজিট: ${parsed.last3}`];
  if (parsed.fee > 0) {
    parts.push(`চার্জ ৳${parsed.fee}`);
  }
  if (typeof netAmount === 'number' && Number.isFinite(netAmount)) {
    parts.push(`পাঠানো ৳${netAmount + parsed.fee}`);
  }
  return parts.join(' · ');
}
