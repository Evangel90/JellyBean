// Checks, against testnet and without sending anything, that every kind of registry call a parent
// signs can be handed to a browser wallet: the JSON form must serialise back to the bytes that were built.
//   pnpm tsx scripts/check-wallet-calls.ts
import { RULE_KEYS, account, registry, signRaw, textHex, toWalletCall, type BuiltCall } from '@jellybean/concordium';

const parent = account('parent');
const tokenId = '1645';
// Any well-formed key will do for building: nothing is sent, so nothing checks who signed.
const agent = account('agent1');
const ethPublicKey = `04${'12'.repeat(64)}`;
const ethKey = { namespace: 'eip155:11155111', key_type: 'secp256k1-uncompressed', public_key_hex: ethPublicKey };

/** Linking the paying wallet: the agent's key signs the registry's canonical bytes, the parent submits them. */
async function setAgentWallet(): Promise<Record<string, unknown>> {
  const deadline = Date.now() + 10 * 60_000;
  const canonical = await registry<any>('set_agent_wallet_canonical_bytes', { token_id: tokenId, new_wallet: agent.address, deadline_unix_ms: deadline });
  const hex: string | undefined = canonical.canonical_bytes_hex ?? canonical.bytes_hex ?? canonical.message_hex ?? canonical.hex;
  if (!hex) throw new Error('The registry did not return the wallet proof to sign.');
  return { token_id: tokenId, new_wallet: agent.address, deadline_unix_ms: deadline, signature_hex: signRaw(agent.signingKey, Buffer.from(hex, 'hex')), sender: parent.address };
}

const calls: [string, Record<string, unknown> | (() => Promise<Record<string, unknown>>)][] = [
  ['build_register', { sender: parent.address, initial_metadata: [{ key: RULE_KEYS.ageBand, value_hex: textHex('8-12') }, { key: RULE_KEYS.maxPerPurchase, value_hex: textHex('2000000') }, { key: RULE_KEYS.paused, value_hex: textHex('0') }, { key: RULE_KEYS.adultProof, value_hex: textHex('cd'.repeat(32)) }] }],
  ['build_set_metadata', { sender: parent.address, token_id: tokenId, key: RULE_KEYS.paused, value_hex: textHex('1') }],
  ['build_revoke', { sender: parent.address, token_id: tokenId }],
  ['build_set_agent_wallet', setAgentWallet],
  // The two calls that link an Ethereum key (packages/evm/src/link.ts). The first goes to the key registry, a different contract.
  ['build_cis8_register', { external_key: ethKey, proof: { scheme: 'ethereum-personal-sign', signature_hex: 'ab'.repeat(65) }, sender: parent.address }],
  ['build_set_external_reference', { token_id: tokenId, external_reference: { contract_address: { index: Number(process.env.JB_CIS8_INDEX ?? 12801), subindex: 0 }, kind: 'Cis8', key: ethKey }, sender: parent.address }],
];
let failed = 0;
for (const [tool, args] of calls) {
  try {
    const built = await registry<BuiltCall>(tool, typeof args === 'function' ? await args() : args);
    // With the signer named, the energy offered is measured by a dry run (it stays as suggested when the dry run is refused).
    const call = await toWalletCall(built, parent.address);
    console.log(`ok    ${tool} -> ${call.receiveName}  energy ${call.maxEnergy} (suggested ${built.suggested_energy})  ${JSON.stringify(call.parameters).slice(0, 80)}`);
  } catch (err) {
    failed += 1;
    console.log(`FAIL  ${tool}: ${(err as Error).message.slice(0, 200)}`);
  }
}
process.exit(failed ? 1 : 0);
