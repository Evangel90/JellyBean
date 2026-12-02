// Spike 1: prove the audit trail works on testnet.
//  a) treasury pays the agent an allowance with a memo
//  b) agent pays a merchant by x402 with a memo, fee sponsored by our facilitator
//  c) a refusal is written as a data-only record
import { TransactionHash } from '@concordium/web-sdk';
import {
  account,
  buildRequirements,
  client,
  createFacilitator,
  createMemoPayment,
  facilitatorExtra,
  memoFromSummary,
  explorerTx,
  transferWithMemo,
  writeAuditRecord,
} from '@jellybean/concordium';

const treasury = account('treasury');
const sponsor = account('sponsor');
const agent = account('agent1');
const merchant = account('merchantOutside');
const AGENT_ID = 'spike-agent';

async function balance(address: typeof agent) {
  const info = await client.getAccountInfo(address.accountAddress);
  return info.accountAmount.microCcdAmount;
}

async function showMemo(label: string, hash: string) {
  const status = (await client.getBlockItemStatus(TransactionHash.fromHexString(hash))) as any;
  const summary = status.outcome?.summary ?? status.outcomes?.[0]?.summary;
  const memo = memoFromSummary(summary);
  console.log(`${label}\n  tx:   ${explorerTx(hash)}\n  type: ${summary?.transactionType}`);
  console.log(`  memo: ${memo ? JSON.stringify(memo) : 'NOT FOUND'}`);
}

console.log('a) Allowance: treasury -> agent, 5 CCD');
const allowanceTx = await transferWithMemo(treasury, agent.address, 5_000_000n, { v: 1, t: 'allowance', a: AGENT_ID });
await showMemo('   allowance settled', allowanceTx);

console.log('\nb) x402 purchase: agent -> merchant, 1 CCD, fee sponsored');
const before = await balance(agent);
const facilitator = createFacilitator(sponsor);
const requirements = await buildRequirements(facilitatorExtra(facilitator), { payTo: merchant.address, amountMicroCcd: 1_000_000n });
const payment = await createMemoPayment(agent, requirements, { v: 1, t: 'buy', a: AGENT_ID, i: 'book-001' });
const verified = await facilitator.verify(payment, requirements);
console.log('   verify:', JSON.stringify(verified));
if (!verified.isValid) throw new Error('Facilitator rejected the memo payment');
const settled = await facilitator.settle(payment, requirements);
console.log('   settle:', JSON.stringify(settled));
if (!settled.success) throw new Error('Settlement failed');
await showMemo('   purchase settled', settled.transaction);
const after = await balance(agent);
console.log(`   agent balance: ${before} -> ${after} microCCD (paid ${before - after}; exactly 1000000 means the fee was sponsored)`);

console.log('\nc) Refusal record');
const refusalTx = await writeAuditRecord(sponsor, { v: 1, t: 'refused', a: AGENT_ID, i: 'game-13plus', r: 'age_gate' });
await showMemo('   refusal recorded', refusalTx);
