import { describe, expect, it } from 'vitest';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import {
  addressOfPublicKey,
  agentOfEthAddress,
  agentOfEthKey,
  ethAddressOf,
  externalReference,
  publicKeyFromSignedMessage,
  type RegistryCall,
} from './resolve.ts';

const signer = privateKeyToAccount(generatePrivateKey());
const publicKey = signer.publicKey.slice(2);
const other = privateKeyToAccount(generatePrivateKey());
const record = {
  token_id: 1645,
  token_address: 'badge-1645',
  owner_account: 'parent',
  agent_wallet: 'ccd-wallet',
  status: 'Active',
  external_reference: externalReference(publicKey),
};

/** A registry that answers from memory and counts what it was asked. */
function fake(opts: { record?: unknown; keyOwner?: string | null; keyStatus?: string; owned?: number[] } = {}) {
  const calls: string[] = [];
  const agent = 'record' in opts ? opts.record : record;
  const call = (async (tool: string, args: any = {}) => {
    calls.push(tool);
    if (tool === 'agent_of') return String(args.token_id) === '1645' ? agent : { ...record, token_id: args.token_id, token_address: 'other', external_reference: undefined };
    if (tool === 'agent_by_token_address') return agent;
    if (tool === 'agent_by_external_reference') return args.external_reference.key.public_key_hex === publicKey ? agent : null;
    if (tool === 'owner_of_key') return opts.keyOwner === null ? null : { owner: opts.keyOwner ?? 'parent', status: opts.keyStatus ?? 'Active' };
    if (tool === 'agents_by_owner') return { agents: (opts.owned ?? [1628, 1645]).map((token_id) => ({ token_id })) };
    throw new Error(`unexpected tool ${tool}`);
  }) as RegistryCall;
  return { call, calls };
}

describe('reading the link from chain', () => {
  it('derives the address from the stored public key', async () => {
    expect(addressOfPublicKey(publicKey)).toBe(signer.address);
    expect(addressOfPublicKey(publicKey.slice(2))).toBeNull();
    expect(await ethAddressOf('1645', fake().call)).toBe(signer.address);
  });

  it('says null for an agent with no link, or a link that is not an Ethereum key', async () => {
    expect(await ethAddressOf('1645', fake({ record: { ...record, external_reference: undefined } }).call)).toBeNull();
    expect(await ethAddressOf('1645', fake({ record: null }).call)).toBeNull();
    const solana = { ...record, external_reference: { ...record.external_reference, key: { namespace: 'solana:x', key_type: 'ed25519', public_key_hex: 'ab'.repeat(32) } } };
    expect(await ethAddressOf('1645', fake({ record: solana }).call)).toBeNull();
    const elsewhere = { ...record, external_reference: { ...record.external_reference, contract_address: { index: 1, subindex: 0 } } };
    expect(await ethAddressOf('1645', fake({ record: elsewhere }).call)).toBeNull();
  });

  it('resolves a public key to its agent only while the owner still controls the key', async () => {
    expect(await agentOfEthKey(publicKey, fake().call)).toMatchObject({ tokenId: '1645', badge: 'badge-1645', address: signer.address, owner: 'parent' });
    expect(await agentOfEthKey(publicKey, fake({ keyOwner: 'someone-else' }).call)).toBeNull();
    expect(await agentOfEthKey(publicKey, fake({ keyStatus: 'Revoked' }).call)).toBeNull();
    expect(await agentOfEthKey(publicKey, fake({ keyOwner: null }).call)).toBeNull();
    expect(await agentOfEthKey(other.publicKey.slice(2), fake().call)).toBeNull();
  });
});

describe('agentOfEthAddress', () => {
  it('resolves with the payer\'s public key, in any letter case of the address', async () => {
    expect(await agentOfEthAddress(signer.address.toLowerCase(), { publicKey }, fake().call)).toMatchObject({ tokenId: '1645' });
  });

  it('ignores a public key that does not belong to the address', async () => {
    const registry = fake();
    expect(await agentOfEthAddress(other.address, { publicKey }, registry.call)).toBeNull();
    expect(registry.calls).toEqual([]);
  });

  it('resolves with the badge only if the badge is linked to that address', async () => {
    expect(await agentOfEthAddress(signer.address, { badge: 'badge-1645' }, fake().call)).toMatchObject({ tokenId: '1645' });
    expect(await agentOfEthAddress(other.address, { badge: 'badge-1645' }, fake().call)).toBeNull();
  });

  it('looks through one owner\'s agents', async () => {
    expect(await agentOfEthAddress(signer.address, { owner: 'parent' }, fake().call)).toMatchObject({ tokenId: '1645' });
    expect(await agentOfEthAddress(signer.address, { owner: 'parent' }, fake({ owned: [1628] }).call)).toBeNull();
  });

  it('says null with nothing to go on, and for text that is not an address', async () => {
    expect(await agentOfEthAddress(signer.address, {}, fake().call)).toBeNull();
    expect(await agentOfEthAddress('not-an-address', { publicKey }, fake().call)).toBeNull();
  });

  it('gets the public key back from a signature', async () => {
    const signature = await signer.signMessage({ message: 'hello shop' });
    expect(await publicKeyFromSignedMessage('hello shop', signature)).toBe(publicKey);
  });
});
