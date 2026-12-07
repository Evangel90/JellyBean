// The on-chain record that a verified adult stands behind an account.
//
// After a parent proves "over 18", a verifier account writes a data-only transaction naming the
// parent's account. The parent then points each agent's `jb.adultProof` rule at that transaction.
// The rule itself proves nothing (an owner can write any value into their own agent's record);
// what counts is the transaction it points to: who sent it and which account it names.
import { Buffer } from 'node:buffer';
import { DataBlob, TransactionExpiry, TransactionHash } from '@concordium/web-sdk';
import { Transaction } from '@concordium/web-sdk/transactions';
import { client, explorerTx } from './chain.ts';
import { MAX_MEMO_BYTES } from './memo.ts';
import { refuseRealSend } from './sim.ts';
import type { Account } from './wallet.ts';

/**
 * JellyBean's verifier account on testnet. A guard trusts attestations sent by this account unless
 * the shop lists its own verifiers. It is an address, not a secret.
 */
export const JELLYBEAN_VERIFIER = process.env.JB_VERIFIER_ADDRESS ?? '4ov3EhyuF1QEd6Jb7F95AAiSjxkLsV5Qv7TH3Ewr9ApdjeUsaD';

/** Proof reference carried by an attestation written without any proof, for testing on testnet. */
export const SIMULATED_PROOF = 'dev-simulated';

/** What the verifier writes on chain. Fits in one 256-byte data transaction (about 150 bytes). */
export interface AdultAttestation {
  v: 1;
  t: 'adult';
  /** The account address of the adult who proved 18+. */
  o: string;
  /**
   * What the attestation rests on: the hash of the audit anchor transaction that Concordium's
   * verifier service wrote for the 18+ proof, or `dev-simulated` when no proof was made.
   */
  x: string;
}

const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{50}$/;
const TX_HASH = /^[0-9a-f]{64}$/;

export const isTransactionHash = (value: unknown): value is string => typeof value === 'string' && TX_HASH.test(value);

function validAttestation(a: Partial<AdultAttestation> | null | undefined): a is AdultAttestation {
  return (
    a?.v === 1 && a.t === 'adult' &&
    typeof a.o === 'string' && ADDRESS.test(a.o) &&
    typeof a.x === 'string' && (a.x === SIMULATED_PROOF || TX_HASH.test(a.x))
  );
}

export function encodeAttestation(attestation: AdultAttestation): DataBlob {
  if (!validAttestation(attestation)) throw new Error('The attestation must name an account address and a proof reference.');
  // Fixed key order, so the bytes on chain are the same for the same content.
  const bytes = Buffer.from(JSON.stringify({ v: 1, t: 'adult', o: attestation.o, x: attestation.x }), 'utf8');
  if (bytes.length > MAX_MEMO_BYTES) throw new Error(`Attestation is ${bytes.length} bytes, max ${MAX_MEMO_BYTES}`);
  return new DataBlob(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) as ArrayBuffer);
}

/** Decodes registered data (hex, as the chain reports it). Undefined if it is not a well-formed attestation. */
export function decodeAttestation(hex: string): AdultAttestation | undefined {
  try {
    // Concordium's own anchors are CBOR; ours is plain JSON, so anything else fails to parse here.
    const parsed = JSON.parse(Buffer.from(hex, 'hex').toString('utf8'));
    return validAttestation(parsed) ? { v: 1, t: 'adult', o: parsed.o, x: parsed.x } : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Writes an attestation as a data-only transaction from the verifier account and waits for it to be
 * final. Returns the transaction hash, which is the value a parent writes to `jb.adultProof`.
 */
export async function writeAttestation(verifier: Account, owner: string, proofReference: string): Promise<string> {
  refuseRealSend('an 18+ attestation');
  const data = encodeAttestation({ v: 1, t: 'adult', o: owner, x: proofReference });
  const { nonce } = await client.getNextAccountNonce(verifier.accountAddress);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tx = (Transaction.registerData({ data }) as any)
    .addMetadata({ sender: verifier.accountAddress, nonce, expiry: TransactionExpiry.futureMinutes(5) })
    .build();
  const signed = await Transaction.signAndFinalize(tx as Transaction.Signable, verifier.signer);
  const hash = await client.sendTransaction(signed);
  const outcome = await client.waitForTransactionFinalization(hash);
  const summary = outcome.summary as { type: string; transactionType?: string; rejectReason?: unknown };
  if (summary.type === 'accountTransaction' && summary.transactionType === 'failed') {
    throw new Error(`The attestation was rejected: ${JSON.stringify(summary.rejectReason)}`);
  }
  return hash.toString();
}

/** A finalized transaction, reduced to what an attestation check needs. */
export interface ChainRecord {
  /** Address of the account that sent the transaction. Null if it was not sent by an account. */
  sender: string | null;
  /** False when the transaction was included but rejected. */
  succeeded: boolean;
  /** Registered data as hex, when it is a successful data-only transaction. */
  dataHex: string | null;
}

/**
 * Reads a transaction by hash. Resolves to null when no such transaction is final on chain, and
 * throws when the chain cannot be read. Injected in tests.
 */
export type TransactionReader = (transactionHash: string) => Promise<ChainRecord | null>;

/** Reads a finalized transaction from the node. A transaction that is not final yet counts as "not there". */
export const readChainRecord: TransactionReader = async (transactionHash) => {
  let status;
  try {
    status = await client.getBlockItemStatus(TransactionHash.fromHexString(transactionHash));
  } catch (err) {
    const e = err as { code?: string; message?: string };
    if (e.code === 'NOT_FOUND' || /not.?found/i.test(String(e.message ?? ''))) return null;
    throw err;
  }
  if (status.status !== 'finalized') return null;
  const summary = status.outcome.summary as {
    type: string;
    transactionType?: string;
    sender?: { address?: string } | string;
    dataRegistered?: { data?: string };
  };
  if (summary.type !== 'accountTransaction') return { sender: null, succeeded: true, dataHex: null };
  const sender = typeof summary.sender === 'string' ? summary.sender : (summary.sender?.address ?? null);
  const data = summary.transactionType === 'registerData' ? summary.dataRegistered?.data : undefined;
  return { sender, succeeded: summary.transactionType !== 'failed', dataHex: typeof data === 'string' ? data : null };
};

/**
 * Wraps a reader so each final transaction is read once. A final transaction never changes, so the
 * record is kept for the life of the process; "not found" and failures to read are never kept.
 */
export function rememberFinal(read: TransactionReader, maxEntries = 5000): TransactionReader {
  const seen = new Map<string, ChainRecord>();
  return async (transactionHash) => {
    const hit = seen.get(transactionHash);
    if (hit) return hit;
    const record = await read(transactionHash);
    if (record) {
      if (seen.size >= maxEntries) seen.delete(seen.keys().next().value as string);
      seen.set(transactionHash, record);
    }
    return record;
  };
}

const chainReader = rememberFinal(readChainRecord);

export type AdultProofProblem =
  | 'not_set'
  | 'not_a_transaction'
  | 'not_found'
  | 'failed'
  | 'not_an_attestation'
  | 'untrusted_verifier'
  | 'wrong_owner'
  | 'simulated'
  | 'chain_unreachable';

export type AdultProofCheck =
  | {
      ok: true;
      /** The attestation transaction the rule points to. */
      transaction: string;
      explorerUrl: string;
      /** The verifier account that sent it. */
      verifier: string;
      /** True when the attestation was written without a proof, for testing. */
      simulated: boolean;
      /** The audit anchor of the 18+ proof, or `dev-simulated`. */
      proofReference: string;
    }
  | { ok: false; problem: AdultProofProblem; detail: string; simulated?: boolean; transaction?: string };

export interface AdultProofOptions {
  /** Verifier accounts whose attestations count. Default: JellyBean's verifier. */
  trustedVerifiers?: readonly string[];
  /** Accept attestations written without a proof. Testing only; never on mainnet. */
  allowSimulatedProof?: boolean;
  /** Replaces the chain reader, for tests. */
  read?: TransactionReader;
}

/**
 * Decides whether an agent's `jb.adultProof` value really shows a verified adult behind `owner`.
 * It is valid only if it is the hash of a final, successful data transaction, sent by a trusted
 * verifier, whose content names `owner`. Never throws: an unreadable chain is its own answer.
 */
export async function checkAdultProof(value: string | null | undefined, owner: string, options: AdultProofOptions = {}): Promise<AdultProofCheck> {
  if (!value) return { ok: false, problem: 'not_set', detail: 'No adult proof is recorded on this agent.' };
  if (!isTransactionHash(value)) return { ok: false, problem: 'not_a_transaction', detail: 'The recorded adult proof is not a transaction hash.' };

  let record: ChainRecord | null;
  try {
    record = await (options.read ?? chainReader)(value);
  } catch {
    return { ok: false, problem: 'chain_unreachable', detail: 'The chain could not be read to check the adult proof.', transaction: value };
  }
  const no = (problem: AdultProofProblem, detail: string, simulated?: boolean): AdultProofCheck => ({ ok: false, problem, detail, simulated, transaction: value });

  if (!record) return no('not_found', 'The recorded adult proof points to a transaction that is not on chain.');
  if (!record.succeeded) return no('failed', 'The recorded adult proof points to a transaction that failed.');
  const attestation = record.dataHex ? decodeAttestation(record.dataHex) : undefined;
  if (!attestation) return no('not_an_attestation', 'The recorded adult proof points to a transaction that is not an adult attestation.');
  const trusted = options.trustedVerifiers ?? [JELLYBEAN_VERIFIER];
  if (!record.sender || !trusted.includes(record.sender)) return no('untrusted_verifier', 'The adult attestation was not written by a trusted verifier.');
  if (attestation.o !== owner) return no('wrong_owner', 'The adult attestation names a different account than the agent\'s owner.');
  const simulated = attestation.x === SIMULATED_PROOF;
  if (simulated && !options.allowSimulatedProof) return no('simulated', 'The adult attestation is a simulated one written for testing, which this check does not accept.', true);
  return { ok: true, transaction: value, explorerUrl: explorerTx(value), verifier: record.sender, simulated, proofReference: attestation.x };
}

/**
 * Whether this deployment accepts `dev-simulated` attestations: yes unless ALLOW_SIMULATED_PROOF=0.
 * It is on by default only so the testnet demo can run before a wallet is connected. Production
 * must set ALLOW_SIMULATED_PROOF=0. The guard itself never reads this: a shop passes
 * `allowSimulatedProof` explicitly, and its default there is off.
 */
export const simulatedProofAllowed = () => process.env.ALLOW_SIMULATED_PROOF !== '0';
