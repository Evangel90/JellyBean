// Audit memo carried on every JellyBean payment and record. Max 256 bytes, no personal data.
import { Buffer } from 'node:buffer';
import { DataBlob } from '@concordium/web-sdk';

export type MemoType = 'buy' | 'earn' | 'allowance' | 'goal' | 'refused' | 'withdraw';

export interface JellyMemo {
  v: 1;
  /** What happened. */
  t: MemoType;
  /** Agent token id in the registry (or a placeholder before registration). */
  a: string;
  /** Item, lesson or goal id. */
  i?: string;
  /** Reason code, refusals only. */
  r?: string;
  /** External transaction hash, for payments settled on another chain. */
  x?: string;
  /** Account address of the merchant that refused, refusals only. */
  m?: string;
  /** The network the external transaction is on, CAIP-2 (for example "eip155:11155111"). With `x`. */
  n?: string;
  /** What was paid on that network, in the token's smallest unit (USDC has 6 decimals). With `x`. */
  u?: string;
}

export const MAX_MEMO_BYTES = 256;

export function encodeMemo(memo: JellyMemo): DataBlob {
  const bytes = Buffer.from(JSON.stringify(memo), 'utf8');
  if (bytes.length > MAX_MEMO_BYTES) throw new Error(`Memo is ${bytes.length} bytes, max ${MAX_MEMO_BYTES}`);
  return new DataBlob(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) as ArrayBuffer);
}

/** Decodes a memo from the hex string the chain reports. Returns undefined if it is not a JellyBean memo. */
export function decodeMemo(hex: string): JellyMemo | undefined {
  try {
    const parsed = JSON.parse(Buffer.from(hex, 'hex').toString('utf8'));
    return parsed?.v === 1 && typeof parsed.t === 'string' ? (parsed as JellyMemo) : undefined;
  } catch {
    return undefined;
  }
}

/** Pulls the JellyBean memo out of a finalized transaction summary (memo transfer or data-only record). */
export function memoFromSummary(summary: unknown): JellyMemo | undefined {
  const s = summary as { memo?: { memo?: string }; dataRegistered?: { data?: string } } | undefined;
  const hex = s?.memo?.memo ?? s?.dataRegistered?.data;
  return typeof hex === 'string' ? decodeMemo(hex) : undefined;
}
