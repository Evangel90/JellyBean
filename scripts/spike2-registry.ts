// Spikes 2 and 4: register a child agent on the testnet registry under the parent's account,
// write its rules on chain, bind the agent's own account as its paying wallet, and read it all back
// the way an outside merchant would.
import fs from 'node:fs';
import path from 'node:path';
import {
  RULE_KEYS,
  SECRETS_DIR,
  account,
  explorerTx,
  getRule,
  registry,
  sendBuilt,
  setRule,
  signRaw,
  textHex,
} from '@jellybean/concordium';

const parent = account('parent');
const agent = account('agent1');
const stateFile = path.join(SECRETS_DIR, 'spike-agent.json');
const state: { tokenId?: string; txs: Record<string, string> } = fs.existsSync(stateFile)
  ? JSON.parse(fs.readFileSync(stateFile, 'utf8'))
  : { txs: {} };
const save = () => fs.writeFileSync(stateFile, JSON.stringify(state, null, 2));
const show = (label: string, value: unknown) => console.log(`${label}: ${JSON.stringify(value, null, 1)}`);

const ownedIds = async () =>
  ((await registry<any>('agents_by_owner', { owner_account: parent.address })).agents ?? []).map((a: any) =>
    String(a.token_id),
  );

if (!state.tokenId) {
  console.log('1) Register the agent with its rules');
  const before = new Set(await ownedIds());
  const built = await registry('build_register', {
    sender: parent.address,
    initial_metadata: [
      { key: RULE_KEYS.ageBand, value_hex: textHex('8-12') },
      { key: RULE_KEYS.maxPerPurchase, value_hex: textHex('2000000') },
      { key: RULE_KEYS.paused, value_hex: textHex('0') },
    ],
  });
  state.txs.register = await sendBuilt(built, parent);
  console.log(`   ${explorerTx(state.txs.register)}`);
  for (let i = 0; i < 30 && !state.tokenId; i++) {
    state.tokenId = (await ownedIds()).find((id: string) => !before.has(id));
    if (!state.tokenId) await new Promise((r) => setTimeout(r, 3000));
  }
  if (!state.tokenId) throw new Error('Registered, but the new token id did not show up in the index');
  save();
}
const tokenId = state.tokenId;
console.log(`   token id: ${tokenId}`);

if (!state.txs.setAgentWallet) {
  console.log('\n2) Bind the agent account as the paying wallet');
  const deadline = Date.now() + 10 * 60_000;
  const canonical = await registry<any>('set_agent_wallet_canonical_bytes', {
    token_id: tokenId,
    new_wallet: agent.address,
    deadline_unix_ms: deadline,
  });
  const hex: string | undefined = canonical.canonical_bytes_hex ?? canonical.bytes_hex ?? canonical.message_hex ?? canonical.hex;
  if (!hex) {
    show('   unexpected canonical bytes response', canonical);
    throw new Error('Could not find the bytes to sign');
  }
  const signature = signRaw(agent.signingKey, Buffer.from(hex, 'hex'));
  const built = await registry('build_set_agent_wallet', {
    token_id: tokenId,
    new_wallet: agent.address,
    deadline_unix_ms: deadline,
    signature_hex: signature,
    sender: parent.address,
  });
  state.txs.setAgentWallet = await sendBuilt(built, parent);
  save();
  console.log(`   ${explorerTx(state.txs.setAgentWallet)}`);
}

console.log('\n3) Parent pauses, then unpauses, the agent');
const pauseTx = await setRule(parent, tokenId, RULE_KEYS.paused, '1');
console.log(`   paused:   ${explorerTx(pauseTx)}  -> reads "${await getRule(tokenId, RULE_KEYS.paused)}"`);
const unpauseTx = await setRule(parent, tokenId, RULE_KEYS.paused, '0');
console.log(`   unpaused: ${explorerTx(unpauseTx)}  -> reads "${await getRule(tokenId, RULE_KEYS.paused)}"`);

console.log('\n4) What a merchant sees');
const record = await registry<any>('agent_of', { token_id: tokenId });
show('   agent_of', record);
show('   is_active', await registry('is_active', { token_id: tokenId }));
show('   agent wallet', await registry('get_agent_wallet', { token_id: tokenId }));
for (const key of [RULE_KEYS.ageBand, RULE_KEYS.maxPerPurchase, RULE_KEYS.paused]) {
  console.log(`   ${key} = ${await getRule(tokenId, key)}`);
}
const badge = record.token_address ?? record.agent?.token_address;
if (badge) show('   check_badge', await registry('check_badge', { id: badge }));
