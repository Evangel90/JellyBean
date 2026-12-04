import { describe, expect, it, vi } from 'vitest';
import { TOOLS } from './agent.ts';
import { geminiSchema, geminiTurn, GeminiError, googleAsk, type Ask } from './gemini.ts';
import type { Toolbox } from './tools.ts';

const pencil = { id: 'pencil', shop: 'outside' as const, shopName: 'Kite & Pebble', name: 'Rainbow pencil', priceMicroCcd: '500000', minAge: null, note: null };

function toolbox(): Toolbox {
  return {
    getBalance: vi.fn(async () => ({ balanceMicroCcd: '2000000' })),
    listShop: vi.fn(async () => ({ items: [pencil], missing: [] })),
    buyItem: vi.fn(async () => ({ outcome: 'bought' as const, transaction: 'abc', balanceMicroCcd: '1500000' })),
    listLessons: vi.fn(async () => []),
    listGoals: vi.fn(async () => []),
    contributeToGoal: vi.fn(),
  } as unknown as Toolbox;
}

const says = (...parts: unknown[]) => ({ candidates: [{ content: { role: 'model' as const, parts: parts as never[] }, finishReason: 'STOP' }] });
const persona = { agent: 'Bean', ageBand: '8-12' };

describe('geminiSchema', () => {
  it('drops additionalProperties and turns "string or null" into nullable', () => {
    const open = TOOLS.find((t) => t.name === 'open_page')!;
    const out = geminiSchema(open.schema) as { properties: Record<string, Record<string, unknown>> };
    expect(JSON.stringify(out)).not.toContain('additionalProperties');
    expect(out.properties.lesson_id).toMatchObject({ type: 'string', nullable: true });
  });
});

describe('geminiTurn', () => {
  it('runs a tool, hands the model its own turn back unchanged, and returns the reply', async () => {
    const call = { functionCall: { name: 'get_balance', args: {}, id: 'c1' }, thoughtSignature: 'sig' };
    const ask = vi.fn<Ask>().mockResolvedValueOnce(says(call)).mockResolvedValueOnce(says({ text: 'You have 2.00 CCD.' }));
    const turn = await geminiTurn([{ role: 'user', content: 'How much do I have?' }], toolbox(), persona, ask);
    expect(turn.reply).toBe('You have 2.00 CCD.');
    const second = ask.mock.calls[1]![0].contents as { role: string; parts: Record<string, unknown>[] }[];
    expect(second[1]).toEqual({ role: 'model', parts: [call] });
    expect(second[2]!.parts[0]).toEqual({ functionResponse: { name: 'get_balance', id: 'c1', response: { balance: '2.00 CCD' } } });
  });

  it('does not buy when the child has not said yes to an offer', async () => {
    const tools = toolbox();
    const ask = vi.fn<Ask>().mockResolvedValueOnce(says({ functionCall: { name: 'buy_item', args: { item_id: 'pencil', shop: 'outside' } } })).mockResolvedValueOnce(says({ text: 'Rainbow pencil costs 0.50 CCD. Shall I buy it?' }));
    await geminiTurn([{ role: 'user', content: 'buy the pencil now' }], tools, persona, ask);
    expect(tools.buyItem).not.toHaveBeenCalled();
  });

  it('throws when Gemini cannot be reached, so the next helper can answer', async () => {
    const ask = vi.fn<Ask>().mockRejectedValue(new GeminiError('quota', 429));
    await expect(geminiTurn([{ role: 'user', content: 'hi' }], toolbox(), persona, ask)).rejects.toBeInstanceOf(GeminiError);
  });

  it('answers with the safe line when the reply is blocked', async () => {
    const ask = vi.fn<Ask>().mockResolvedValue({ candidates: [{ finishReason: 'SAFETY' }] });
    const turn = await geminiTurn([{ role: 'user', content: 'x' }], toolbox(), persona, ask);
    expect(turn.reply).toMatch(/adult you trust/);
  });
});

describe('googleAsk', () => {
  it('moves to the next model when one is busy, then stays with the one that answered', async () => {
    const send = vi.fn(async (model: string) => {
      if (model === 'a') throw new GeminiError('busy', 503);
      return { candidates: [] };
    });
    const ask = googleAsk(['a', 'b', 'c'], send, 0);
    await ask({});
    await ask({});
    expect(send.mock.calls.map((c) => c[0])).toEqual(['a', 'b', 'b']);
  });

  it('gives up at once on a key that is not accepted', async () => {
    const send = vi.fn(async () => {
      throw new GeminiError('bad key', 403);
    });
    await expect(googleAsk(['a', 'b'], send, 0)({})).rejects.toMatchObject({ status: 403 });
    expect(send).toHaveBeenCalledTimes(1);
  });
});
