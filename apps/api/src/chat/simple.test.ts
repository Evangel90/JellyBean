import { describe, expect, it, vi } from 'vitest';
import { isNo, isYes, purchaseConfirmed, type ChatMessage } from './confirm.ts';
import { toMicro } from './agent.ts';
import { OFFER_QUESTION, intentOf, matchItems, offeredItem, simpleTurn } from './simple.ts';
import type { BuyResult, ShopItem, Toolbox } from './tools.ts';
import { readMessages } from '../chat.ts';

const item = (id: string, name: string, price: string, extra: Partial<ShopItem> = {}): ShopItem => ({ id, shop: 'outside', shopName: 'Kite & Pebble', name, priceMicroCcd: price, minAge: null, ...extra });
const ITEMS = [
  item('book-001', 'The Money Tree', '1000000', { note: 'Picture book' }),
  item('kite-001', 'Kite kit', '1800000', { note: 'Build and fly' }),
  item('game-13', 'Space Raiders', '1500000', { minAge: 13, note: 'Video game, ages 13+' }),
  item('console-001', 'Handheld game console', '50000000', { note: 'With two games' }),
];

function toolbox(buy: (item: ShopItem) => BuyResult = (i) => ({ outcome: 'bought', transaction: 'abc', explorerUrl: 'https://example.test/abc', item: i, balanceMicroCcd: '200000' })) {
  const tools: Toolbox = {
    getBalance: vi.fn(async () => ({ balanceMicroCcd: '2000000' })),
    listShop: vi.fn(async () => ({ items: ITEMS, missing: [] })),
    buyItem: vi.fn(async (i: ShopItem) => buy(i)),
    listLessons: vi.fn(async () => [{ id: 'l1', title: 'Needs and wants', status: 'todo' as const, rewardMicroCcd: '500000' }, { id: 'l2', title: 'Saving', status: 'done' as const }]),
    listGoals: vi.fn(async () => null),
    contributeToGoal: vi.fn(async () => ({ outcome: 'unavailable' as const })),
  };
  return tools;
}
const say = (...lines: string[]): ChatMessage[] => lines.map((content, i) => ({ role: (lines.length - 1 - i) % 2 === 0 ? 'user' : 'assistant', content }));
const names = { agent: 'Bean' };

describe('intent matching', () => {
  it.each([
    ['How much do I have?', 'balance'],
    ['how many beans have I got', 'balance'],
    ["What's in my jar?", 'balance'],
    ['What can I buy?', 'shop'],
    ['show me the shop', 'shop'],
    ['I want to buy something', 'shop'],
    ['What lessons are there?', 'lessons'],
    ['Teach me something', 'lessons'],
    ['I want to learn', 'lessons'],
    ['My goals', 'goals'],
    ['How’s my goal?', 'goals'],
    ['Hi Bean', 'hello'],
    ['yes', 'yes'],
    ['Yes, buy it!', 'yes'],
    ['Not now', 'no'],
    ['why is the sky blue', 'unknown'],
    ['Why did the shop say no?', 'whyNo'],
    ["Why can't I buy the comic?", 'whyNo'],
    ['Why is saving good?', 'saving'],
    ['What are needs and wants?', 'needs'],
    ['Who are you?', 'who'],
    ['Thanks Bean!', 'thanks'],
    ['Can I buy the bike bell?', 'buy'],
    ['No thanks', 'no'],
    ['someone at school is bullying me', 'worry'],
    ['', 'unknown'],
  ])('%s -> %s', (text, kind) => {
    expect(intentOf(text).kind).toBe(kind);
  });

  it.each([
    ['Can I buy the kite kit?', 'kite kit'],
    ['buy Space Raiders please', 'space raiders'],
    ['Can I get the space game too?', 'space game'],
    ['I want the story book', 'story book'],
    ['How much is the kite?', 'kite'],
  ])('%s asks to buy "%s"', (text, query) => {
    expect(intentOf(text)).toEqual({ kind: 'buy', query });
  });

  it('finds the item a child means', () => {
    expect(matchItems('kite', ITEMS).map((i) => i.id)).toEqual(['kite-001']);
    expect(matchItems('space game', ITEMS).map((i) => i.id)).toEqual(['game-13']);
    expect(matchItems('the money tree', ITEMS).map((i) => i.id)).toEqual(['book-001']);
    expect(matchItems('game', ITEMS).map((i) => i.id)).toEqual(['console-001']);
    expect(matchItems('unicorn', ITEMS)).toEqual([]);
  });
});

describe('a clear yes', () => {
  it.each(['yes', 'Yes!', 'yes please', 'Yes, buy it', 'ok', 'OK do it', 'sure', 'go ahead', 'buy it'])('"%s" is a yes', (text) => {
    expect(isYes(text)).toBe(true);
  });
  it.each(['no', 'yes but not that one', 'maybe', 'ok what else is there?', 'yes?', 'I guess', 'yes and the kite too', 'not now', ''])('"%s" is not a yes', (text) => {
    expect(isYes(text)).toBe(false);
  });
  it('knows a no', () => {
    expect(isNo('No thanks')).toBe(true);
    expect(isNo('not now')).toBe(true);
    expect(isNo('yes')).toBe(false);
  });
});

describe('confirm before buying', () => {
  const kite = ITEMS[1]!;
  const offer = `Kite kit costs 1.80 CCD at Kite & Pebble. You don’t have to buy it. ${OFFER_QUESTION}`;

  it('asking to buy only states the item and price, and buys nothing', async () => {
    const tools = toolbox();
    const turn = await simpleTurn(say('Can I buy the kite kit?'), tools, names);
    expect(turn.reply).toContain('Kite kit costs 1.80 CCD');
    expect(turn.reply).toContain(OFFER_QUESTION);
    expect(turn.cards).toEqual([{ type: 'item', offer: true, ...kite }]);
    expect(tools.buyItem).not.toHaveBeenCalled();
  });

  it('buys after a clear yes to the offer just made', async () => {
    const tools = toolbox();
    const turn = await simpleTurn(say('Can I buy the kite kit?', offer, 'Yes, buy it'), tools, names);
    expect(tools.buyItem).toHaveBeenCalledTimes(1);
    expect(tools.buyItem).toHaveBeenCalledWith(kite);
    expect(turn.cards[0]).toMatchObject({ type: 'receipt', transaction: 'abc', balanceMicroCcd: '200000' });
    expect(turn.reply).not.toMatch(/yay|hooray|great|well done|congrat/i);
  });

  it('does not buy on a yes with no offer before it', async () => {
    const tools = toolbox();
    await simpleTurn(say('yes'), tools, names);
    await simpleTurn(say('What can I buy?', 'Here is what Kite & Pebble has. Kite kit, Space Raiders.', 'yes'), tools, names);
    expect(tools.buyItem).not.toHaveBeenCalled();
  });

  it('does not buy when the yes is not the very next message', async () => {
    const tools = toolbox();
    await simpleTurn(say(offer, 'How much do I have?', 'You have 2.00 CCD in your jar.', 'yes'), tools, names);
    expect(tools.buyItem).not.toHaveBeenCalled();
  });

  it('does not buy on anything but a clear yes', async () => {
    const tools = toolbox();
    for (const answer of ['no', 'maybe', 'yes but the book instead', 'hmm', 'ok what else is there?']) {
      await simpleTurn(say('buy the kite kit', offer, answer), tools, names);
    }
    expect(tools.buyItem).not.toHaveBeenCalled();
  });

  it('does not buy when the price in the offer is not the shop’s price now', () => {
    const stale = say('Kite kit costs 1.00 CCD at Kite & Pebble. Shall I buy it?', 'yes');
    expect(purchaseConfirmed(stale, kite)).toBe(false);
    expect(purchaseConfirmed(say(offer, 'yes'), kite)).toBe(true);
    expect(purchaseConfirmed(say(offer, 'yes'), ITEMS[0]!)).toBe(false);
  });

  it('knows which item was offered', () => {
    expect(offeredItem(say(offer, 'yes'), ITEMS)).toEqual(kite);
    expect(offeredItem(say('Kite kit is nice.', 'yes'), ITEMS)).toBeNull();
  });

  it('explains a refusal kindly and says nothing was taken', async () => {
    const game = ITEMS[2]!;
    const tools = toolbox((i) => ({ outcome: 'refused', reason: 'age_gate', detail: 'min age 13', auditUrl: null, item: i }));
    const asked = await simpleTurn(say('buy space raiders'), tools, names);
    const turn = await simpleTurn(say('buy space raiders', asked.reply, 'yes'), tools, names);
    expect(tools.buyItem).toHaveBeenCalledWith(game);
    expect(turn.reply).toContain('Nothing was taken from your jar');
    expect(turn.cards[0]).toMatchObject({ type: 'refusal', reason: 'age_gate' });
    expect((turn.cards[0] as { detail: string }).detail).toContain('ages 13 and up');
  });
});

describe('other requests', () => {
  it('lists lessons still to do', async () => {
    const turn = await simpleTurn(say('what lessons are there?'), toolbox(), names);
    expect(turn.cards).toEqual([{ type: 'lesson', id: 'l1', title: 'Needs and wants', status: 'todo', rewardMicroCcd: '500000' }]);
  });
  it('says so when goals are not available, and offers what it can do for anything else', async () => {
    expect((await simpleTurn(say('my goals'), toolbox(), names)).reply).toContain('can’t see your goals');
    expect((await simpleTurn(say('why is the sky blue'), toolbox(), names)).reply).toContain('How much do I have?');
  });
});

describe('limits', () => {
  it('keeps the last 20 messages and refuses a long one', () => {
    const many = Array.from({ length: 31 }, (_, i) => ({ role: i % 2 === 0 ? 'user' : 'assistant', content: `m${i}` }));
    const kept = readMessages(many) as ChatMessage[];
    expect(kept.length).toBeLessThanOrEqual(20);
    expect(kept[0]!.role).toBe('user');
    expect(kept[kept.length - 1]!.content).toBe('m30');
    expect(readMessages([{ role: 'user', content: 'x'.repeat(501) }])).toBe('message_too_long');
    expect(readMessages([{ role: 'assistant', content: 'hi' }])).toBe('last_message_must_be_from_the_child');
    expect(readMessages([{ role: 'system', content: 'hi' }])).toBe('invalid_messages');
    expect(readMessages('hi')).toBe('invalid_messages');
  });
  it('reads CCD amounts for goals', () => {
    expect(toMicro('0.50')).toBe('500000');
    expect(toMicro('2')).toBe('2000000');
    expect(toMicro('0')).toBeNull();
    expect(toMicro('-1')).toBeNull();
    expect(toMicro('lots')).toBeNull();
  });
});
