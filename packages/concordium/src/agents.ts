// Creating a child agent: a new account from the platform identity (the agent's wallet), then a
// registry token owned by the parent with the rules as on-chain metadata and that account bound
// as the paying wallet. Same sequence as scripts/accounts.ts and scripts/spike2-registry.ts.
import fs from 'node:fs';
import path from 'node:path';
import {
  AccountAddress,
  AttributesKeys,
  TransactionExpiry,
  createCredentialPayloadNoSeed,
  getAccountAddress,
  serializeCredentialDeploymentPayload,
  signCredentialTransaction,
} from '@concordium/web-sdk';
import { WALLET_PROXY, client, getJson } from './chain.ts';
import { RULE_KEYS, registry, sendBuilt, signRaw, textHex, type BuiltCall } from './registry.ts';
import { walletRefusal } from './walletcall.ts';
import { refuseRealSend, simLedger } from './sim.ts';
import { CODE_URI_FILE, SECRETS_DIR, WALLET_FILE, account, hdWallet, loadState, type Account, type WalletState } from './wallet.ts';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface CreatedAccount {
  name: string;
  address: string;
  credNumber: number;
  /** Hash of the credential deployment, when this call deployed it. */
  transaction?: string;
}

/** Adds one account to .secrets/wallet.json without dropping any entry another writer added meanwhile. */
function recordAccount(name: string, entry: { address: string; credNumber: number }): void {
  const fresh = loadState();
  if (!fresh?.seedPhrase) throw new Error('The dev wallet file is missing or unreadable; nothing was written.');
  const taken = Object.entries(fresh.accounts).find(([other, a]) => other !== name && a.credNumber === entry.credNumber);
  if (taken) throw new Error(`Credential number ${entry.credNumber} is already recorded for "${taken[0]}".`);
  fresh.accounts[name] = entry;
  // Write beside the file and rename, so a reader never sees half a file.
  const tmp = path.join(SECRETS_DIR, `.wallet.${process.pid}.tmp`);
  fs.writeFileSync(tmp, JSON.stringify(fresh, null, 2), { mode: 0o600 });
  fs.chmodSync(tmp, 0o600);
  fs.renameSync(tmp, WALLET_FILE);
}

const accountExists = async (address: string) => {
  try {
    await client.getAccountInfo(AccountAddress.fromBase58(address));
    return true;
  } catch (err) {
    if (/not.?found|could not find|unknown account/i.test(String((err as Error).message ?? err))) return false;
    throw err;
  }
};

// Two creations at once would pick the same credential number.
let creating: Promise<unknown> = Promise.resolve();

/**
 * Creates a new account from the dev identity under the next free credential number and saves it
 * in .secrets/wallet.json as `name`. Deploying a credential costs nothing, and the account starts
 * with zero CCD. Calling again with a name that exists returns that account.
 */
export function createAgentAccount(name: string): Promise<CreatedAccount> {
  // In a demo sandbox the account exists only there.
  const sim = simLedger();
  if (sim) return sim.createAccount(name);
  const next = creating.then(() => deployAccount(name), () => deployAccount(name));
  creating = next.catch(() => undefined);
  return next;
}

async function deployAccount(name: string): Promise<CreatedAccount> {
  const state = loadState();
  if (!state || !fs.existsSync(CODE_URI_FILE)) throw new Error('No dev identity found. Run "pnpm identity" first.');
  const existing = state.accounts[name];
  if (existing) return { name, ...existing };

  const credNumber = Math.max(-1, ...Object.values(state.accounts).map((a) => a.credNumber)) + 1;
  const codeUri = fs.readFileSync(CODE_URI_FILE, 'utf8').trim();
  const [identity, globalContext, idps] = await Promise.all([
    getJson<any>(codeUri),
    client.getCryptographicParameters(),
    getJson<any[]>(`${WALLET_PROXY}/v1/ip_info`),
  ]);
  if (identity.status !== 'done') throw new Error(`The dev identity is not ready (status: ${identity.status}).`);
  const idp = idps.find((i) => i.ipInfo.ipIdentity === state.ip);
  if (!idp) throw new Error(`Identity provider ${state.ip} was not found on this network.`);

  const expiry = TransactionExpiry.fromDate(new Date(Date.now() + 360_000));
  const payload = credentialPayload(state, credNumber, identity.token.identityObject.value, globalContext, idp, expiry);
  const address = getAccountAddress(payload.unsignedCdi.credId).address;

  // An earlier attempt may have deployed this credential and stopped before saving it.
  if (await accountExists(address)) {
    recordAccount(name, { address, credNumber });
    return { name, address, credNumber };
  }
  const wallet = hdWallet(state);
  const signingKey = wallet.getAccountSigningKey(state.ip, state.identityIndex, credNumber).toString('hex');
  refuseRealSend('creating an account');
  const signature = await signCredentialTransaction(payload, signingKey);
  const hash = await client.sendCredentialDeploymentTransaction(serializeCredentialDeploymentPayload([signature], payload), expiry);
  await client.waitForTransactionFinalization(hash);
  if (!(await accountExists(address))) throw new Error('The new account was not created on chain. Nothing was saved; try again.');
  recordAccount(name, { address, credNumber });
  return { name, address, credNumber, transaction: hash.toString() };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function credentialPayload(state: WalletState, credNumber: number, idObject: any, globalContext: any, idp: any, expiry: TransactionExpiry.Type) {
  const wallet = hdWallet(state);
  const attributeNames = Object.keys(AttributesKeys).filter((k) => isNaN(Number(k)));
  const attributeRandomness = Object.fromEntries(
    attributeNames.map((k) => [
      k,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      wallet.getAttributeCommitmentRandomness(state.ip, state.identityIndex, credNumber, (AttributesKeys as any)[k]).toString('hex'),
    ]),
  );
  return createCredentialPayloadNoSeed(
    {
      revealedAttributes: [],
      idObject,
      globalContext,
      credNumber,
      ipInfo: idp.ipInfo,
      arsInfos: idp.arsInfos,
      attributeRandomness,
      credentialPublicKeys: {
        keys: { 0: { schemeId: 'Ed25519', verifyKey: wallet.getAccountPublicKey(state.ip, state.identityIndex, credNumber).toString('hex') } },
        threshold: 1,
      },
      idCredSec: wallet.getIdCredSec(state.ip, state.identityIndex).toString('hex'),
      prfKey: wallet.getPrfKey(state.ip, state.identityIndex).toString('hex'),
      sigRetrievelRandomness: wallet.getSignatureBlindingRandomness(state.ip, state.identityIndex).toString('hex'),
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any,
    expiry,
  );
}

/** The dev wallet account with this address, e.g. to sign payments for an agent whose wallet the registry names. */
export function accountByAddress(address: string): Account | undefined {
  const simulated = simLedger()?.nameOfAddress(address);
  if (simulated) return account(simulated);
  const name = Object.entries(loadState()?.accounts ?? {}).find(([, a]) => a.address === address)?.[0];
  return name ? account(name) : undefined;
}

/** Where a registration has got to. Pass it back as `resume` to continue instead of starting again. */
export interface RegisterProgress {
  /** Token ids the owner held before registering; the new one is the id that is not in here. */
  before?: string[];
  registerTx?: string;
  tokenId?: string;
  walletTx?: string;
  badge?: string;
}

export interface RegisteredAgent {
  tokenId: string;
  badge: string | null;
  transactions: { register?: string; setAgentWallet?: string };
}

/** Other senders may use the same account at the same moment; a taken nonce is worth one more try. */
async function sendWithRetry(build: () => Promise<BuiltCall>, sender: Account): Promise<string> {
  try {
    return await sendBuilt(await build(), sender);
  } catch (err) {
    // A parent who said no in their wallet is not asked again.
    if (walletRefusal(err) || !/nonce|duplicate/i.test(String((err as Error).message ?? err))) throw err;
    await sleep(4000);
    return sendBuilt(await build(), sender);
  }
}

/**
 * Registers an agent token owned by `owner` with its rules as initial metadata, then binds
 * `agentAccount` as the paying wallet: the agent key signs the wallet proof, the owner submits it.
 */
export async function registerAgent(
  input: {
    owner: Account;
    agentAccount: Account;
    ageBand: string;
    maxPerPurchaseMicroCcd: string;
    /** Transaction hash of the owner's 18+ attestation. With it, the agent is verified from its first transaction. */
    adultProof?: string;
  },
  opts: {
    resume?: RegisterProgress;
    onProgress?: (progress: RegisterProgress) => void;
    /** Wraps each of the owner's two transactions, so a caller can name them (for a wallet prompt). */
    around?: (step: 'register' | 'wallet', send: () => Promise<string>) => Promise<string>;
  } = {},
): Promise<RegisteredAgent> {
  const { owner, agentAccount } = input;
  const progress: RegisterProgress = { ...opts.resume };
  const report = () => opts.onProgress?.({ ...progress });
  const around = opts.around ?? ((_step, send) => send());
  const ownedIds = async () =>
    ((await registry<any>('agents_by_owner', { owner_account: owner.address })).agents ?? []).map((a: any) => String(a.token_id)) as string[];

  if (!progress.tokenId) {
    if (!progress.registerTx) {
      progress.before = await ownedIds();
      progress.registerTx = await around('register', () =>
        sendWithRetry(
          () =>
            registry<BuiltCall>('build_register', {
              sender: owner.address,
              initial_metadata: [
                { key: RULE_KEYS.ageBand, value_hex: textHex(input.ageBand) },
                { key: RULE_KEYS.maxPerPurchase, value_hex: textHex(input.maxPerPurchaseMicroCcd) },
                { key: RULE_KEYS.paused, value_hex: textHex('0') },
                ...(input.adultProof ? [{ key: RULE_KEYS.adultProof, value_hex: textHex(input.adultProof) }] : []),
              ],
            }),
          owner,
        ),
      );
      report();
    }
    // The registry's index lags the chain by a few seconds.
    const before = new Set(progress.before ?? []);
    for (let i = 0; i < 30 && !progress.tokenId; i++) {
      progress.tokenId = (await ownedIds()).find((id) => !before.has(id));
      if (!progress.tokenId) await sleep(3000);
    }
    if (!progress.tokenId) throw new Error('The agent was registered, but its number has not shown up in the registry yet. Try again in a minute.');
    report();
  }
  const tokenId = progress.tokenId;

  if (!progress.walletTx) {
    const current = await registry<{ agent_wallet: string | null }>('get_agent_wallet', { token_id: tokenId });
    if (current.agent_wallet !== agentAccount.address) {
      progress.walletTx = await around('wallet', () => sendWithRetry(async () => {
        const deadline = Date.now() + 10 * 60_000;
        const canonical = await registry<any>('set_agent_wallet_canonical_bytes', {
          token_id: tokenId,
          new_wallet: agentAccount.address,
          deadline_unix_ms: deadline,
        });
        const hex: string | undefined = canonical.canonical_bytes_hex ?? canonical.bytes_hex ?? canonical.message_hex ?? canonical.hex;
        if (!hex) throw new Error('The registry did not return the wallet proof to sign.');
        return registry<BuiltCall>('build_set_agent_wallet', {
          token_id: tokenId,
          new_wallet: agentAccount.address,
          deadline_unix_ms: deadline,
          signature_hex: signRaw(agentAccount.signingKey, Buffer.from(hex, 'hex')),
          sender: owner.address,
        });
      }, owner));
      report();
    }
  }

  for (let i = 0; i < 5 && !progress.badge; i++) {
    const record = await registry<any>('agent_of', { token_id: tokenId });
    progress.badge = record?.token_address ?? record?.agent?.token_address;
    if (!progress.badge) await sleep(2000);
  }
  report();
  return { tokenId, badge: progress.badge ?? null, transactions: { register: progress.registerTx, setAgentWallet: progress.walletTx } };
}
