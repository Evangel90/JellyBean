// Signed refusal reports. A merchant that refuses an agent asks the facilitator to record it on chain.
// The facilitator pays for that record, so the merchant must sign the report with its account key and
// the facilitator checks the signature against the key the chain holds for that account.
import { AccountAddress } from '@concordium/web-sdk';
import { client } from './chain.ts';
import { signRaw, verifyRaw } from './registry.ts';

/** Reports older than this are rejected. */
export const REFUSAL_MAX_AGE_SECONDS = 300;
/** Allowance for a merchant clock that runs ahead of ours. */
export const REFUSAL_MAX_FUTURE_SECONDS = 60;

/** Reasons a merchant may record. Refusals with no identified agent (no badge, unknown badge) are never recorded. */
export const REFUSAL_REASONS: ReadonlySet<string> = new Set([
  'revoked', 'paused', 'no_adult_proof', 'age_gate', 'over_cap', 'wrong_wallet', 'bad_memo', 'payment_invalid', 'settlement_failed',
]);

export interface RefusalFields {
  tokenId: string;
  itemId: string;
  reason: string;
  /** Account address of the merchant that refused. */
  merchant: string;
  /** Unix seconds when the merchant signed. */
  timestamp: number;
}

export interface RefusalReport extends RefusalFields {
  /** Hex ed25519 signature over refusalMessage(), made with the merchant's account key. */
  signature: string;
}

/** What the merchant needs to sign a report: its account address and that account's signing key. */
export interface RefusalSigner {
  address: string;
  signingKey: string;
}

/** True when every field has the shape the canonical message relies on (no field can contain ':'). */
export function validRefusalFields(f: Partial<RefusalFields>): f is RefusalFields {
  return (
    typeof f.tokenId === 'string' && /^\d{1,20}$/.test(f.tokenId) &&
    typeof f.itemId === 'string' && /^[A-Za-z0-9._-]{1,64}$/.test(f.itemId) &&
    typeof f.reason === 'string' && REFUSAL_REASONS.has(f.reason) &&
    typeof f.merchant === 'string' && /^[1-9A-HJ-NP-Za-km-z]{50}$/.test(f.merchant) &&
    typeof f.timestamp === 'number' && Number.isSafeInteger(f.timestamp) && f.timestamp > 0
  );
}

/** The exact bytes a merchant signs: jellybean-refusal:v1:<tokenId>:<itemId>:<reason>:<merchantAddress>:<unixSeconds> */
export function refusalMessage(f: RefusalFields): string {
  return `jellybean-refusal:v1:${f.tokenId}:${f.itemId}:${f.reason}:${f.merchant}:${f.timestamp}`;
}

export function signRefusal(
  signer: RefusalSigner,
  fields: Omit<RefusalFields, 'merchant' | 'timestamp'>,
  nowSeconds = Math.floor(Date.now() / 1000),
): RefusalReport {
  const full: RefusalFields = { ...fields, merchant: signer.address, timestamp: nowSeconds };
  return { ...full, signature: signRaw(signer.signingKey, Buffer.from(refusalMessage(full), 'utf8')) };
}

export type RefusalCheck = 'ok' | 'malformed' | 'stale' | 'bad_signature';

/** Checks a report against the merchant account's public keys (hex). Any one key may have signed. */
export function verifyRefusal(report: Partial<RefusalReport>, verifyKeys: string[], nowSeconds = Math.floor(Date.now() / 1000)): RefusalCheck {
  const { signature } = report;
  if (!validRefusalFields(report) || typeof signature !== 'string') return 'malformed';
  if (report.timestamp < nowSeconds - REFUSAL_MAX_AGE_SECONDS || report.timestamp > nowSeconds + REFUSAL_MAX_FUTURE_SECONDS) return 'stale';
  const message = Buffer.from(refusalMessage(report), 'utf8');
  return verifyKeys.some((key) => verifyRaw(key, message, signature)) ? 'ok' : 'bad_signature';
}

/**
 * The ed25519 public keys (hex) the chain holds for an account, across all its credentials.
 * Empty if the address is not valid or no such account exists. Throws if the node cannot be reached.
 */
export async function accountVerifyKeys(address: string): Promise<string[]> {
  let accountAddress: AccountAddress.Type;
  try {
    accountAddress = AccountAddress.fromBase58(address);
  } catch {
    return [];
  }
  let info;
  try {
    info = await client.getAccountInfo(accountAddress);
  } catch (err) {
    if ((err as { code?: string }).code === 'NOT_FOUND') return [];
    throw err;
  }
  const keys: string[] = [];
  for (const credential of Object.values(info.accountCredentials)) {
    for (const key of Object.values(credential.value.contents.credentialPublicKeys.keys)) {
      if (key?.schemeId === 'Ed25519') keys.push(key.verifyKey);
    }
  }
  return keys;
}
