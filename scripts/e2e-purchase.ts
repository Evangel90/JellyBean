// End-to-end over HTTP: the API (facilitator + audit) and the outside merchant run as servers,
// and the child agent tries to buy things. Uses the agent registered by spike2-registry.ts.
import fs from 'node:fs';
import path from 'node:path';
import { RULE_KEYS, SECRETS_DIR, account, buyItem, client, explorerTx, registry, setRule } from '@jellybean/concordium';
import { createApi } from '../apps/api/src/server.ts';
import { createMerchant } from '../apps/merchant-outside/src/server.ts';

const { tokenId } = JSON.parse(fs.readFileSync(path.join(SECRETS_DIR, 'spike-agent.json'), 'utf8')) as { tokenId: string };
const parent = account('parent');
const agent = account('agent1');
const merchant = account('merchantOutside');
const badge = (await registry<any>('agent_of', { token_id: tokenId })).token_address as string;

const api = createApi().listen(4020);
const shop = createMerchant({ payTo: merchant.address, facilitatorUrl: 'http://localhost:4020/facilitator' }).listen(4021);
const balance = async () => (await client.getAccountInfo(agent.accountAddress)).accountAmount.microCcdAmount;

let failures = 0;
async function attempt(label: string, itemId: string, expected: string) {
  const before = await balance();
  const result = await buyItem({ url: `http://localhost:4021/items/${itemId}`, agent, badge, tokenId });
  const got = result.outcome === 'refused' ? `refused:${result.reason}` : result.outcome;
  const tx = result.outcome === 'bought' ? result.transaction : result.outcome === 'refused' ? result.auditTransaction : undefined;
  const ok = got === expected;
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}\n      expected ${expected}, got ${got}; agent balance ${before} -> ${await balance()}`);
  if (tx) console.log(`      ${explorerTx(tx)}`);
  if (result.outcome === 'error') console.log('      ', JSON.stringify(result.body));
}

try {
  console.log(`Agent ${tokenId}, badge ${badge}, balance ${await balance()} microCCD\n`);
  await attempt('buys a book within its rules', 'book-001', 'bought');
  await attempt('is refused a 13+ game', 'game-13', 'refused:age_gate');
  await attempt('is refused an item above its cap', 'console-001', 'refused:over_cap');

  const noBadge = await fetch('http://localhost:4021/items/book-001');
  const noBadgeBody = (await noBadge.json()) as any;
  const noBadgeOk = noBadge.status === 403 && noBadgeBody.reason === 'no_badge';
  if (!noBadgeOk) failures++;
  console.log(`${noBadgeOk ? 'PASS' : 'FAIL'}  a buyer with no badge is refused (${noBadge.status} ${noBadgeBody.reason})`);

  console.log('\nParent pauses the agent…');
  await setRule(parent, tokenId, RULE_KEYS.paused, '1');
  await attempt('is refused while paused', 'book-001', 'refused:paused');
  console.log('\nParent unpauses the agent…');
  await setRule(parent, tokenId, RULE_KEYS.paused, '0');
  await attempt('buys again after unpausing', 'book-001', 'bought');
} finally {
  api.close();
  shop.close();
}
console.log(failures ? `\n${failures} check(s) failed` : '\nAll checks passed');
process.exit(failures ? 1 : 0);
