// Families are kept apart: which family a request names, each family's own state files and caches,
// and the wallet's answer to a transaction the server asked it to sign. Nothing here touches the
// network: the chain and the dev wallet are replaced below, and state goes to a temp folder.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const chain = vi.hoisted(() => ({ dir: '', confirm: undefined as undefined | ((hash: string) => Promise<string>) }));

vi.mock('@jellybean/concordium', async (original) => {
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  chain.dir = mkdtempSync(join(tmpdir(), 'jb-families-'));
  const real = await original<typeof import('@jellybean/concordium')>();
  const held = (name: string) => ({ name, address: `held:${name}`, accountAddress: undefined, signingKey: '', signer: undefined });
  return {
    ...real,
    SECRETS_DIR: chain.dir,
    account: held,
    loadState: () => ({ accounts: new Proxy({}, { get: (_t, name) => ({ address: `held:${String(name)}`, credNumber: 0 }) }) }),
    createAgentAccount: async (name: string) => ({ name, address: `held:${name}`, credNumber: 0 }),
    toWalletCall: async (built: { receive_name: string; suggested_energy: number; parameter_hex: string }) => ({
      contract: { index: 1, subindex: 0 },
      receiveName: built.receive_name,
      maxEnergy: built.suggested_energy,
      parameters: { hex: built.parameter_hex },
      parameterSchema: '',
    }),
    confirmWalletCall: (hash: string) => (chain.confirm ? chain.confirm(hash) : Promise.resolve(hash)),
  };
});

const { DEMO, FAMILY_HEADER, answerWallet, currentFamily, describedAs, family, familyIdOf, knownFamily, runAs, stateFile } = await import('./family-context.ts');
const { cached, clearCache, profileOf, saveProfile } = await import('./family.ts');
const { familyItemNames } = await import('./familyshop.ts');
const { goalNames } = await import('./goals.ts');
const { chatHistory } = await import('./chat/history.ts');
const { pinStore } = await import('./childpin.ts');
const { canSign, fail, inOrder, signing } = await import('./shared.ts');
type Family = import('./family-context.ts').Family;

// Two well-formed account addresses. No key for either is used and nothing is sent to them.
const ALICE = '4ov3EhyuF1QEd6Jb7F95AAiSjxkLsV5Qv7TH3Ewr9ApdjeUsaD';
const BOB = '3kBx2h5Y2veb4hZgAJWPrr8RyQESKm5TjzF3ti1QQ4VSYLwK1G';
const BUILT = { contract_address: { index: 1, subindex: 0 }, receive_name: 'registry.setMetadata', parameter_hex: 'ab', suggested_energy: 3000 };
const tick = () => new Promise((resolve) => setTimeout(resolve, 5));

describe('which family a request names', () => {
  const named = (value?: string | string[]) => familyIdOf({ headers: value === undefined ? {} : { [FAMILY_HEADER]: value } });

  it('is the demo family with no header, an empty one, or "demo"', () => {
    expect(named()).toBe(DEMO);
    expect(named('')).toBe(DEMO);
    expect(named('  ')).toBe(DEMO);
    expect(named('demo')).toBe(DEMO);
  });

  it('is the parent account for a Concordium address', () => {
    expect(named(ALICE)).toBe(ALICE);
    expect(named(` ${ALICE} `)).toBe(ALICE);
    expect(named([ALICE, BOB])).toBe(ALICE);
  });

  it('is nothing for anything else', () => {
    expect(named('Demo')).toBeNull();
    expect(named('../demo')).toBeNull();
    expect(named(ALICE.slice(0, -1))).toBeNull();
    expect(named(`${ALICE}x`)).toBeNull();
    // Right length and alphabet, wrong checksum.
    expect(named(`${ALICE.slice(0, -1)}${ALICE.endsWith('D') ? 'E' : 'D'}`)).toBeNull();
    expect(named(`${ALICE}/../demo`)).toBeNull();
  });
});

describe('two families on one server', () => {
  let alice: Family;
  let bob: Family;
  let demo: Family;
  beforeEach(async () => {
    [alice, bob, demo] = await Promise.all([family(ALICE), family(BOB), family(DEMO)]);
  });

  it('gives a real family its own folder and jar, and leaves the demo where it was', () => {
    expect(demo).toMatchObject({ id: DEMO, demo: true, dir: chain.dir });
    expect(demo.owner.address).toBe('held:parent');
    expect(demo.jar.address).toBe('held:treasury');
    expect(alice).toMatchObject({ id: ALICE, demo: false, dir: join(chain.dir, 'families', ALICE) });
    expect(alice.owner.address).toBe(ALICE);
    expect(alice.owner.external).toBeTypeOf('function');
    expect(() => alice.owner.signingKey).toThrow();
    expect(alice.jar.address).toBe(`held:jar-${ALICE}`);
    expect(existsSync(alice.dir)).toBe(true);
    expect(bob.dir).not.toBe(alice.dir);
    expect(runAs(alice, () => stateFile('goals.json'))).toBe(join(alice.dir, 'goals.json'));
    expect(stateFile('goals.json')).toBe(join(chain.dir, 'goals.json'));
  });

  it('knows a family that has signed in, without creating one that has not', () => {
    const stranger = '3sAHwfehRNEnXk28W7A3XB3GzyBiuQkXLNRmDwDGPUe8JsoAcU';
    expect(knownFamily(DEMO)).toBe(true);
    expect(knownFamily(ALICE)).toBe(true);
    expect(knownFamily(stranger)).toBe(false);
    expect(existsSync(join(chain.dir, 'families', stranger))).toBe(false);
  });

  it('keeps child profiles apart, and only the demo starts with the demo child', () => {
    runAs(alice, () => saveProfile('7', { child: 'Ada', agent: 'Pip', avatar: 'mint' }));
    runAs(bob, () => saveProfile('7', { child: 'Ben', agent: 'Dot', avatar: 'sky' }));
    expect(runAs(alice, () => profileOf('7').child)).toBe('Ada');
    expect(runAs(bob, () => profileOf('7').child)).toBe('Ben');
    expect(runAs(demo, () => profileOf('7').child)).toBe('Child');
    expect(runAs(demo, () => profileOf('1628').child)).toBe('Maya');
    expect(runAs(alice, () => profileOf('1628').child)).toBe('Child');
    expect(JSON.parse(readFileSync(join(alice.dir, 'family.json'), 'utf8'))).toEqual({ '7': { child: 'Ada', agent: 'Pip', avatar: 'mint' } });
  });

  it('keeps goals, shop items, chat and PINs apart', () => {
    const goal = (id: string, name: string) => [{ id, name, picture: 'gift', targetMicroCcd: '1', address: 'x', accountName: 'x', canAdd: 'all', status: 'open', createdAt: '' }];
    const write = (who: Family, file: string, value: unknown) => runAs(who, () => writeFileSync(stateFile(file), JSON.stringify(value)));
    write(alice, 'goals.json', goal('bike-1', 'A bike'));
    write(bob, 'goals.json', goal('trip-1', 'A trip'));
    expect(runAs(alice, goalNames)).toEqual({ 'bike-1': 'A bike' });
    expect(runAs(bob, goalNames)).toEqual({ 'trip-1': 'A trip' });
    expect(runAs(demo, goalNames)).toEqual({});

    write(alice, 'familyshop.json', { items: [{ id: 'kite', name: 'Kite', priceMicroCcd: '1', kind: 'thing', picture: 'gift', active: true }], orders: [] });
    expect(runAs(alice, familyItemNames)).toEqual({ kite: 'Kite' });
    // A family with no shop file yet gets the starter shelf in its own folder, not Alice's.
    expect(Object.keys(runAs(bob, familyItemNames))).toContain('story-book');
    expect(existsSync(join(bob.dir, 'familyshop.json'))).toBe(true);

    // One store object, made once (as a route module makes it); the file is chosen at each call.
    const history = chatHistory(() => stateFile('chat.json'));
    runAs(alice, () => history.append('7', 'hello', 'hi Ada', []));
    expect(runAs(alice, () => history.load('7'))).toHaveLength(2);
    expect(runAs(bob, () => history.load('7'))).toEqual([]);

    const pins = pinStore(() => stateFile('child-pins.json'));
    runAs(alice, () => pins.set('7', '1234'));
    expect(runAs(alice, () => pins.status('7').set)).toBe(true);
    expect(runAs(bob, () => pins.status('7').set)).toBe(false);
    expect(runAs(bob, () => pins.check('7', '0000'))).toEqual({ ok: true, pinSet: false });
  });

  it('keeps cached reads apart, and clearing one family leaves the other', async () => {
    const load = (value: string) => () => Promise.resolve(value);
    expect(await runAs(alice, () => cached('owned', load('alice agents')))).toBe('alice agents');
    expect(await runAs(bob, () => cached('owned', load('bob agents')))).toBe('bob agents');
    expect(await runAs(alice, () => cached('owned', load('never read')))).toBe('alice agents');
    runAs(alice, clearCache);
    expect(await runAs(alice, () => cached('owned', load('alice again')))).toBe('alice again');
    expect(await runAs(bob, () => cached('owned', load('never read')))).toBe('bob agents');
  });

  it('says who signs: the server for the demo, the wallet for a real family', () => {
    expect(runAs(demo, signing)).toBe('server');
    expect(runAs(alice, signing)).toBe('wallet');
    // A wallet family can always act; the demo depends on the server holding its keys (true under test).
    expect(runAs(alice, canSign)).toBe(true);
    expect(runAs(demo, canSign)).toBe(true);
  });

  it('stays the same family inside timers, queued jobs and awaits started in it', async () => {
    const seen: string[] = [];
    await new Promise<void>((done) => {
      runAs(alice, () => {
        const timer = setInterval(() => {
          seen.push(`interval:${currentFamily().id}`);
          clearInterval(timer);
        }, 1);
        setTimeout(() => {
          seen.push(`timeout:${currentFamily().id}`);
          done();
        }, 10);
      });
    });
    expect(seen).toEqual([`interval:${ALICE}`, `timeout:${ALICE}`]);

    // Jobs for one sender run one after another across families; each still sees its own family.
    const order: string[] = [];
    const job = (label: string) => async () => {
      await tick();
      order.push(`${label}:${currentFamily().id}`);
      await tick();
      return currentFamily().id;
    };
    const [a, b, c] = await Promise.all([
      runAs(alice, () => inOrder('one-sender', job('first'))),
      runAs(bob, () => inOrder('one-sender', job('second'))),
      inOrder('one-sender', job('third')),
    ]);
    expect([a, b, c]).toEqual([ALICE, BOB, DEMO]);
    expect(order).toEqual([`first:${ALICE}`, `second:${BOB}`, `third:${DEMO}`]);
  });
});

describe("the parent's wallet", () => {
  let alice: Family;
  let bob: Family;
  beforeEach(async () => {
    [alice, bob] = await Promise.all([family(ALICE), family(BOB)]);
    alice.pending.clear();
    bob.pending.clear();
    chain.confirm = undefined;
  });

  /** Starts a call the way sendBuilt does and waits until it is in the list. */
  const ask = async (who: Family, label?: string) => {
    const sent = label ? describedAs(label, () => who.owner.external!(BUILT)) : who.owner.external!(BUILT);
    const outcome = sent.then(
      (hash) => ({ hash }),
      (err: Error) => ({ error: err.message }),
    );
    await tick();
    return { outcome, id: [...who.pending.keys()].at(-1)! };
  };

  it('answers unknown_request for an id that is not waiting, or that belongs to another family', async () => {
    expect(await answerWallet(alice, 'nope', { transaction: 'ab'.repeat(32) })).toEqual({ ok: false, error: 'unknown_request' });
    const { id, outcome } = await ask(alice);
    expect(await answerWallet(bob, id, { transaction: 'ab'.repeat(32) })).toEqual({ ok: false, error: 'unknown_request' });
    expect(alice.pending.has(id)).toBe(true);
    await answerWallet(alice, id, { rejected: true });
    await outcome;
  });

  it('lists what it is asked with its label, for that family only', async () => {
    const { id, outcome } = await ask(alice, 'Pause Pip');
    expect(alice.pending.get(id)).toMatchObject({ id, label: 'Pause Pip', call: { receiveName: 'registry.setMetadata', maxEnergy: 3000 } });
    expect(bob.pending.size).toBe(0);
    // With no label, the entrypoint's name is shown.
    const plain = await ask(alice);
    expect(alice.pending.get(plain.id)?.label).toBe('setMetadata');
    await answerWallet(alice, id, { rejected: true });
    await answerWallet(alice, plain.id, { rejected: true });
    await Promise.all([outcome, plain.outcome]);
  });

  it('ends the wait with wallet_declined when the parent says no', async () => {
    const { id, outcome } = await ask(alice);
    expect(await answerWallet(alice, id, { rejected: true })).toEqual({ ok: false, error: 'declined' });
    const result = await outcome;
    expect(result).toHaveProperty('error');
    expect((result as { error: string }).error).toMatch(/^wallet_declined:/);
    expect(alice.pending.size).toBe(0);
    // A second answer finds nothing waiting.
    expect(await answerWallet(alice, id, { transaction: 'ab'.repeat(32) })).toEqual({ ok: false, error: 'unknown_request' });
  });

  it('asks for a transaction, and keeps waiting, when the answer carries none', async () => {
    const { id, outcome } = await ask(alice);
    expect(await answerWallet(alice, id, {})).toEqual({ ok: false, error: 'transaction_required' });
    expect(await answerWallet(alice, id, { transaction: 12 })).toEqual({ ok: false, error: 'transaction_required' });
    expect(alice.pending.has(id)).toBe(true);
    await answerWallet(alice, id, { rejected: true });
    await outcome;
  });

  it('hands the confirmed hash to the code that was waiting', async () => {
    const hash = 'cd'.repeat(32);
    const checked: string[] = [];
    chain.confirm = async (given) => {
      checked.push(given);
      return given.toLowerCase();
    };
    const { id, outcome } = await ask(alice, 'Register Pip');
    expect(await answerWallet(alice, id, { transaction: hash.toUpperCase() })).toEqual({ ok: true, transaction: hash });
    expect(await outcome).toEqual({ hash });
    expect(checked).toEqual([hash.toUpperCase()]);
    expect(alice.pending.size).toBe(0);
  });

  it('fails the wait with the reason when the transaction is not the call that was asked for', async () => {
    chain.confirm = async () => {
      throw new Error('That transaction called something else.');
    };
    const { id, outcome } = await ask(alice);
    expect(await answerWallet(alice, id, { transaction: 'cd'.repeat(32) })).toEqual({ ok: false, error: 'That transaction called something else.' });
    expect(await outcome).toEqual({ error: 'That transaction called something else.' });
    expect(alice.pending.size).toBe(0);
  });

  it('turns a decline into HTTP 409 wallet_declined, and leaves other failures as 502', () => {
    const answer = (err: unknown) => {
      const sent: { status?: number; body?: unknown } = {};
      const res = { status: (code: number) => ((sent.status = code), res), json: (body: unknown) => ((sent.body = body), res) };
      const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
      fail(res as never, err);
      quiet.mockRestore();
      return sent;
    };
    expect(answer(new Error('wallet_declined: the transaction was declined in the wallet. Nothing was sent.'))).toEqual({
      status: 409,
      body: { error: 'wallet_declined', message: 'the transaction was declined in the wallet. Nothing was sent.' },
    });
    expect(answer(new Error('wallet_not_answered: the transaction was not approved in the wallet in time. Nothing was sent.')).status).toBe(409);
    expect(answer(new Error('the registry could not be reached'))).toEqual({ status: 502, body: { error: 'the registry could not be reached' } });
  });
});
