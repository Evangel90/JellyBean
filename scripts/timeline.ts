// Prints the on-chain timeline for the spike agent, as the parent dashboard will show it.
import fs from 'node:fs';
import path from 'node:path';
import { SECRETS_DIR, account, agentTimeline } from '@jellybean/concordium';

const { tokenId } = JSON.parse(fs.readFileSync(path.join(SECRETS_DIR, 'spike-agent.json'), 'utf8')) as { tokenId: string };
const events = await agentTimeline({ tokenId, agentAddress: account('agent1').address, auditAddress: account('sponsor').address });
for (const e of events) {
  const what = e.type === 'refused' ? `refused (${e.reason})` : e.type;
  console.log(`${e.time}  ${what.padEnd(22)} ${(Number(e.amountMicroCcd) / 1e6).toFixed(2).padStart(7)} CCD  ${e.itemId ?? ''}`);
}
console.log(`\n${events.length} events for agent ${tokenId}`);
