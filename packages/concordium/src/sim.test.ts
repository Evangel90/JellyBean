import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SimLedger, isSimHash, refuseRealSend, simLedger, withSim } from './sim.ts';

process.env.JB_SIM_DELAY_MS = '0';
let dir: string;
let ledger: SimLedger;
const realBalance = async () => 10_000_000n;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'jb-sim-'));
  ledger = new SimLedger(join(dir, 'sim.json'));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('the sandbox ledger', () => {
  it('lays simulated transfers over the real balance, and keeps them on disk', async () => {
    const hash = await ledger.transfer('A', 'B', 3_000_000n, { v: 1, t: 'buy', a: '1628', i: 'book' }, realBalance);
    expect(isSimHash(hash)).toBe(true);
    expect(await ledger.balance('A', realBalance)).toBe(7_000_000n);
    expect(await ledger.balance('B', realBalance)).toBe(13_000_000n);
    const again = new SimLedger(join(dir, 'sim.json'));
    expect(await again.balance('A', realBalance)).toBe(7_000_000n);
    expect(again.transfersOf('A')).toHaveLength(1);
  });

  it('refuses a transfer the sender cannot cover, as the chain would', async () => {
    await expect(ledger.transfer('A', 'B', 20_000_000n, undefined, realBalance)).rejects.toThrow(/rejected/);
    expect(await ledger.balance('A', realBalance)).toBe(10_000_000n);
  });

  it('starts an account made in the sandbox at zero, without asking the chain', async () => {
    const made = await ledger.createAccount('goal-x');
    expect(ledger.isSimAccount(made.address)).toBe(true);
    expect(await ledger.balance(made.address, () => Promise.reject(new Error('asked the chain')))).toBe(0n);
    expect(ledger.accountNamed('goal-x')?.address).toBe(made.address);
  });

  it('builds nothing real and applies registry calls to its own records', async () => {
    const real = async () => ({ token_id: '7', owner_account: 'P', agent_wallet: 'W', status: 'Active' });
    const built = await ledger.registry('build_set_metadata', { token_id: '7', key: 'jb.paused', value_hex: Buffer.from('1').toString('hex') }, real);
    expect(built.receive_name).toBe('sim.build_set_metadata');
    expect(isSimHash(await ledger.applyBuilt(built.receive_name, built.parameter_hex))).toBe(true);
    expect((await ledger.registry('get_metadata', { token_id: '7', key: 'jb.paused' }, real)).value_text).toBe('1');

    const revoke = await ledger.registry('build_revoke', { token_id: '7' }, real);
    await ledger.applyBuilt(revoke.receive_name, revoke.parameter_hex);
    expect((await ledger.registry('agent_of', { token_id: '7' }, real)).status).toBe('Revoked');
    expect((await ledger.registry('is_active', { token_id: '7' }, real)).active).toBe(false);

    const register = await ledger.registry('build_register', { sender: 'P', initial_metadata: [{ key: 'jb.ageBand', value_hex: Buffer.from('8-12').toString('hex') }] }, real);
    await ledger.applyBuilt(register.receive_name, register.parameter_hex);
    const owned = await ledger.registry('agents_by_owner', { owner_account: 'P' }, async () => ({ agents: [await real()] }));
    expect(owned.agents.map((a: { token_id: unknown }) => String(a.token_id))).toEqual(['7', '900001']);
    expect((await ledger.registry('get_metadata', { token_id: '900001', key: 'jb.ageBand' }, real)).value_text).toBe('8-12');
  });
});

describe('the sandbox boundary', () => {
  it('is active only inside withSim, and stops any real send there', async () => {
    expect(simLedger()).toBeUndefined();
    expect(() => refuseRealSend('x')).not.toThrow();
    await withSim(ledger, async () => {
      await Promise.resolve();
      expect(simLedger()).toBe(ledger);
      expect(() => refuseRealSend('a transfer')).toThrow(/demo sandbox/);
    });
    expect(simLedger()).toBeUndefined();
  });
});
