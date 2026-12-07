// Linking an agent's Ethereum key to its Concordium identity. Two Concordium transactions from the
// agent's owner (the parent); nothing is sent on Ethereum.
//   1. CIS-8 registerExternalKey: the Ethereum key signs "this Concordium account controls me"
//      (EIP-191 personal sign over the registry's canonical bytes); the parent submits it.
//   2. CIS-8004 setExternalReference: the parent points the agent's record at that key.
// The agent's Concordium paying wallet is a different field and stays as it is.
import { ContractAddress, Energy, Parameter, ReceiveName } from '@concordium/web-sdk';
import { client, registry, sendBuilt, walletRefusal, type Account, type BuiltCall } from '@jellybean/concordium';
import { loadOrCreateEvmKey, personalSign } from './keys.ts';
import {
  EVM_KEY_TYPE,
  EVM_NAMESPACE,
  EVM_PROOF_SCHEME,
  ethKeyOf,
  externalKey,
  externalReference,
  type AgentWithReference,
} from './resolve.ts';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** What the contracts answer when they refuse, as seen on testnet. */
const REJECT_REASONS: Record<string, string> = {
  '-7100': 'the key registry did not accept the signature from the Ethereum key',
  '-7102': 'the key registry did not accept the shape of the public key',
  '-7201': 'only the owner of the agent can link a key to it',
  '-7204': 'this Ethereum key is already linked to another agent',
  '-7206': 'this Ethereum key is not bound to the owner in the key registry',
};

/** Runs a built call on a node without sending it, so a call the contract would refuse costs no fee. */
async function dryRun(built: BuiltCall, sender: Account): Promise<void> {
  // A call built in a demo sandbox is a placeholder for the sandbox's ledger: there is nothing to run.
  if (built.receive_name.startsWith('sim.')) return;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const result: any = await client.invokeContract({
    invoker: sender.accountAddress,
    contract: ContractAddress.create(built.contract_address.index, built.contract_address.subindex),
    method: ReceiveName.fromString(built.receive_name),
    parameter: Parameter.fromHexString(built.parameter_hex),
    energy: Energy.create(built.suggested_energy),
  });
  if (result.tag === 'success') return;
  const code = String(result.reason?.rejectReason ?? result.reason?.tag ?? 'unknown');
  throw new Error(`${built.receive_name} would be refused: ${REJECT_REASONS[code] ?? `reject code ${code}`}. Nothing was sent.`);
}

/** Other senders may use the same account at the same moment; a taken nonce is worth one more try. */
async function send(build: () => Promise<BuiltCall>, sender: Account): Promise<string> {
  const once = async () => {
    const built = await build();
    await dryRun(built, sender);
    return sendBuilt(built, sender);
  };
  try {
    return await once();
  } catch (err) {
    // A parent who said no in their wallet is not asked again.
    if (walletRefusal(err) || !/nonce|duplicate/i.test(String((err as Error).message ?? err))) throw err;
    await sleep(4000);
    return once();
  }
}

export interface LinkProgress {
  step: 'checking' | 'binding_key' | 'linking_agent' | 'confirming' | 'done';
  address?: string;
  /** CIS-8 registerExternalKey transaction, when this run sent it. */
  bindTransaction?: string;
  /** setExternalReference transaction, when this run sent it. */
  linkTransaction?: string;
}

export interface LinkResult {
  tokenId: string;
  address: string;
  publicKey: string;
  namespace: string;
  /** False when the agent was already linked to this key and nothing was sent. */
  changed: boolean;
  transactions: { bindKey?: string; linkAgent?: string };
}

/**
 * Links the agent's Ethereum key (created on first use) to the agent. `owner` must own the agent.
 * Safe to run again after a failure: each step first reads the chain and skips what is already done.
 * Never replaces a link to a different key, and never touches the Concordium wallet.
 */
export async function linkEthKey(input: { owner: Account; tokenId: string; /** Folder holding the family's Ethereum keys (default .secrets). */ keysDir?: string }, onProgress: (progress: LinkProgress) => void = () => {}): Promise<LinkResult> {
  const { owner, tokenId } = input;
  const progress: LinkProgress = { step: 'checking' };
  const report = (change: Partial<LinkProgress>) => onProgress({ ...Object.assign(progress, change) });
  report({});

  const record = await registry<AgentWithReference | null>('agent_of', { token_id: tokenId });
  if (!record) throw new Error(`Agent ${tokenId} is not in the registry.`);
  if (record.owner_account !== owner.address) throw new Error('Only the owner of the agent can link a key to it.');
  if (record.status !== 'Active') throw new Error('This agent has been revoked, so nothing can be linked to it.');
  const walletBefore = record.agent_wallet;

  const key = loadOrCreateEvmKey(tokenId, input.keysDir);
  report({ address: key.address });
  const transactions: LinkResult['transactions'] = {};
  const result = (changed: boolean): LinkResult => ({ tokenId, address: key.address, publicKey: key.publicKey, namespace: EVM_NAMESPACE, changed, transactions });

  const current = record.external_reference?.key?.public_key_hex?.toLowerCase();
  if (current && current !== key.publicKey) {
    throw new Error('This agent is already linked to a different external key. It was left as it is.');
  }

  // Step 1: the key says which Concordium account controls it.
  const registration = await registry<{ owner: string; status: string } | null>('owner_of_key', { external_key: externalKey(key.publicKey) });
  if (registration && registration.owner !== owner.address) throw new Error('This Ethereum key is already bound to another Concordium account.');
  if (!registration) {
    report({ step: 'binding_key' });
    transactions.bindKey = await send(async () => {
      const canonical = await registry<{ bytes_hex?: string }>('build_cis8_canonical_bytes', {
        concordium_account: owner.address,
        external_namespace: EVM_NAMESPACE,
        external_key_namespace: EVM_NAMESPACE,
        external_key_type: EVM_KEY_TYPE,
        external_public_key_hex: key.publicKey,
        proof_scheme: EVM_PROOF_SCHEME,
      });
      if (!canonical.bytes_hex) throw new Error('The registry did not return the bytes for the Ethereum key to sign.');
      return registry<BuiltCall>('build_cis8_register', {
        external_key: externalKey(key.publicKey),
        proof: { scheme: EVM_PROOF_SCHEME, signature_hex: await personalSign(tokenId, canonical.bytes_hex, input.keysDir) },
        sender: owner.address,
      });
    }, owner);
    report({ bindTransaction: transactions.bindKey });
  }

  // Step 2: the agent's record points at the key.
  if (current !== key.publicKey) {
    report({ step: 'linking_agent' });
    transactions.linkAgent = await send(
      () => registry<BuiltCall>('build_set_external_reference', { token_id: tokenId, external_reference: externalReference(key.publicKey), sender: owner.address }),
      owner,
    );
    report({ linkTransaction: transactions.linkAgent });
  }

  // Read it back from chain before saying it worked.
  report({ step: 'confirming' });
  let linked = await ethKeyOf(tokenId);
  for (let i = 0; i < 5 && linked?.address !== key.address; i++) {
    await sleep(2000);
    linked = await ethKeyOf(tokenId);
  }
  if (linked?.address !== key.address) throw new Error('The transactions went through, but the link does not show on chain yet. Try again in a minute.');
  const { agent_wallet } = await registry<{ agent_wallet: string | null }>('get_agent_wallet', { token_id: tokenId });
  if (agent_wallet !== walletBefore) throw new Error('The agent\'s Concordium wallet changed while linking. Check the agent before using it.');
  report({ step: 'done' });
  return result(Boolean(transactions.bindKey || transactions.linkAgent));
}

/** The transaction that set the agent's current link, from the registry's event index. Null if not found. */
export async function linkTransactionOf(tokenId: string): Promise<string | null> {
  const history = await registry<{ events?: { event_name?: string; tx_hash?: string }[] }>('agent_history', { token_id: tokenId, limit: 2000 });
  const set = (history.events ?? []).filter((e) => e.event_name === 'ExternalReferenceSet' && e.tx_hash);
  return set.at(-1)?.tx_hash ?? null;
}
