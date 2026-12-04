// The helper that answers when no AI model is connected. It understands a handful of common
// requests by matching words, uses the same tools as the AI would, and says plainly that it is in
// simple mode for anything else.
import { cardForPurchase, ccd, isNo, isYes, plain, purchaseConfirmed, type Card, type ChatMessage } from './confirm.ts';
import type { ShopItem, Toolbox } from './tools.ts';

export type Intent =
  | { kind: 'worry' }
  | { kind: 'yes' }
  | { kind: 'no' }
  | { kind: 'buy'; query: string }
  | { kind: 'balance' }
  | { kind: 'shop' }
  | { kind: 'lessons' }
  | { kind: 'goals' }
  | { kind: 'hello' }
  | { kind: 'whyNo' }
  | { kind: 'saving' }
  | { kind: 'needs' }
  | { kind: 'who' }
  | { kind: 'thanks' }
  | { kind: 'unknown' };

export interface Turn {
  reply: string;
  cards: Card[];
}

/** The fixed question that ends every offer. A "yes" only counts straight after it. */
export const OFFER_QUESTION = 'Shall I buy it?';

const WORRY = /\b(scared|afraid|frightened|hurt|hurts|hurting|bully|bullied|bullying|unsafe|stranger|secret|worried|touch(ed|es|ing)?|hit me|hits me|kill|die|run away|hate myself|lonely|crying)\b/;
const SHOP = /\bwhat\b.*\b(buy|shop|sell|sells|for sale|get)\b|\b(show|see|open|what's in|what is in)\b.*\bshop\b|^(the )?shops?$|\bthings to buy\b|\bfor sale\b/;
const BALANCE = /\bhow (much|many)\b.*\b(have|got|money|jar|left|beans|ccd)\b|\bbalance\b|\bmy (jar|money|beans)\b|\bwhat('s| is) in my jar\b/;
const BUY = /\b(?:buy|purchase|order|get me|can i (?:have|get)|i want(?: to (?:buy|get))?|i would like|i'd like|i'll take|how much (?:is|are|for|does)|what does)\b(.*)$/;
const BUY_WORD = /\b(buy|purchase|order)\b/;
const LESSONS = /\b(lessons?|learn|teach|quiz|earn)\b/;
const GOALS = /\b(goals?|saving|savings|save|saved)\b/;
const HELLO = /^(hi|hello|hey|hiya|good (morning|afternoon|evening))\b|\bwhat can you do\b|^help\b/;
// Set answers for the questions a child asks around a purchase, a refusal and saving.
const WHY_NO = /\bwhy\b.*\b(no|not|can'?t|cannot|couldn'?t|refused?|won'?t)\b|\b(rules?|limit|allowed)\b|\bsaid no\b/;
const SAVING = /\b(why|what|how)\b.*\b(save|saving|savings)\b/;
const NEEDS = /\bneeds?\b.*\bwants?\b|\bwants?\b.*\bneeds?\b/;
const WHO = /\bwho are you\b|\bwhat are you\b|\byour name\b|\bare you (a )?(real|robot|person|human|ai)\b/;
const THANKS = /^(thanks|thank you|thx|ta|cheers|ok thanks|great|cool|nice|awesome|bye|goodbye|see you)\b/;
const FILLER = new Set(['a', 'an', 'the', 'some', 'me', 'my', 'it', 'that', 'this', 'one', 'please', 'now', 'too', 'for', 'to', 'of', 'and', 'can', 'you', 'i', 'buy', 'get', 'cost', 'costs']);

const words = (value: string) => plain(value).split(' ').filter((w) => w && !FILLER.has(w));

/** What a message is asking for. Pure word matching: no model, no network. */
export function intentOf(text: string): Intent {
  const said = plain(text);
  if (!said) return { kind: 'unknown' };
  if (WORRY.test(said)) return { kind: 'worry' };
  if (isYes(text)) return { kind: 'yes' };
  if (isNo(text)) return { kind: 'no' };
  if (WHY_NO.test(said)) return { kind: 'whyNo' };
  if (NEEDS.test(said)) return { kind: 'needs' };
  if (SAVING.test(said)) return { kind: 'saving' };
  if (WHO.test(said)) return { kind: 'who' };
  if (SHOP.test(said)) return { kind: 'shop' };
  if (BALANCE.test(said)) return { kind: 'balance' };
  const buy = BUY.exec(said);
  // "I want to learn" is about lessons, not a thing to buy.
  if (buy && (BUY_WORD.test(said) || !(LESSONS.test(said) || GOALS.test(said)))) {
    const query = words(buy[1] ?? '').join(' ');
    return query && !/^(something|anything|stuff|things?)$/.test(query) ? { kind: 'buy', query } : { kind: 'shop' };
  }
  if (LESSONS.test(said)) return { kind: 'lessons' };
  if (GOALS.test(said)) return { kind: 'goals' };
  if (HELLO.test(said)) return { kind: 'hello' };
  if (THANKS.test(said)) return { kind: 'thanks' };
  return { kind: 'unknown' };
}

/**
 * The shop items a child most likely means by `query`. One item back means a clear match; several
 * mean "which one?"; none means the shop has nothing like it.
 */
export function matchItems(query: string, items: ShopItem[]): ShopItem[] {
  const asked = plain(query);
  if (!asked) return [];
  const exact = items.filter((i) => plain(i.name) === asked || i.id.toLowerCase() === asked);
  if (exact.length) return exact;
  const wanted = words(query);
  if (!wanted.length) return [];
  const scored = items
    .map((item) => {
      const name = words(item.name);
      const note = words(item.note ?? '');
      const score = wanted.reduce((sum, w) => sum + (name.includes(w) ? 2 : note.includes(w) ? 1 : 0), 0);
      return { item, score };
    })
    .filter((s) => s.score > 0);
  const best = Math.max(0, ...scored.map((s) => s.score));
  return scored.filter((s) => s.score === best).map((s) => s.item);
}

/** The item the agent offered in its last message, if that message was an offer. */
export function offeredItem(messages: ChatMessage[], items: ShopItem[]): ShopItem | null {
  const before = messages[messages.length - 2];
  if (!before || before.role !== 'assistant' || !before.content.includes(OFFER_QUESTION)) return null;
  const said = plain(before.content);
  const named = items.filter((i) => said.includes(plain(i.name)) && before.content.includes(i.shopName));
  // Longest name wins, so "Kite kit" is not mistaken for a shorter name inside it.
  named.sort((a, b) => b.name.length - a.name.length);
  return named[0] ?? null;
}

const itemCard = (item: ShopItem, offer: boolean): Card => ({ type: 'item', offer, ...item });
const MENU = 'You can ask me: “How much do I have?”, “What can I buy?”, “What lessons are there?” or “My goals”.';

/** One reply from the simple helper. `messages` ends with the child's new message. */
export async function simpleTurn(messages: ChatMessage[], tools: Toolbox, names: { agent: string }): Promise<Turn> {
  const latest = messages[messages.length - 1]?.content ?? '';
  const intent = intentOf(latest);

  switch (intent.kind) {
    case 'worry':
      return { reply: 'That sounds important. Please talk to your parent, guardian or another adult you trust. They can help you. I can only help with money things.', cards: [] };

    case 'hello':
      return { reply: `Hi! I’m ${names.agent}, your money helper. ${MENU}`, cards: [] };

    case 'who':
      return { reply: `I’m ${names.agent}, your money helper. I’m a computer helper, not a person. I look after your jar, and I can only spend what is in it.`, cards: [] };

    case 'thanks':
      return { reply: 'You’re welcome! I’m here when you want to look at your jar, your lessons or your goals.', cards: [] };

    case 'whyNo':
      return {
        reply: 'Your parent or guardian set some rules for me, like how much one thing can cost and what is right for your age. Every shop checks those rules before it sells to me. When a shop says no, nothing is taken from your jar. You can save up, pick something else, or ask your parent or guardian about it.',
        cards: [],
      };

    case 'saving':
      return {
        reply: 'Saving means keeping some money now so you can get something bigger later. Each bit you keep gets you closer. Waiting also gives you time to check you still want it. Ask me for “My goals” to see what you are saving for.',
        cards: [],
      };

    case 'needs':
      return { reply: 'A need is something you must have, like food or a warm coat. A want is something nice to have, like a toy or a game. It is smart to look after needs first, then choose your wants slowly.', cards: [] };

    case 'balance': {
      const { balanceMicroCcd } = await tools.getBalance();
      return { reply: `You have ${ccd(balanceMicroCcd)} CCD in your jar.`, cards: [] };
    }

    case 'shop': {
      const { items, missing } = await tools.listShop();
      if (!items.length) return { reply: 'I can’t see the shop right now. It’s not your fault. We can try again later.', cards: [] };
      const shops = [...new Set(items.map((i) => i.shopName))];
      const away = missing.length ? ` I could not reach ${missing.join(' or ')}.` : '';
      return {
        reply: `Here is what ${shops.join(' and ')} ${shops.length > 1 ? 'have' : 'has'}.${away} You don’t have to buy anything. If you want one, tell me its name.`,
        cards: items.slice(0, 12).map((item) => itemCard(item, false)),
      };
    }

    case 'buy': {
      const { items } = await tools.listShop();
      if (!items.length) return { reply: 'I can’t see the shop right now. We can try again later.', cards: [] };
      const found = matchItems(intent.query, items);
      if (!found.length) return { reply: 'I can’t find that in the shop. Ask “What can I buy?” to see everything.', cards: [] };
      if (found.length > 1) {
        return { reply: 'Which one do you mean? Tell me its name.', cards: found.slice(0, 6).map((item) => itemCard(item, false)) };
      }
      return offer(found[0]!, tools);
    }

    case 'yes': {
      const { items } = await tools.listShop();
      const item = offeredItem(messages, items);
      // No offer on the table, or the offer does not match what the shop sells now: never guess.
      if (!item || !purchaseConfirmed(messages, item)) {
        return { reply: 'I’m not sure what you are saying yes to. Tell me the name of the thing first, and I’ll tell you what it costs.', cards: [] };
      }
      const before = await tools.getBalance().then((b) => b.balanceMicroCcd, () => null);
      const result = await tools.buyItem(item);
      const card = cardForPurchase(result, before);
      if (result.outcome === 'bought') {
        const left = result.balanceMicroCcd ? ` You have ${ccd(result.balanceMicroCcd)} CCD left in your jar.` : '';
        return { reply: `Done. I bought ${item.name} for ${ccd(item.priceMicroCcd)} CCD.${left} Here is your receipt.`, cards: [card] };
      }
      if (result.outcome === 'refused') return { reply: 'The shop said no. Nothing was taken from your jar. Here is why.', cards: [card] };
      return { reply: 'I could not finish that.', cards: [card] };
    }

    case 'no':
      return { reply: 'OK. I won’t buy anything. Keeping your money in the jar is a good choice too.', cards: [] };

    case 'lessons': {
      const lessons = await tools.listLessons();
      if (lessons === null) return { reply: 'I can’t see your lessons right now. We can look again later.', cards: [] };
      const todo = lessons.filter((l) => l.status === 'todo');
      if (!todo.length) {
        return { reply: lessons.length ? 'You have finished all your lessons. Well done!' : 'There are no lessons for you yet.', cards: [] };
      }
      return {
        reply: `You have ${todo.length} ${todo.length === 1 ? 'lesson' : 'lessons'} to do. When you finish one, you earn money for your jar.`,
        cards: todo.slice(0, 6).map((lesson) => ({ type: 'lesson', ...lesson })),
      };
    }

    case 'goals': {
      const goals = await tools.listGoals();
      if (goals === null) return { reply: 'I can’t see your goals right now. We can look again later.', cards: [] };
      if (!goals.length) return { reply: 'You have no goals yet. A goal is something you save up for, a bit at a time.', cards: [] };
      // A goal that was paid out or stopped is not something to save for any more.
      const open = goals.filter((goal) => goal.status !== 'paid' && goal.status !== 'cancelled');
      if (!open.length) {
        const finished = goals.filter((goal) => goal.status === 'paid');
        return {
          reply: finished.length
            ? `You have no goal to save for right now. Your family finished ${finished.length === 1 ? 'this one' : 'these'}. Well done!`
            : 'You have no goal to save for right now. Your parent or guardian can start one.',
          cards: finished.slice(0, 3).map((goal) => ({ type: 'goal', ...goal })),
        };
      }
      return {
        reply: `Here ${open.length === 1 ? 'is your goal' : 'are your goals'}. Every bit you save gets you closer.`,
        cards: open.slice(0, 6).map((goal) => ({ type: 'goal', ...goal })),
      };
    }

    default:
      return { reply: `I’m not sure about that one. I’m best at money things. ${MENU}`, cards: [] };
  }
}

/** States the item and its price and asks. Nothing is bought here. */
async function offer(item: ShopItem, tools: Toolbox): Promise<Turn> {
  const balance = await tools.getBalance().then((b) => b.balanceMicroCcd, () => null);
  const price = BigInt(item.priceMicroCcd);
  let jar = '';
  if (balance != null) {
    jar =
      BigInt(balance) >= price
        ? ` You have ${ccd(balance)} CCD in your jar. You would have ${ccd(BigInt(balance) - price)} CCD left.`
        : ` You have ${ccd(balance)} CCD in your jar. That is not enough yet, so the shop may say no.`;
  }
  return {
    reply: `${item.name} costs ${ccd(item.priceMicroCcd)} CCD at ${item.shopName}.${jar} You don’t have to buy it. ${OFFER_QUESTION}`,
    cards: [itemCard(item, true)],
  };
}
