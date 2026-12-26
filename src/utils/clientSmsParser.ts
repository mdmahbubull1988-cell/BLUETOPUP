import type { WalletDeposit } from '../types';

export type ClientSmsMethod = 'bKash' | 'Nagad' | 'Rocket' | 'any';

export interface ParsedClientSms {
  id: string;
  method: ClientSmsMethod;
  trxId: string;
  amount: number;
  senderNumber: string;
  rawText: string;
  parsedAtMs: number;
}

export interface SkippedClientSms {
  rawText: string;
  reasonBn: string;
}

export interface BulkParseSummary {
  parsed: ParsedClientSms[];
  skipped: SkippedClientSms[];
}

export type SmsDepositMatchStatus =
  | 'exact'
  | 'mismatch'
  | 'already_approved'
  | 'rejected'
  | 'waiting';

export interface SmsDepositMatchResult {
  status: SmsDepositMatchStatus;
  deposit: WalletDeposit | null;
  reasonBn?: string;
}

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
  return convertBanglaDigits(raw).trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function detectMethodFromSmsText(text: string): ClientSmsMethod {
  const lower = text.toLowerCase();
  if (/\bbkash\b/.test(lower)) return 'bKash';
  if (/\bnagad\b/.test(lower)) return 'Nagad';
  if (/\brocket\b|\b16216\b|\bdbbl\b/.test(lower)) return 'Rocket';
  // Common format hints when brand word isn't copied into clipboard
  if (/\bmoney received\b/.test(lower) && /\btxnid\b/.test(lower)) return 'Nagad';
  if (/\byou have received\b/.test(lower) && /\btrxid\b/.test(lower) && /\bfee\b/.test(lower)) {
    return 'bKash';
  }
  return 'any';
}

function extractSenderNumber(normalizedText: string): string {
  const fromMatch = normalizedText.match(
    /(?:from|sender)\s*[:\-]?\s*(?:\+?88)?(01[3-9]\d{8})\b/i
  );
  if (fromMatch?.[1]) return fromMatch[1];
  const fallback = normalizedText.match(/\b(?:\+?88)?(01[3-9]\d{8})\b/);
  return fallback?.[1] || '';
}

function extractAmount(normalizedText: string): number | null {
  const preferredPatterns = [
    /(?:amount|received|credited|cash[\s\-]?in)\s*[:\-]?\s*(?:tk\.?|bdt|৳)\s*([\d,]+(?:\.\d{1,2})?)/i,
    /(?:tk\.?|bdt|৳)\s*([\d,]+(?:\.\d{1,2})?)\s*(?:received|credited|cash[\s\-]?in)/i,
  ];

  for (const pattern of preferredPatterns) {
    const match = normalizedText.match(pattern);
    if (match?.[1]) {
      const value = Number(match[1].replace(/,/g, ''));
      if (Number.isFinite(value) && value > 0 && value <= 10_000_000) {
        return Math.round(value * 100) / 100;
      }
    }
  }

  // Fallback: scan all currency occurrences and skip Fee/Charge/Comm/Balance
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
  if (!match?.[1]) return null;
  const trxId = match[1].toUpperCase();
  if (!/^[A-Z0-9]{8,14}$/.test(trxId)) return null;
  return trxId;
}

function classifyReceivedSms(normalizedText: string): {
  isReceived: boolean;
  reasonBn?: string;
} {
  const lower = normalizedText.toLowerCase();

  const outgoingChecks: Array<[RegExp, string]> = [
    [
      /\byou have sent\b|\bsend money\b|\bsent\s+(?:tk|bdt|৳)/i,
      'এটি পাঠানো (Send Money) SMS — শুধু টাকা আসা SMS দিন।',
    ],
    [/\bcash[\s\-]?out\b/i, 'এটি Cash Out SMS — শুধু টাকা আসা SMS দিন।'],
    [/\bmobile recharge\b|\brecharge\b|\bflexiload\b/i, 'এটি মোবাইল রিচার্জ SMS — বাদ দেওয়া হলো।'],
    [/\bbill pay\b|\bpay bill\b|\bbill payment\b|\butility bill\b/i, 'এটি বিল পেমেন্ট SMS — বাদ দেওয়া হলো।'],
    [
      /\bmerchant payment\b|\bpayment of\b|\bpayment\s+(?:tk|bdt|৳|to)\b|\bmade a payment\b/i,
      'এটি পেমেন্ট পাঠানো SMS — শুধু টাকা আসা SMS দিন।',
    ],
  ];

  for (const [regex, reasonBn] of outgoingChecks) {
    if (regex.test(lower)) {
      return { isReceived: false, reasonBn };
    }
  }

  const receivedPatterns = [
    /\byou have received\b/i,
    /\bmoney received\b/i,
    /\breceived from\b/i,
    /\breceived\s+(?:tk|bdt|৳)/i,
    /(?:tk|bdt|৳)\s*[\d,]+(?:\.\d{1,2})?\s*received\b/i,
    /\bcash[\s\-]?in\b/i,
    /\bcredited\b/i,
  ];

  if (receivedPatterns.some((p) => p.test(lower))) {
    return { isReceived: true };
  }

  return {
    isReceived: false,
    reasonBn: 'টাকা আসার (Received / Cash In) সঠিক SMS মনে হচ্ছে না। পুরো SMS কপি করে দিন।',
  };
}

/**
 * Splits a pasted block containing 1 or multiple bKash / Nagad / Rocket SMS messages.
 */
export function splitBulkSms(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  // First split on blank lines
  const byBlank = trimmed
    .split(/\n\s*\n+/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);

  // Within each chunk, also split if multiple SMS start lines are pasted back-to-back
  const result: string[] = [];
  const startBoundary =
    /(?=(?:^|\n)\s*(?:you have received|money received|cash[\s\-]?in|bkash|nagad|rocket|16216)\b)/gi;

  for (const block of byBlank) {
    const pieces = block
      .split(startBoundary)
      .map((s) => s.replace(/\s+/g, ' ').trim())
      .filter((s) => s.length >= 10);
    if (pieces.length > 0) {
      result.push(...pieces);
    } else if (block.length >= 10) {
      result.push(block.replace(/\s+/g, ' ').trim());
    }
  }

  return result;
}

export function parsePastedSms(
  rawSingle: string
): { ok: true; item: ParsedClientSms } | { ok: false; skipped: SkippedClientSms } {
  const cleaned = rawSingle.replace(/\s+/g, ' ').trim();
  const snippet = cleaned.slice(0, 420);

  if (cleaned.length < 10) {
    return {
      ok: false,
      skipped: { rawText: snippet, reasonBn: 'SMS-টি খুব ছোট — পুরো SMS কপি করে দিন।' },
    };
  }

  const normalized = convertBanglaDigits(cleaned);
  const check = classifyReceivedSms(normalized);
  if (!check.isReceived) {
    return {
      ok: false,
      skipped: {
        rawText: snippet,
        reasonBn: check.reasonBn || 'টাকা আসার SMS নয়।',
      },
    };
  }

  const trxId = extractTrxId(normalized);
  if (!trxId) {
    return {
      ok: false,
      skipped: {
        rawText: snippet,
        reasonBn: 'SMS-এ সঠিক TrxID / TxnID পাওয়া যায়নি।',
      },
    };
  }

  const amount = extractAmount(normalized);
  if (amount === null || amount <= 0) {
    return {
      ok: false,
      skipped: {
        rawText: snippet,
        reasonBn: 'SMS-এ টাকার পরিমাণ (Amount) পাওয়া যায়নি।',
      },
    };
  }

  const method = detectMethodFromSmsText(normalized);
  const senderNumber = extractSenderNumber(normalized);

  return {
    ok: true,
    item: {
      id: `${method}_${trxId}`,
      method,
      trxId,
      amount,
      senderNumber,
      rawText: snippet,
      parsedAtMs: Date.now(),
    },
  };
}

export function parseBulkPastedSms(raw: string): BulkParseSummary {
  const blocks = splitBulkSms(raw);
  const parsed: ParsedClientSms[] = [];
  const skipped: SkippedClientSms[] = [];
  const seenTrx = new Set<string>();

  for (const block of blocks) {
    const res = parsePastedSms(block);
    if (!res.ok) {
      skipped.push(res.skipped);
      continue;
    }
    if (seenTrx.has(res.item.trxId)) continue;
    seenTrx.add(res.item.trxId);
    parsed.push(res.item);
  }

  return { parsed, skipped };
}

export function matchSmsWithDeposits(
  sms: ParsedClientSms,
  deposits: WalletDeposit[]
): SmsDepositMatchResult {
  const smsTrx = normalizeTrxId(sms.trxId);
  if (!smsTrx) return { status: 'waiting', deposit: null };

  const sameTrx = deposits.filter((d) => normalizeTrxId(d.trxId || '') === smsTrx);
  if (sameTrx.length === 0) {
    return {
      status: 'waiting',
      deposit: null,
      reasonBn: 'এই TrxID-র পেন্ডিং ডিপোজিট এখনো আসেনি — সেভ করা হলো।',
    };
  }

  const pending = sameTrx.find((d) => d.status === 'pending');
  if (!pending) {
    const approved = sameTrx.find((d) => d.status === 'approved');
    if (approved) {
      return {
        status: 'already_approved',
        deposit: approved,
        reasonBn: 'এই TrxID আগেই অনুমোদিত — ডাবল টাকা যোগ হবে না।',
      };
    }
    return {
      status: 'rejected',
      deposit: sameTrx[0],
      reasonBn: 'এই TrxID-র ডিপোজিট আগেই বাতিল করা হয়েছে।',
    };
  }

  const amountDiff = Math.abs(Number(pending.amount) - Number(sms.amount));
  if (amountDiff > 0.5) {
    return {
      status: 'mismatch',
      deposit: pending,
      reasonBn: `টাকার অমিল! SMS-এ ৳${sms.amount}, কিন্তু কাস্টমার লিখেছে ৳${pending.amount}।`,
    };
  }

  if (
    sms.method !== 'any' &&
    pending.method &&
    pending.method.toLowerCase() !== sms.method.toLowerCase()
  ) {
    return {
      status: 'mismatch',
      deposit: pending,
      reasonBn: `মেথড অমিল! SMS-এ ${sms.method}, কিন্তু কাস্টমার দিয়েছে ${pending.method}।`,
    };
  }

  return { status: 'exact', deposit: pending };
}
