// Client for Concordium's hosted Agent Registry service. The service holds no keys: its build_*
// tools return sign-ready contract calls, which the owning account signs and submits here.
import crypto from 'node:crypto';
import { CcdAmount, ContractAddress, Energy, Parameter, ReceiveName, TransactionExpiry } from '@concordium/web-sdk';
import { Transaction } from '@concordium/web-sdk/transactions';
import { client } from './chain.ts';
import { refuseRealSend, simLedger } from './sim.ts';
import type { Account } from './wallet.ts';

const MCP_URL = process.env.REGISTRY_MCP_URL ?? 'https://agent-registry-mcp.concordium.com/mcp';
export const REGISTRY_NETWORK = process.env.CCD_NETWORK ?? 'testnet';

/** Rules the parent writes to the agent's on-chain record. Merchants read these before accepting payment. */
export const RULE_KEYS = {
  ageBand: 'jb.ageBand',
  maxPerPurchase: 'jb.maxPerPurchase',
  paused: 'jb.paused',
  adultProof: 'jb.adultProof',
} as const;

let seq = 0;

/** Calls one tool on the registry service and returns its structured result. */
export async function registry<T = any>(tool: string, args: Record<string, unknown> = {}): Promise<T> {
  // In a demo sandbox, reads are the registry's answer with the sandbox's changes applied, and build_* tools build nothing.
  const sim = simLedger();
  if (sim) return sim.registry(tool, args, () => askRegistry(tool, args)) as Promise<T>;
  return askRegistry<T>(tool, args);
}

async function askRegistry<T>(tool: string, args: Record<string, unknown>): Promise<T> {
  // The hosted service drops the odd connection under parallel calls; these are safe to repeat
  // because nothing here changes chain state (build_* tools only prepare a call).
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await new Promise((resolve) => setTimeout(resolve, 300 * attempt));
    try {
      return await callRegistry<T>(tool, args);
    } catch (err) {
      lastError = err;
      if (!(err instanceof RegistryUnreachable)) throw err;
    }
  }
  throw lastError;
}

class RegistryUnreachable extends Error {}

async function callRegistry<T>(tool: string, args: Record<string, unknown>): Promise<T> {
  let res: Response;
  try {
    res = await fetch(MCP_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: ++seq,
        method: 'tools/call',
        params: { name: tool, arguments: { network: REGISTRY_NETWORK, ...args } },
      }),
    });
  } catch (err) {
    throw new RegistryUnreachable(`${tool}: the agent registry service could not be reached (${(err as Error).message})`);
  }
  if (res.status >= 500) throw new RegistryUnreachable(`${tool}: the agent registry service answered HTTP ${res.status}`);
  const text = await res.text();
  const line = text.startsWith('{') ? text : text.split('\n').find((l) => l.startsWith('data:'))?.slice(5);
  if (!line) throw new Error(`${tool}: empty response (HTTP ${res.status})`);
  const msg = JSON.parse(line);
  if (msg.error) throw new Error(`${tool}: ${msg.error.message}`);
  const raw = msg.result.content?.[0]?.text ?? '';
  // A tool-level failure to reach the chain node is also worth another try.
  if (msg.result.isError) {
    if (/no connection established|failed to connect|transport error|timed out/i.test(raw)) throw new RegistryUnreachable(`${tool}: ${raw}`);
    throw new Error(`${tool}: ${raw}`);
  }
  return (msg.result.structuredContent ?? JSON.parse(raw)) as T;
}

export interface BuiltCall {
  contract_address: { index: number; subindex: number };
  receive_name: string;
  parameter_hex: string;
  suggested_energy: number;
}

/** Signs and submits a contract call built by the registry service. Returns the transaction hash. */
export async function sendBuilt(built: BuiltCall, sender: Account): Promise<string> {
  const sim = simLedger();
  if (sim && built.receive_name.startsWith('sim.')) return sim.applyBuilt(built.receive_name, built.parameter_hex);
  refuseRealSend(built.receive_name);
  // A parent's own wallet signs this one; we wait for it.
  if (sender.external) return sender.external(built);
  const { nonce } = await client.getNextAccountNonce(sender.accountAddress);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const tx = (Transaction.updateContract as any)(
    {
      amount: CcdAmount.zero(),
      address: ContractAddress.create(built.contract_address.index, built.contract_address.subindex),
      receiveName: ReceiveName.fromString(built.receive_name),
      message: Parameter.fromHexString(built.parameter_hex),
    },
    Energy.create(built.suggested_energy),
  )
    .addMetadata({ sender: sender.accountAddress, nonce, expiry: TransactionExpiry.futureMinutes(5) })
    .build();
  const signed = await Transaction.signAndFinalize(tx as Transaction.Signable, sender.signer);
  const hash = await client.sendTransaction(signed);
  const outcome = await client.waitForTransactionFinalization(hash);
  const summary = outcome.summary as { type: string; transactionType?: string; rejectReason?: unknown };
  if (summary.type === 'accountTransaction' && summary.transactionType === 'failed') {
    throw new Error(`${built.receive_name} rejected: ${JSON.stringify(summary.rejectReason)}`);
  }
  return hash.toString();
}

export const textHex = (value: string) => Buffer.from(value, 'utf8').toString('hex');

/** Plain ed25519 signature with an account's signing key (no message prefix). */
export function signRaw(signingKeyHex: string, message: Buffer): string {
  const key = crypto.createPrivateKey({
    key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.from(signingKeyHex, 'hex')]),
    format: 'der',
    type: 'pkcs8',
  });
  return crypto.sign(null, message, key).toString('hex');
}

/** Checks a plain ed25519 signature against a public key (both hex). False on any malformed input. */
export function verifyRaw(verifyKeyHex: string, message: Buffer, signatureHex: string): boolean {
  try {
    if (!/^[0-9a-f]{64}$/i.test(verifyKeyHex) || !/^[0-9a-f]{128}$/i.test(signatureHex)) return false;
    const key = crypto.createPublicKey({
      key: Buffer.concat([Buffer.from('302a300506032b6570032100', 'hex'), Buffer.from(verifyKeyHex, 'hex')]),
      format: 'der',
      type: 'spki',
    });
    return crypto.verify(null, message, key, Buffer.from(signatureHex, 'hex'));
  } catch {
    return false;
  }
}

/** Writes one rule to the agent's on-chain record. Only the owner (the parent) can do this. */
export async function setRule(owner: Account, tokenId: string | number, key: string, value: string): Promise<string> {
  const built = await registry<BuiltCall>('build_set_metadata', {
    token_id: String(tokenId),
    key,
    value_hex: textHex(value),
    sender: owner.address,
  });
  return sendBuilt(built, owner);
}

/** Reads one rule from the agent's on-chain record. */
export async function getRule(tokenId: string | number, key: string): Promise<string | null> {
  const res = await registry<any>('get_metadata', { token_id: String(tokenId), key });
  if (res == null) return null;
  if (typeof res.text === 'string') return res.text;
  const hex = res.value_hex ?? res.hex;
  return typeof hex === 'string' ? Buffer.from(hex, 'hex').toString('utf8') : null;
}
