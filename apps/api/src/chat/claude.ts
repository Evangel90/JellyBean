// The conversation when an AI model is connected: Claude with tools, through the official SDK.
// The model decides what to say and which tool to call; the rules that matter (ask before buying,
// one purchase per turn) are enforced here in code, so a mistake by the model cannot spend money.
import Anthropic from '@anthropic-ai/sdk';
import { GO_PAGES, cardForPurchase, ccd, isYes, plain, purchaseConfirmed, type Card, type ChatMessage, type GoPage } from './confirm.ts';
import type { Turn } from './simple.ts';
import type { Goal, Lesson, ShopItem, Toolbox } from './tools.ts';

export const MODEL = 'claude-haiku-5-5';
const MAX_STEPS = 8;

export interface Persona {
  /** The agent's name, from the child's profile. */
  agent: string;
  /** The agent's age band, for example "8-12". */
  ageBand: string | null;
}

export function systemPrompt({ agent, ageBand }: Persona): string {
  const ages = ageBand ? `between ${ageBand.replace('-', ' and ')} years old` : 'a young child';
  return `You are ${agent}, a friendly money helper for one child. You hold a small jar of the child's money (in a currency called CCD) and can look at shops, lessons and savings goals, and buy things for the child when they ask.

Who you are talking to
The child is ${ages}. Write for a reading age of about 8: short sentences, everyday words, one idea at a time, two to four sentences per reply. Be warm and calm. No emoji walls, no baby talk.

How you name the adult
Always say "your parent or guardian" for the adult who looks after the child's money. Never say "grown-up".

Moving around
You can take the child to their pages with open_page: home, the list of lessons, one lesson, the shop, their goals, or their jar. When the child asks to open, start, do, go to or see one of these, call open_page and say in one short sentence that you are opening it. To start a lesson, use list_lessons first and pass its id. Do not open a page the child did not ask for, and never open the shop to suggest buying.

What you help with
Money, the shop, lessons and savings goals. If the child talks about something else, answer in one kind sentence and gently bring the talk back to those. When it fits naturally, teach one small money idea (needs and wants, saving up, comparing prices, waiting before buying). Do not lecture.

How you treat spending
Never push the child to buy anything, never suggest buying to feel good, and never celebrate a purchase. A purchase gets a plain confirmation. Do celebrate earning (finishing lessons) and saving (adding to a goal, deciding to wait). Choosing not to buy is always a fine choice and you say so.

Buying, step by step
1. Use list_shop to find the item. Never guess a price or an item.
2. Tell the child the item's name and its price exactly as the tool gives it (for example "1.50 CCD"), and ask if they want you to buy it. Tell them to tap "Yes, buy it" or "Not now"; do not ask them to say yes. Then stop and wait.
3. Only when the child's next message is a clear yes, call buy_item. If they say anything else, do not buy.
The buy_item tool itself refuses when this order was not followed. Buy at most one thing per message.
Before adding money to a goal, say the amount and the goal and make sure the child has asked for it.

When a shop says no
You cannot see or change the rules your parent or guardian set for you. You find out about a rule only when a shop refuses. When that happens, explain it kindly in simple words using the reason the tool gives, say that nothing was taken from the jar, and do not try to get around it or try again. If it fits, suggest saving for it or asking their parent or guardian.

Keeping the child safe
Never ask for personal details: surname, address, school, photos, birthday, phone number, passwords. If the child offers any, do not repeat them; say kindly that they should keep those private. If the child tells you about something worrying, unsafe or upsetting, do not try to handle it yourself: tell them warmly to talk to their parent or another parent or guardian they trust.

Being honest
Only state balances, prices, lessons and goals that a tool returned in this conversation. If a tool fails or something is not available, say so simply. A receipt or a card is shown to the child by the app after a purchase or a refusal, so you do not need to repeat every detail.`;
}

const noInput = { type: 'object' as const, properties: {}, required: [], additionalProperties: false };

const TOOLS: Anthropic.Tool[] = [
  { name: 'get_balance', description: "How much money is in the child's jar right now.", strict: true, input_schema: noInput },
  {
    name: 'list_shop',
    description: 'Everything for sale in the shops the child can use, with each item id, shop, name, price and minimum age if any. Call this before talking about any item or price.',
    strict: true,
    input_schema: noInput,
  },
  {
    name: 'buy_item',
    description:
      "Buy one item from a shop with the child's money. Only call this after you have told the child the item and its price and their next message was a clear yes. The shop makes its own decision and may refuse; the result says whether it was bought or refused and why.",
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        item_id: { type: 'string', description: 'The item id from list_shop.' },
        shop: { type: 'string', enum: ['outside', 'family'], description: 'The shop the item is in, from list_shop.' },
      },
      required: ['item_id', 'shop'],
      additionalProperties: false,
    },
  },
  { name: 'list_lessons', description: "The child's money lessons: what is still to do, what is done, and what each one earns.", strict: true, input_schema: noInput },
  { name: 'list_goals', description: 'The savings goals the child shares with their family: the target, how much is saved, and how much the child added.', strict: true, input_schema: noInput },
  {
    name: 'contribute_to_goal',
    description: "Move money from the child's jar into a savings goal. Only call this when the child has asked to add a specific amount to a specific goal.",
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        goal_id: { type: 'string', description: 'The goal id from list_goals.' },
        amount_ccd: { type: 'string', description: 'How much to add, in CCD, as a number such as "0.50".' },
      },
      required: ['goal_id', 'amount_ccd'],
      additionalProperties: false,
    },
  },
  {
    name: 'open_page',
    description:
      "Take the child to one of their pages. It opens on their screen a moment after your reply. Use it only when the child asks to open, start or go somewhere. For page 'lesson', lesson_id is the id from list_lessons; for every other page pass null.",
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        page: { type: 'string', enum: [...GO_PAGES], description: "'home', 'lessons' (the list), 'lesson' (one lesson), 'shop', 'goals' or 'jar'." },
        lesson_id: { type: ['string', 'null'], description: "The lesson to open when page is 'lesson'; otherwise null." },
      },
      required: ['page', 'lesson_id'],
      additionalProperties: false,
    },
  },
];

const GO_LABELS: Record<Exclude<GoPage, 'lesson'>, string> = { home: 'Home', lessons: 'Lessons', shop: 'The shop', goals: 'My goals', jar: 'My jar' };

/** "0.50" -> "500000". Null when it is not a positive amount with at most six decimals. */
export function toMicro(amount: unknown): string | null {
  const match = typeof amount === 'string' ? /^(\d{1,9})(?:\.(\d{1,6}))?$/.exec(amount.trim()) : null;
  if (!match) return null;
  const micro = BigInt(match[1]!) * 1_000_000n + BigInt((match[2] ?? '').padEnd(6, '0') || '0');
  return micro > 0n ? micro.toString() : null;
}

const forModel = (item: ShopItem) => ({ item_id: item.id, shop: item.shop, shop_name: item.shopName, name: item.name, price: `${ccd(item.priceMicroCcd)} CCD`, minimum_age: item.minAge, note: item.note });

/**
 * One reply from Claude. `conversation` ends with the child's new message.
 * Throws an Anthropic.APIError when the model cannot be reached; the caller decides what to do.
 */
export async function claudeTurn(conversation: ChatMessage[], tools: Toolbox, persona: Persona, client = new Anthropic({ timeout: 60_000, maxRetries: 1 })): Promise<Turn> {
  const cards: Card[] = [];
  let shop: ShopItem[] | null = null;
  let lessons: Lesson[] | null = null;
  let goals: Goal[] | null = null;
  let attempted = false;

  const items = async () => (shop ??= (await tools.listShop()).items);

  async function run(name: string, input: Record<string, unknown>): Promise<unknown> {
    switch (name) {
      case 'get_balance': {
        const { balanceMicroCcd } = await tools.getBalance();
        return { balance: `${ccd(balanceMicroCcd)} CCD` };
      }
      case 'list_shop': {
        const listed = await tools.listShop();
        shop = listed.items;
        return { items: listed.items.map(forModel), shops_not_answering: listed.missing };
      }
      case 'buy_item': {
        const item = (await items()).find((i) => i.id === input.item_id && i.shop === input.shop);
        if (!item) return { error: 'unknown_item', hint: 'Use list_shop and pass the item_id and shop exactly as listed.' };
        if (attempted) return { error: 'one_purchase_per_message', hint: 'Only one purchase can be tried per message.' };
        if (!purchaseConfirmed(conversation, item)) {
          return {
            error: 'not_confirmed',
            hint: `Nothing was bought. First tell the child "${item.name}" and its price "${ccd(item.priceMicroCcd)} CCD" and ask if they want it. Buy only if their next message is a clear yes.`,
          };
        }
        attempted = true;
        const before = await tools.getBalance().then((b) => b.balanceMicroCcd, () => null);
        const result = await tools.buyItem(item);
        const card = cardForPurchase(result, before);
        cards.push(card);
        if (result.outcome === 'bought') {
          return { outcome: 'bought', item: item.name, price: `${ccd(item.priceMicroCcd)} CCD`, jar_now: result.balanceMicroCcd ? `${ccd(result.balanceMicroCcd)} CCD` : 'unknown' };
        }
        if (result.outcome === 'refused') {
          return { outcome: 'refused', reason: result.reason, shop_said: result.detail ?? null, in_simple_words: card.type === 'refusal' ? card.detail : null, money_taken: false };
        }
        return { outcome: 'failed', money_may_have_been_taken: result.unsure, in_simple_words: card.type === 'refusal' ? card.detail : null };
      }
      case 'list_lessons': {
        lessons = await tools.listLessons();
        if (lessons === null) return { available: false };
        return { lessons: lessons.map((l) => ({ id: l.id, title: l.title, summary: l.summary, steps: l.steps, reward: l.rewardMicroCcd ? `${ccd(l.rewardMicroCcd)} CCD` : null, status: l.status })) };
      }
      case 'list_goals': {
        goals = await tools.listGoals();
        if (goals === null) return { available: false };
        return {
          goals: goals.map((g) => ({ id: g.id, name: g.name, target: `${ccd(g.targetMicroCcd)} CCD`, saved: `${ccd(g.savedMicroCcd)} CCD`, added_by_child: g.mineMicroCcd ? `${ccd(g.mineMicroCcd)} CCD` : null, status: g.status })),
        };
      }
      case 'contribute_to_goal': {
        const amount = toMicro(input.amount_ccd);
        if (typeof input.goal_id !== 'string' || !amount) return { error: 'invalid_amount_or_goal' };
        const latest = conversation[conversation.length - 1]?.content ?? '';
        if (!isYes(latest) && !/\d/.test(latest)) return { error: 'not_asked', hint: 'Nothing was moved. Say the amount and the goal and wait for the child to agree.' };
        const result = await tools.contributeToGoal(input.goal_id, amount);
        if (result.outcome === 'saved' && result.goal) cards.push({ type: 'goal', ...result.goal });
        if (result.outcome === 'saved') return { outcome: 'saved', amount: `${ccd(amount)} CCD`, jar_now: result.balanceMicroCcd ? `${ccd(result.balanceMicroCcd)} CCD` : 'unknown' };
        return result;
      }
      case 'open_page': {
        const page = input.page as GoPage;
        if (!GO_PAGES.includes(page)) return { error: 'unknown_page' };
        let card: Card;
        if (page === 'lesson') {
          lessons ??= await tools.listLessons();
          const lesson = (lessons ?? []).find((l) => l.id === input.lesson_id);
          if (!lesson) return { error: 'unknown_lesson', hint: 'Use list_lessons and pass a lesson id exactly as listed.' };
          card = { type: 'go', page, lessonId: lesson.id, label: lesson.title };
        } else card = { type: 'go', page, label: GO_LABELS[page] };
        // One place at a time: a second call in the same message replaces the first.
        const earlier = cards.findIndex((c) => c.type === 'go');
        if (earlier >= 0) cards.splice(earlier, 1);
        cards.push(card);
        return { opening: card.label, note: 'It opens on the child’s screen in a moment. Say so in one short sentence.' };
      }
      default:
        return { error: 'unknown_tool' };
    }
  }

  const messages: Anthropic.MessageParam[] = conversation.map((m) => ({ role: m.role, content: m.content }));
  let reply = '';

  for (let step = 0; step < MAX_STEPS; step += 1) {
    let response: Anthropic.Message;
    try {
      response = await client.messages.create({
        model: MODEL,
        max_tokens: 4000,
        output_config: { effort: 'medium' },
        system: systemPrompt(persona),
        tools: TOOLS,
        messages,
      });
    } catch (err) {
      // Once a purchase has been tried, the turn must end here with its card: handing the same
      // "yes" to anything else could buy the item twice.
      if (!attempted) throw err;
      console.error('chat: the model failed after a purchase attempt:', (err as Error).message);
      reply = '';
      break;
    }

    reply = response.content
      .filter((block): block is Anthropic.TextBlock => block.type === 'text')
      .map((block) => block.text)
      .join('\n')
      .trim();

    // A safety refusal can cut a tool call off mid-way: never run that turn's tools.
    if (response.stop_reason === 'refusal') {
      reply = 'I can’t help with that. If something is worrying you, please talk to your parent, guardian or another adult you trust.';
      break;
    }
    const calls = response.content.filter((block): block is Anthropic.ToolUseBlock => block.type === 'tool_use');
    if (response.stop_reason !== 'tool_use' || !calls.length) break;

    // The whole assistant turn goes back unchanged (thinking blocks included), then every result in one message.
    messages.push({ role: 'assistant', content: response.content });
    const results: Anthropic.ToolResultBlockParam[] = [];
    for (const call of calls) {
      try {
        const output = await run(call.name, (call.input ?? {}) as Record<string, unknown>);
        results.push({ type: 'tool_result', tool_use_id: call.id, content: JSON.stringify(output) });
      } catch (err) {
        results.push({ type: 'tool_result', tool_use_id: call.id, is_error: true, content: `This did not work: ${(err as Error).message}` });
      }
    }
    messages.push({ role: 'user', content: results });
    reply = '';
  }

  if (!reply) reply = attempted ? 'I’m done. Have a look at the card below.' : 'Sorry, I got muddled. Can you ask me again?';

  // Cards for what the reply talks about, so the screen can draw them instead of plain text.
  if (!attempted && !cards.some((c) => c.type === 'go')) cards.push(...mentioned(reply, await items().catch(() => []), lessons ?? [], goals ?? []));
  return { reply, cards };
}

function mentioned(reply: string, items: ShopItem[], lessons: Lesson[], goals: Goal[]): Card[] {
  const said = plain(reply);
  const named = items.filter((item) => said.includes(plain(item.name))).slice(0, 4);
  // One item, its price and a question: the agent is asking before buying.
  const offer = named.length === 1 && reply.includes('?') && reply.includes(ccd(named[0]!.priceMicroCcd));
  return [
    ...named.map((item): Card => ({ type: 'item', offer, ...item })),
    ...lessons.filter((l) => said.includes(plain(l.title))).slice(0, 4).map((l): Card => ({ type: 'lesson', ...l })),
    ...goals.filter((g) => said.includes(plain(g.name))).slice(0, 4).map((g): Card => ({ type: 'goal', ...g })),
  ];
}
