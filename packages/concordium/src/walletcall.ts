// Handing a registry call to a parent's own wallet, and checking what comes back.
//
// The registry service builds a contract call as raw bytes. The Concordium browser wallet does not
// take raw bytes: it wants the parameter as JSON plus a schema, and serialises it itself. So the
// bytes are turned back into JSON with the contract's own schema (read from chain), and we check
// that serialising the JSON again gives the same bytes before the wallet ever sees it.
import { Buffer } from 'node:buffer';
import {
  AccountAddress,
  ContractAddress,
  ContractName,
  Energy,
  EntrypointName,
  Parameter,
  ReceiveName,
  TransactionHash,
  deserializeTypeValue,
  getUpdateContractParameterSchema,
  serializeTypeValue,
  verifyMessageSignature,
  type AccountTransactionSignature,
} from '@concordium/web-sdk';
import { client } from './chain.ts';
import type { BuiltCall } from './registry.ts';

/** A contract call in the shape the browser wallet's `sendTransaction` takes. All plain JSON. */
export interface WalletCall {
  contract: { index: number; subindex: number };
  /** `<contract>.<entrypoint>` */
  receiveName: string;
  maxEnergy: number;
  parameters: unknown;
  /** base64 of the parameter's type schema */
  parameterSchema: string;
}

const schemas = new Map<string, Promise<ArrayBuffer>>();

/** The embedded schema of the module behind a contract, cached for the life of the process. */
function moduleSchema(index: number, subindex: number): Promise<ArrayBuffer> {
  const key = `${index},${subindex}`;
  let hit = schemas.get(key);
  if (!hit) {
    hit = (async () => {
      const info = await client.getInstanceInfo(ContractAddress.create(index, subindex));
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const raw: any = await client.getEmbeddedSchema(info.sourceModule);
      const bytes: Uint8Array | undefined = raw?.buffer ? new Uint8Array(raw.buffer) : undefined;
      if (!bytes?.byteLength) throw new Error(`Contract ${key} has no embedded schema, so a wallet cannot be asked to sign calls to it.`);
      return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    })();
    schemas.set(key, hit);
    hit.catch(() => schemas.delete(key));
  }
  return hit;
}

/** The bytes as an ArrayBuffer of exactly their own length (a Buffer may be a window on a larger one). */
const exact = (bytes: Uint8Array): ArrayBuffer => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;

// JSON has no big integers. Small ones become numbers, large ones strings; the schema accepts both.
const plain = (value: unknown) => JSON.parse(JSON.stringify(value, (_k, x) => (typeof x === 'bigint' ? (x <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(x) : x.toString()) : x)));

/**
 * 'wallet_declined' or 'wallet_not_answered' when an error is a parent's wallet saying no (or saying
 * nothing in time). Null for any other error. Such a call must not be sent again by itself.
 */
export function walletRefusal(err: unknown): 'wallet_declined' | 'wallet_not_answered' | null {
  const hit = String((err as Error)?.message ?? err).match(/^(wallet_declined|wallet_not_answered):/);
  return hit ? (hit[1] as 'wallet_declined' | 'wallet_not_answered') : null;
}

/**
 * The energy to offer for a call from `invoker`: what a dry run on a node used, plus a margin.
 * The registry service suggests 30,000 for a registration that uses about 3,000. A wallet must hold
 * the fee for the whole offer before it can send (about 250 CCD at testnet rates, against about 27
 * actually charged), and shows that figure to the parent. If the dry run cannot be made or the call
 * would be refused, the suggestion stands and the chain decides.
 */
async function energyFor(built: BuiltCall, invoker: string): Promise<number> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const result: any = await client.invokeContract({
      invoker: AccountAddress.fromBase58(invoker),
      contract: ContractAddress.create(built.contract_address.index, built.contract_address.subindex),
      method: ReceiveName.fromString(built.receive_name),
      parameter: Parameter.fromHexString(built.parameter_hex),
      energy: Energy.create(built.suggested_energy),
    });
    const used = Number(result?.usedEnergy?.value ?? result?.usedEnergy);
    if (result?.tag !== 'success' || !Number.isFinite(used) || used <= 0) return built.suggested_energy;
    return Math.min(built.suggested_energy, Math.ceil(used * 1.3) + 300);
  } catch {
    return built.suggested_energy;
  }
}

/**
 * Turns a built call into what the wallet needs. Throws if the JSON would not serialise to the same bytes.
 * With `invoker` (the account that will sign), the energy offered is measured rather than the registry's suggestion.
 */
export async function toWalletCall(built: BuiltCall, invoker?: string): Promise<WalletCall> {
  const { index, subindex } = built.contract_address;
  const [contract, entrypoint] = built.receive_name.split('.');
  if (!contract || !entrypoint) throw new Error(`Unexpected receive name "${built.receive_name}".`);
  const schemaBytes = getUpdateContractParameterSchema(await moduleSchema(index, subindex), ContractName.fromString(contract), EntrypointName.fromString(entrypoint));
  const schema = exact(schemaBytes);
  const parameters = plain(deserializeTypeValue(exact(Buffer.from(built.parameter_hex, 'hex')), schema));
  const again = Buffer.from(serializeTypeValue(parameters, schema).buffer).toString('hex');
  if (again !== built.parameter_hex.toLowerCase()) throw new Error(`${built.receive_name}: the wallet form of this call does not match what was built. Nothing was sent.`);
  const maxEnergy = invoker ? await energyFor(built, invoker) : built.suggested_energy;
  return { contract: { index, subindex }, receiveName: built.receive_name, maxEnergy, parameters, parameterSchema: Buffer.from(schemaBytes).toString('base64') };
}

/**
 * Waits for a transaction a wallet says it sent, and checks it is the call that was asked for:
 * sent by `sender`, to the same contract and entrypoint, with the same parameter, and accepted.
 * Returns the hash. Throws with a reason otherwise.
 */
export async function confirmWalletCall(hash: string, built: BuiltCall, sender: string): Promise<string> {
  if (!/^[0-9a-f]{64}$/i.test(hash)) throw new Error('That is not a transaction hash.');
  const outcome = await client.waitForTransactionFinalization(TransactionHash.fromHexString(hash), 90_000);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const summary = outcome.summary as any;
  if (summary.type !== 'accountTransaction') throw new Error('That transaction is not an account transaction.');
  const from = typeof summary.sender === 'string' ? summary.sender : summary.sender?.address;
  if (from !== sender) throw new Error('That transaction was sent by a different account.');
  if (summary.transactionType === 'failed') throw new Error(`${built.receive_name} was rejected by the chain: ${JSON.stringify(summary.rejectReason, (_k, x) => (typeof x === 'bigint' ? x.toString() : x))}`);
  if (summary.transactionType !== 'update') throw new Error('That transaction is not a contract call.');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const updated = (summary.events as any[] | undefined)?.find((event) => event.tag === 'Updated');
  const index = Number(updated?.address?.index);
  const receive = typeof updated?.receiveName === 'string' ? updated.receiveName : updated?.receiveName?.value;
  const message = typeof updated?.message === 'string' ? updated.message : updated?.message?.buffer ? Buffer.from(updated.message.buffer).toString('hex') : undefined;
  if (index !== built.contract_address.index || receive !== built.receive_name) throw new Error('That transaction called something else.');
  if (message !== undefined && message.toLowerCase() !== built.parameter_hex.toLowerCase()) throw new Error('That transaction carried different values from the ones asked for.');
  return hash.toLowerCase();
}

/** True when `signature` is the account's own signature over `message` (what the wallet's signMessage makes). */
export async function verifyAccountSignature(address: string, message: string, signature: unknown): Promise<boolean> {
  try {
    const info = await client.getAccountInfo(AccountAddress.fromBase58(address));
    return await verifyMessageSignature(message, signature as AccountTransactionSignature, info);
  } catch {
    return false;
  }
}
