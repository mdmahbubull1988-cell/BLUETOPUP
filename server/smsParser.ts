export type SmsPaymentMethod = 'bKash' | 'Nagad' | 'Rocket';

export type ParsedSmsSuccess = {
  ok: true;
  method: SmsPaymentMethod;
  trxId: string;
  amount: number;
  senderNumber: string;
  rawText: string;
  receivedAtIso: string;
  receivedAtMs: number;
  docId: string;
};

export type ParsedSmsIgnored = {
  ok: false;
  method: SmsPaymentMethod | 'unknown';
  senderNumber: string;
  rawText: string;
  receivedAtIso: string;
  receivedAtMs: number;
  reason: string;
};

export type ParsedSmsResult = ParsedSmsSuccess | ParsedSmsIgnored;

const BANGLA_DIGIT_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function convertBanglaDigits(input: string): string {
  return input.replace(/[০-৯]/g, (ch) => BANGLA_DIGIT_MAP[ch] ?? ch);
}

export function normalizeTrxId(raw: string): string {
  return convertBanglaDigits(raw).trim().toUpperCase();
}

export function normalizeMethodName(raw: string): SmsPaymentMethod | null {
  const lower = raw.trim().toLowerCase();
  if (!lower) return null;
  if (lower.includes('bkash')) return 'bKash';
  if (lower.includes('nagad')) return 'Nagad';
  if (lower.includes('rocket') || lower.includes('16216')) return 'Rocket';
  return null;
}

export function makeSmsDocId(method: SmsPaymentMethod, trxId: string): string {
  return `${method.toUpperCase()}_${normalizeTrxId(trxId)}`;
}

export function extractSenderNumber(text: string): string {
  const normalized = convertBanglaDigits(text);
  const match = normalized.match(/(?:from|sender)\s*[:\-]?\s*(?:\+?88)?(01[3-9]\d{8})\b/i);
  if (match && match[1]) {
    return match[1];
  }
  const fallback = normalized.match(/\b(?:\+?88)?(01[3-9]\d{8})\b/);
  return fallback && fallback[1] ? fallback[1] : '';
}

function parseReceivedTimestamp(receivedAt?: string | number | Date): {
  iso: string;
  ms: number;
} {
  if (receivedAt instanceof Date && Number.isFinite(receivedAt.getTime())) {
    return { iso: receivedAt.toISOString(), ms: receivedAt.getTime() };
  }
  if (typeof receivedAt === 'number' && Number.isFinite(receivedAt) && receivedAt > 0) {
    const ms = receivedAt < 1e12 ? receivedAt * 1000 : receivedAt;
    return { iso: new Date(ms).toISOString(), ms };
  }
  if (typeof receivedAt === 'string' && receivedAt.trim().length > 0) {
    const trimmed = receivedAt.trim();
    const numeric = Number(trimmed);
    if (Number.isFinite(numeric) && numeric > 0) {
      const ms = numeric < 1e12 ? numeric * 1000 : numeric;
      return { iso: new Date(ms).toISOString(), ms };
    }
    const parsedMs = Date.parse(trimmed);
    if (Number.isFinite(parsedMs) && parsedMs > 0) {
      return { iso: new Date(parsedMs).toISOString(), ms: parsedMs };
    }
  }
  const now = Date.now();
  return { iso: new Date(now).toISOString(), ms: now };
}

function extractAmount(normalizedText: string): number | null {
  // Prefer amounts directly associated with received/amount keywords and avoid Fee/Charge/Balance
  const preferredPatterns = [
    /(?:amount|received|credited|cash[\s\-]?in)\s*[:\-]?\s*(?:tk\.?|bdt|৳)\s*([\d,]+(?:\.\d{1,2})?)/i,
    /(?:tk\.?|bdt|৳)\s*([\d,]+(?:\.\d{1,2})?)\s*(?:received|credited|cash[\s\-]?in)/i,
  ];

  for (const pattern of preferredPatterns) {
    const match = normalizedText.match(pattern);
    if (match && match[1]) {
      const value = Number(match[1].replace(/,/g, ''));
      if (Number.isFinite(value) && value > 0 && value <= 10_000_000) {
        return Math.round(value * 100) / 100;
      }
    }
  }

  // Fallback: scan all currency occurrences and skip those preceded by Fee/Charge/Comm/Balance
  const globalCurrency = /(?:tk\.?|bdt|৳)\s*([\d,]+(?:\.\d{1,2})?)/gi;
  let match: RegExpExecArray | null;
  while ((match = globalCurrency.exec(normalizedText)) !== null) {
    const rawNum = match[1];
    if (!rawNum) continue;
    const prefix = normalizedText
      .slice(Math.max(0, match.index - 18), match.index)
      .toLowerCase();
    if (
      prefix.includes('fee') ||
      prefix.includes('charge') ||
      prefix.includes('comm') ||
      prefix.includes('balance') ||
      prefix.includes('bal')
    ) {
      continue;
    }
    const value = Number(rawNum.replace(/,/g, ''));
    if (Number.isFinite(value) && value > 0 && value <= 10_000_000) {
      return Math.round(value * 100) / 100;
    }
  }

  return null;
}

function extractTrxId(normalizedText: string): string | null {
  const match = normalizedText.match(
    /(?:trx\s*id|txn\s*id|transaction\s*id)\s*[:#\-]?\s*([A-Za-z0-9]{8,14})\b/i
  );
  if (!match || !match[1]) return null;
  const trxId = match[1].toUpperCase();
  if (!/^[A-Z0-9]{8,14}$/.test(trxId)) return null;
  return trxId;
}

function classifyReceivedSms(normalizedText: string): {
  isReceived: boolean;
  reason?: string;
} {
  const lower = normalizedText.toLowerCase();

  // Reject outgoing / non-deposit message types first
  const outgoingChecks: Array<[RegExp, string]> = [
    [/\byou have sent\b|\bsend money\b|\bsent\s+(?:tk|bdt|৳)/i, 'ignored_send_money'],
    [/\bcash[\s\-]?out\b/i, 'ignored_cash_out'],
    [/\bmobile recharge\b|\brecharge\b|\bflexiload\b/i, 'ignored_recharge'],
    [/\bbill pay\b|\bpay bill\b|\bbill payment\b|\butility bill\b/i, 'ignored_bill_pay'],
    [/\bmerchant payment\b|\bpayment of\b|\bpayment\s+(?:tk|bdt|৳|to)\b|\bmade a payment\b/i, 'ignored_payment'],
  ];

  for (const [regex, reason] of outgoingChecks) {
    if (regex.test(lower)) {
      return { isReceived: false, reason };
    }
  }

  const receivedPatterns = [
    /\byou have received\b/i,
    /\bmoney received\b/i,
    /\breceived from\b/i,
    /\breceived\s+(?:tk|bdt|৳)/i,
    /(?:tk|bdt|৳)\s*[\d,]+(?:\.\d{1,2})?\s*received\b/i,
    /\bcash[\s\-]?in\b/i,
  ];

  if (receivedPatterns.some((p) => p.test(lower))) {
    return { isReceived: true };
  }

  return { isReceived: false, reason: 'not_received_sms' };
}

export function parsePaymentSms(input: {
  from: string;
  text: string;
  receivedAt?: string | number | Date;
}): ParsedSmsResult {
  const rawFrom = typeof input.from === 'string' ? input.from.trim() : '';
  const rawTextFull = typeof input.text === 'string' ? input.text.replace(/\s+/g, ' ').trim() : '';
  const rawText = rawTextFull.slice(0, 500);
  const { iso: receivedAtIso, ms: receivedAtMs } = parseReceivedTimestamp(input.receivedAt);
  const method = normalizeMethodName(rawFrom);
  const senderNumber = extractSenderNumber(rawTextFull);

  if (!method) {
    return {
      ok: false,
      method: 'unknown',
      senderNumber,
      rawText,
      receivedAtIso,
      receivedAtMs,
      reason: 'untrusted_sender',
    };
  }

  if (rawTextFull.length < 10) {
    return {
      ok: false,
      method,
      senderNumber,
      rawText,
      receivedAtIso,
      receivedAtMs,
      reason: 'empty_or_short_text',
    };
  }

  const normalizedText = convertBanglaDigits(rawTextFull);
  const classification = classifyReceivedSms(normalizedText);
  if (!classification.isReceived) {
    return {
      ok: false,
      method,
      senderNumber,
      rawText,
      receivedAtIso,
      receivedAtMs,
      reason: classification.reason || 'not_received_sms',
    };
  }

  const trxId = extractTrxId(normalizedText);
  if (!trxId) {
    return {
      ok: false,
      method,
      senderNumber,
      rawText,
      receivedAtIso,
      receivedAtMs,
      reason: 'missing_trx_id',
    };
  }

  const amount = extractAmount(normalizedText);
  if (amount === null || amount <= 0) {
    return {
      ok: false,
      method,
      senderNumber,
      rawText,
      receivedAtIso,
      receivedAtMs,
      reason: 'missing_or_invalid_amount',
    };
  }

  return {
    ok: true,
    method,
    trxId,
    amount,
    senderNumber,
    rawText,
    receivedAtIso,
    receivedAtMs,
    docId: makeSmsDocId(method, trxId),
  };
}
