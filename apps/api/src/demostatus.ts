// Whether the live demo family can send real transactions right now. "Try the demo" asks before it
// opens: when the answer is no, the visitor gets a sandbox (a private copy where every transaction is
// simulated) instead of a demo whose buttons fail. What it checks, cheapest first:
//  - this server holds the demo family's keys (devSigner; off when NODE_ENV is production),
//  - the parent, the family jar (treasury) and the sponsor each hold enough test CCD for fees and payments,
//  - the Concordium node and the Agent Registry service answer.
// An agent's own jar being empty is not a reason: the shop simply refuses, which is part of the demo.
import { account, chainBalanceOf, registry } from '@jellybean/concordium';
import { devSigner } from './shared.ts';

export interface DemoStatus {
  live: boolean;
  /** Why the live demo cannot run, in plain words. Empty when it can. */
  reasons: string[];
  checkedAt: string;
}

/** Below this many CCD an account is treated as empty. A memo transfer costs about 4.5 CCD in fees. */
const MIN_MICRO_CCD = BigInt(Math.round(Number(process.env.JB_DEMO_MIN_CCD ?? 25) * 1_000_000));
const FRESH_MS = 60_000;
let last: { at: number; status: Promise<DemoStatus> } | undefined;

const ACCOUNTS: [name: string, label: string][] = [
  ['parent', 'the demo parent’s account (it pays for rule changes)'],
  ['treasury', 'the family jar (it pays top-ups and allowances)'],
  ['sponsor', 'the sponsor account (it pays the fees for agents’ purchases)'],
];

async function check(): Promise<DemoStatus> {
  const reasons: string[] = [];
  if (!devSigner) reasons.push('this server does not sign for the demo family');
  else {
    const results = await Promise.allSettled(ACCOUNTS.map(([name]) => chainBalanceOf(account(name).address)));
    let unreachable = false;
    results.forEach((result, i) => {
      if (result.status === 'rejected') unreachable = true;
      else if (result.value < MIN_MICRO_CCD) reasons.push(`${ACCOUNTS[i]![1]} is out of test CCD`);
    });
    if (unreachable) reasons.push('the Concordium node could not be reached');
    try {
      await registry('is_active', { token_id: '1628' });
    } catch {
      reasons.push('the Agent Registry service could not be reached');
    }
  }
  return { live: reasons.length === 0, reasons, checkedAt: new Date().toISOString() };
}

/** The live demo's status, checked at most once a minute. */
export function demoStatus(): Promise<DemoStatus> {
  if (!last || Date.now() - last.at > FRESH_MS) {
    const status = check().catch((err) => ({ live: false, reasons: [`the check failed (${(err as Error).message})`], checkedAt: new Date().toISOString() }));
    last = { at: Date.now(), status };
  }
  return last.status;
}
