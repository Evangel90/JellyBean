// Checks, against testnet and without sending anything, that every kind of registry call a parent
// signs can be handed to a browser wallet: the JSON form must serialise back to the bytes that were built.
//   pnpm tsx scripts/check-wallet-calls.ts
import { RULE_KEYS, account, registry, textHex, toWalletCall, type BuiltCall } from '@jellybean/concordium';

const parent = account('parent');
const calls: [string, Record<string, unknown>][] = [
  ['build_register', { sender: parent.address, initial_metadata: [{ key: RULE_KEYS.ageBand, value_hex: textHex('8-12') }, { key: RULE_KEYS.maxPerPurchase, value_hex: textHex('2000000') }, { key: RULE_KEYS.paused, value_hex: textHex('0') }, { key: RULE_KEYS.adultProof, value_hex: textHex('cd'.repeat(32)) }] }],
  ['build_set_metadata', { sender: parent.address, token_id: '1645', key: RULE_KEYS.paused, value_hex: textHex('1') }],
  ['build_revoke', { sender: parent.address, token_id: '1645' }],
];
let failed = 0;
for (const [tool, args] of calls) {
  try {
    const call = await toWalletCall(await registry<BuiltCall>(tool, args));
    console.log(`ok    ${tool} -> ${call.receiveName}  ${JSON.stringify(call.parameters).slice(0, 110)}`);
  } catch (err) {
    failed += 1;
    console.log(`FAIL  ${tool}: ${(err as Error).message.slice(0, 200)}`);
  }
}
process.exit(failed ? 1 : 0);
