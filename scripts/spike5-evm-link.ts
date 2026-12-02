// Spike 5: link an Ethereum key to a registered agent on Concordium testnet and resolve it both ways.
// Throwaway. The proper version is packages/evm. Every candidate call is simulated first
// (invokeContract costs nothing), so only calls the contract accepts are sent.
//   tsx scripts/spike5-evm-link.ts [tokenId]
import fs from 'node:fs';
import path from 'node:path';
import { ContractAddress, Parameter, ReceiveName, Energy } from '@concordium/web-sdk';
import { SECRETS_DIR, account, client, explorerTx, registry, sendBuilt, type BuiltCall } from '@jellybean/concordium';

// viem is a dependency of packages/evm only, so a script at the root loads it from there.
const { generatePrivateKey, privateKeyToAccount } = await import(new URL('../packages/evm/node_modules/viem/_esm/accounts/index.js', import.meta.url).href);

const tokenId = process.argv[2] ?? '1645';
const NAMESPACE = 'eip155:11155111';
const parent = account('parent');
const stateFile = path.join(SECRETS_DIR, 'spike-evm.json');
const state: { privateKey?: `0x${string}`; registerTx?: string; referenceTx?: string; keyShape?: string } = fs.existsSync(stateFile)
  ? JSON.parse(fs.readFileSync(stateFile, 'utf8'))
  : {};
const save = () => fs.writeFileSync(stateFile, JSON.stringify(state, null, 2), { mode: 0o600 });
if (!state.privateKey) {
  state.privateKey = generatePrivateKey();
  save();
}
const eth = privateKeyToAccount(state.privateKey) as { address: string; publicKey: string; signMessage(input: { message: string | { raw: string } }): Promise<string> };
console.log(`Ethereum address: ${eth.address}`);

const attempt = async <T = any>(label: string, tool: string, args: Record<string, unknown>): Promise<T | undefined> => {
  try {
    const out = await registry<T>(tool, args);
    console.log(`OK   ${label} ${tool} ${JSON.stringify(args)}\n     -> ${JSON.stringify(out).slice(0, 600)}`);
    return out;
  } catch (err) {
    console.log(`FAIL ${label} ${tool} ${JSON.stringify(args)}\n     -> ${(err as Error).message}`);
  }
};

/** Runs a built call on the node without sending it. */
async function simulate(built: BuiltCall): Promise<string> {
  const res: any = await client.invokeContract({
    invoker: parent.accountAddress,
    contract: ContractAddress.create(built.contract_address.index, built.contract_address.subindex),
    method: ReceiveName.fromString(built.receive_name),
    parameter: Parameter.fromHexString(built.parameter_hex),
    energy: Energy.create(built.suggested_energy),
  });
  return res.tag === 'success' ? 'success' : `failure ${JSON.stringify(res.reason, (_k, v) => (typeof v === 'bigint' ? v.toString() : v))}`;
}

const pub65 = eth.publicKey.slice(2);
const shapes: Record<string, string> = { 'uncompressed-65': pub65, 'raw-64': pub65.slice(2), 'address-20': eth.address.slice(2).toLowerCase() };
const keyOf = (shape: string) => ({ namespace: NAMESPACE, key_type: 'secp256k1-uncompressed', public_key_hex: shapes[shape] });

console.log('\n1) Bind the Ethereum key to the parent account in the external key registry (CIS-8)');
if (!state.registerTx) {
  let chosen: { shape: string; built: BuiltCall } | undefined;
  for (const shape of Object.keys(shapes)) {
    const canonical = await attempt<any>(`canonical ${shape}`, 'build_cis8_canonical_bytes', {
      concordium_account: parent.address,
      external_namespace: NAMESPACE,
      external_key_namespace: NAMESPACE,
      external_key_type: 'secp256k1-uncompressed',
      external_public_key_hex: shapes[shape],
      proof_scheme: 'ethereum-personal-sign',
    });
    if (!canonical) continue;
    const signature = await eth.signMessage({ message: { raw: `0x${canonical.bytes_hex}` } });
    const sig = signature.slice(2);
    const v01 = sig.slice(0, 128) + (parseInt(sig.slice(128), 16) - 27).toString(16).padStart(2, '0');
    // A signature over other bytes must be refused, or the simulation proves nothing.
    const wrong = (await eth.signMessage({ message: 'not the canonical bytes' })).slice(2);
    for (const [sigLabel, signature_hex] of [['v27', sig], ['v01', v01], ['rs64', sig.slice(0, 128)], ['wrong-message', wrong]] as const) {
      const built = await attempt<BuiltCall>(`${shape}/${sigLabel}`, 'build_cis8_register', {
        external_key: keyOf(shape),
        proof: { scheme: 'ethereum-personal-sign', signature_hex },
        sender: parent.address,
      });
      if (!built) continue;
      const result = await simulate(built);
      console.log(`     simulate ${shape}/${sigLabel}: ${result}`);
      if (result === 'success' && !chosen) chosen = { shape: `${shape}/${sigLabel}`, built };
    }
  }
  if (!chosen) throw new Error('No shape of key and signature was accepted by the contract in simulation. Nothing was sent.');
  if (process.env.SEND !== '1') {
    console.log(`\nWould send ${chosen.shape}. Set SEND=1 to send.`);
    process.exit(0);
  }
  state.keyShape = chosen.shape;
  state.registerTx = await sendBuilt(chosen.built, parent);
  save();
}
console.log(`   ${state.keyShape}: ${explorerTx(state.registerTx)}`);
const shape = state.keyShape!.split('/')[0];
await attempt('owner_of_key', 'owner_of_key', { external_key: keyOf(shape) });

console.log('\n2) Point the agent at that key (setExternalReference on the Agent Registry)');
const reference = { contract_address: { index: 12801, subindex: 0 }, kind: 'Cis8', key: keyOf(shape) };
if (!state.referenceTx) {
  const built = await attempt<BuiltCall>('reference', 'build_set_external_reference', { token_id: tokenId, external_reference: reference, sender: parent.address });
  if (!built) throw new Error('Could not build setExternalReference.');
  const result = await simulate(built);
  console.log(`     simulate: ${result}`);
  if (result !== 'success') throw new Error('The contract refused setExternalReference in simulation. Nothing was sent.');
  state.referenceTx = await sendBuilt(built, parent);
  save();
}
console.log(`   ${explorerTx(state.referenceTx)}`);

console.log('\n3) Read back');
await attempt('agent -> key', 'agent_of', { token_id: tokenId });
await attempt('key -> agent', 'agent_by_external_reference', { external_reference: reference });
await attempt('key -> owner', 'owner_of_key', { external_key: keyOf(shape) });
await attempt('wallet unchanged', 'get_agent_wallet', { token_id: tokenId });
