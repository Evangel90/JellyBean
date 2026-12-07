// Simulated chain for demo sandboxes.
//
// A sandbox is a private copy of the demo family for one visitor. Inside it, every read still comes
// from Concordium (and Sepolia), but nothing is ever sent: each transaction is applied to a ledger
// kept in the sandbox's own folder instead. Reads are the real value with the ledger laid over it,
// so a simulated top-up shows in the jar, a simulated pause stops the shop, and a simulated purchase
// shows in the timeline. Hashes of simulated transactions start with `sim-`.
//
// The ledger is active for code running inside `withSim` (AsyncLocalStorage, so it follows every
// await and every job started from there). The functions that would send something check
// `simLedger()` first; `refuseRealSend` is the backstop on every real send path.
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { AccountAddress, buildBasicAccountSigner } from '@concordium/web-sdk';
import type { JellyMemo } from './memo.ts';

export const SIM_PREFIX = 'sim-';
export const isSimHash = (hash: unknown): boolean => typeof hash === 'string' && hash.startsWith(SIM_PREFIX);

/** One simulated memo transfer (a zero amount for refusal and audit records). */
export interface SimTransfer {
  hash: string;
  time: string;
  from: string;
  to: string;
  amountMicroCcd: string;
  memo?: JellyMemo;
}

/** A registry record created inside the sandbox. */
export interface SimAgent {
  token_id: string;
  token_address: string;
  owner_account: string;
  agent_wallet: string | null;
  status: string;
  registered_at: string;
  external_reference?: unknown;
}

interface SimState {
  v: 1;
  created: string;
  /** Change to each account's CCD balance, in microCCD. */
  balances: Record<string, string>;
  /** Change to each Ethereum address's test-USDC balance, in units of 10^-6. */
  usdc: Record<string, string>;
  /** Rules written in the sandbox, by token id then key. */
  rules: Record<string, Record<string, string>>;
  /** Changes to existing registry records (status, wallet, external reference), by token id. */
  records: Record<string, Partial<SimAgent>>;
  /** Agents registered in the sandbox. */
  agents: Record<string, SimAgent>;
  /** Accounts created in the sandbox, by name. The key is real, so the agent can sign, but the account is not on chain. */
  accounts: Record<string, { address: string; signingKey: string }>;
  transfers: SimTransfer[];
  nextToken: number;
}

/** How long a simulated transaction "takes", so pages that wait for one still show their waiting state. */
const SEND_DELAY_MS = Number(process.env.JB_SIM_DELAY_MS ?? 1200);
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const simHash = () => SIM_PREFIX + randomBytes(30).toString('hex');
const add = (a: string | undefined, b: bigint) => (BigInt(a ?? '0') + b).toString();
const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const base58 = (n: number) => Array.from(randomBytes(n), (b) => BASE58[b % 58]).join('');

export class SimLedger {
  private state: SimState;

  constructor(readonly file: string) {
    this.state = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as SimState) : SimLedger.empty();
  }

  static empty(): SimState {
    return { v: 1, created: new Date().toISOString(), balances: {}, usdc: {}, rules: {}, records: {}, agents: {}, accounts: {}, transfers: [], nextToken: 900_001 };
  }

  private save(): void {
    const tmp = join(dirname(this.file), `.sim.${process.pid}.${randomBytes(4).toString('hex')}.tmp`);
    writeFileSync(tmp, JSON.stringify(this.state), { mode: 0o600 });
    renameSync(tmp, this.file);
  }

  // ---- accounts ---------------------------------------------------------------------------

  /** True for an account that exists only in this sandbox. */
  isSimAccount(address: string): boolean {
    return Object.values(this.state.accounts).some((a) => a.address === address);
  }

  accountNamed(name: string) {
    const entry = this.state.accounts[name];
    if (!entry) return undefined;
    return { name, address: entry.address, accountAddress: AccountAddress.fromBase58(entry.address), signingKey: entry.signingKey, signer: buildBasicAccountSigner(entry.signingKey) };
  }

  nameOfAddress(address: string): string | undefined {
    return Object.entries(this.state.accounts).find(([, a]) => a.address === address)?.[0];
  }

  /** Makes an account that exists only here: a real key pair and a well-formed address that is on no chain. */
  async createAccount(name: string): Promise<{ name: string; address: string; credNumber: number; transaction: string }> {
    const existing = this.state.accounts[name];
    if (existing) return { name, address: existing.address, credNumber: -1, transaction: simHash() };
    await sleep(SEND_DELAY_MS);
    const address = AccountAddress.fromBuffer(new Uint8Array(randomBytes(32)).buffer).address;
    this.state.accounts[name] = { address, signingKey: randomBytes(32).toString('hex') };
    this.save();
    return { name, address, credNumber: -1, transaction: simHash() };
  }

  // ---- CCD --------------------------------------------------------------------------------

  /** The real balance (zero for a sandbox account) with the sandbox's changes applied. */
  async balance(address: string, real: () => Promise<bigint>): Promise<bigint> {
    const base = this.isSimAccount(address) ? 0n : await real();
    const value = base + BigInt(this.state.balances[address] ?? '0');
    return value < 0n ? 0n : value;
  }

  /** Moves CCD inside the sandbox. Refuses, as the chain would, when the sender does not have it. */
  async transfer(from: string, to: string, amount: bigint, memo: JellyMemo | undefined, realBalance: (address: string) => Promise<bigint>): Promise<string> {
    if (amount < 0n) throw new Error('Transaction rejected: amount too large');
    if (amount > 0n) {
      const have = await this.balance(from, () => realBalance(from));
      if (have < amount) throw new Error(`Transaction rejected: {"tag":"AmountTooLarge","contents":[${JSON.stringify(from)},"${amount}"]}`);
    }
    await sleep(SEND_DELAY_MS);
    const hash = simHash();
    this.state.balances[from] = add(this.state.balances[from], -amount);
    this.state.balances[to] = add(this.state.balances[to], amount);
    this.state.transfers.push({ hash, time: new Date().toISOString(), from, to, amountMicroCcd: amount.toString(), ...(memo ? { memo } : {}) });
    if (this.state.transfers.length > 2000) this.state.transfers.splice(0, this.state.transfers.length - 2000);
    this.save();
    return hash;
  }

  /** Simulated transfers into or out of one account, oldest first. */
  transfersOf(address: string): SimTransfer[] {
    return this.state.transfers.filter((t) => t.from === address || t.to === address);
  }

  // ---- test USDC on Ethereum --------------------------------------------------------------

  async usdcBalance(address: string, real: () => Promise<bigint>): Promise<bigint> {
    const key = address.toLowerCase();
    const value = (await real().catch(() => 0n)) + BigInt(this.state.usdc[key] ?? '0');
    return value < 0n ? 0n : value;
  }

  async usdcTransfer(from: string, to: string, amount: bigint, real: (address: string) => Promise<bigint>): Promise<string> {
    const have = await this.usdcBalance(from, () => real(from));
    if (have < amount) throw new Error('transfer amount exceeds balance');
    await sleep(SEND_DELAY_MS);
    this.state.usdc[from.toLowerCase()] = add(this.state.usdc[from.toLowerCase()], -amount);
    this.state.usdc[to.toLowerCase()] = add(this.state.usdc[to.toLowerCase()], amount);
    this.save();
    return `${SIM_PREFIX}0x${randomBytes(32).toString('hex')}`;
  }

  // ---- the Agent Registry -----------------------------------------------------------------

  /**
   * Answers a registry tool call inside the sandbox. `real` asks the registry service. Tools that
   * build a contract call return a placeholder that `applyBuilt` understands; nothing is built for real.
   */
  async registry(tool: string, args: Record<string, unknown>, real: () => Promise<any>): Promise<any> {
    const token = args.token_id != null ? String(args.token_id) : undefined;
    const mine = token ? this.state.agents[token] : undefined;

    if (tool.startsWith('build_') && tool !== 'build_cis8_canonical_bytes') {
      return { contract_address: { index: -1, subindex: 0 }, receive_name: `sim.${tool}`, parameter_hex: Buffer.from(JSON.stringify(args)).toString('hex'), suggested_energy: 0 };
    }
    if (tool === 'set_agent_wallet_canonical_bytes' || tool === 'build_cis8_canonical_bytes') {
      // Signed by the agent's key as usual; the signature is only checked by the chain, which never sees it.
      return { canonical_bytes_hex: '00', bytes_hex: '00' };
    }
    switch (tool) {
      case 'get_metadata': {
        const set = token ? this.state.rules[token]?.[String(args.key)] : undefined;
        if (set !== undefined) return { value_hex: Buffer.from(set, 'utf8').toString('hex'), value_text: set };
        return mine ? null : real();
      }
      case 'agent_of':
        return mine ? { network: 'testnet', ...mine, token_id_u64: Number(mine.token_id) } : this.patch(await real());
      case 'agent_by_token_address': {
        const hit = Object.values(this.state.agents).find((a) => a.token_address === args.token_address);
        return hit ? { network: 'testnet', ...hit, token_id_u64: Number(hit.token_id) } : this.patch(await real());
      }
      case 'is_active': {
        const record = mine ?? (token ? { ...this.state.records[token] } : undefined);
        if (record?.status) return { exists: true, status: record.status, active: record.status === 'Active' };
        return real();
      }
      case 'get_agent_wallet': {
        const wallet = mine ? mine.agent_wallet : token ? this.state.records[token]?.agent_wallet : undefined;
        return wallet !== undefined ? { agent_wallet: wallet } : real();
      }
      case 'agents_by_owner': {
        const res = (await real()) ?? { agents: [] };
        const agents = [...(res.agents ?? []).map((a: any) => this.patch(a)), ...Object.values(this.state.agents).filter((a) => a.owner_account === args.owner_account).map((a) => ({ network: 'testnet', ...a, token_id: Number(a.token_id) }))];
        return { ...res, agents, count: agents.length, total: agents.length };
      }
      case 'agent_history':
        return mine ? { network: 'testnet', count: 0, events: [] } : real();
      default:
        return real();
    }
  }

  /** A real registry record with the sandbox's changes to it applied. */
  private patch<T>(record: T): T {
    const token = (record as any)?.token_id;
    const change = token != null ? this.state.records[String(token)] : undefined;
    return change ? { ...record, ...change } : record;
  }

  /** "Sends" a call that `registry` built in the sandbox, applying what it would have done. */
  async applyBuilt(receiveName: string, parameterHex: string): Promise<string> {
    const tool = receiveName.slice('sim.'.length);
    const args = JSON.parse(Buffer.from(parameterHex, 'hex').toString('utf8')) as Record<string, any>;
    const token = args.token_id != null ? String(args.token_id) : undefined;
    await sleep(SEND_DELAY_MS);
    const record = (id: string) => (this.state.agents[id] ?? (this.state.records[id] ??= {})) as Partial<SimAgent>;
    switch (tool) {
      case 'build_register': {
        const id = String(this.state.nextToken++);
        this.state.agents[id] = {
          token_id: id,
          token_address: `Sim${base58(18)}`,
          owner_account: String(args.sender),
          agent_wallet: null,
          status: 'Active',
          registered_at: new Date().toISOString(),
        };
        for (const { key, value_hex } of (args.initial_metadata ?? []) as { key: string; value_hex: string }[]) {
          (this.state.rules[id] ??= {})[key] = Buffer.from(value_hex, 'hex').toString('utf8');
        }
        break;
      }
      case 'build_set_metadata':
        (this.state.rules[token!] ??= {})[String(args.key)] = Buffer.from(String(args.value_hex), 'hex').toString('utf8');
        break;
      case 'build_set_agent_wallet':
        record(token!).agent_wallet = String(args.new_wallet);
        break;
      case 'build_revoke':
        record(token!).status = 'Revoked';
        break;
      case 'build_set_external_reference':
        record(token!).external_reference = args.external_reference;
        break;
      default:
        // Anything else (registering an Ethereum key in the CIS-8 contract, for one) changes nothing the app reads back from the registry.
        break;
    }
    this.save();
    return simHash();
  }
}

const active = new AsyncLocalStorage<SimLedger>();

/** The sandbox ledger for the code running now, or undefined outside a sandbox. */
export const simLedger = (): SimLedger | undefined => active.getStore();

/** Runs `work` inside a sandbox: every transaction it sends goes to `ledger`. */
export function withSim<T>(ledger: SimLedger, work: () => T): T {
  return active.run(ledger, work);
}

/** Backstop on every path that sends to a real chain: inside a sandbox it throws instead. */
export function refuseRealSend(what: string): void {
  if (active.getStore()) throw new Error(`demo sandbox: ${what} would have sent a real transaction, so it was stopped.`);
}
