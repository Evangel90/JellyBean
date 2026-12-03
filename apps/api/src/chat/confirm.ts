// The rule that guards every purchase made from a conversation, whoever is doing the talking
// (Claude or the simple helper): the agent must first have named the item and asked, and the
// child's very next message must be a clear yes. It is checked in code, not left to a prompt.
import type { BuyResult, Goal, Lesson, ShopItem } from './tools.ts';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export type Card =
  /** `offer` is true when the agent is asking "shall I buy it?" about this item. */
  | ({ type: 'item'; offer: boolean } & ShopItem)
  | { type: 'receipt'; transaction: string; explorerUrl: string; item: ShopItem; balanceMicroCcd: string | null }
  /** `detail` is a sentence for the child. `unsure` is true when a payment may have gone out anyway. */
  | { type: 'refusal'; reason: string; detail: string; item: ShopItem; auditUrl: string | null; unsure?: boolean }
  | ({ type: 'lesson' } & Lesson)
  | ({ type: 'goal' } & Goal)
  /** The agent is taking the child to one of their pages. `lessonId` is set when `page` is 'lesson'. */
  | { type: 'go'; page: GoPage; lessonId?: string; label: string };

export const GO_PAGES = ['home', 'lessons', 'lesson', 'shop', 'goals', 'jar'] as const;
export type GoPage = (typeof GO_PAGES)[number];

export const plain = (value: string) =>
  value
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/[^a-z0-9'+ ]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const YES_START = /^(yes|yeah|yep|yup|ok|okay|sure|please do|do it|go ahead|go on|buy it)\b/;
const YES_WORDS = new Set(['yes', 'yeah', 'yep', 'yup', 'ok', 'okay', 'sure', 'please', 'do', 'it', 'go', 'ahead', 'on', 'buy', 'thanks', 'thank', 'you', 'that', 'one']);

/** A clear yes and nothing else: "yes", "Yes, buy it!", "ok please". Not "yes but...", not "ok what else?". */
export function isYes(text: string): boolean {
  const said = plain(text);
  return YES_START.test(said) && !text.includes('?') && said.split(' ').every((word) => YES_WORDS.has(word));
}

export function isNo(text: string): boolean {
  return /^(no|nope|nah|not now|not today|stop|cancel|never mind|nevermind|don't|dont|do not|maybe later|later)\b/.test(plain(text));
}

/** microCCD -> "1.50". */
export function ccd(micro: string | bigint): string {
  const n = BigInt(micro);
  const cents = ((n < 0n ? -n : n) + 5000n) / 10000n;
  return `${cents / 100n}.${String(cents % 100n).padStart(2, '0')}`;
}

/**
 * True only when the child's latest message is a clear yes AND the agent's message just before it
 * named this item with its price and asked a question. Anything else means "ask first".
 */
export function purchaseConfirmed(messages: ChatMessage[], item: ShopItem): boolean {
  const last = messages[messages.length - 1];
  const before = messages[messages.length - 2];
  if (!last || last.role !== 'user' || !before || before.role !== 'assistant') return false;
  if (!isYes(last.content)) return false;
  const asked = plain(before.content);
  return before.content.includes('?') && asked.includes(plain(item.name)) && before.content.includes(ccd(item.priceMicroCcd));
}

/** What a child is told when the shop says no. The agent only knows what the shop told it. */
export function kidRefusal(reason: string, item: ShopItem, balanceMicroCcd?: string | null): string {
  const short = balanceMicroCcd != null && BigInt(item.priceMicroCcd) > BigInt(balanceMicroCcd);
  switch (reason) {
    case 'age_gate':
      return `${item.name} is for older kids${item.minAge ? ` (ages ${item.minAge} and up)` : ''}. The shop checked my badge and said no.`;
    case 'over_cap':
      return `${item.name} costs more than you can spend in one go. Your parent or guardian sets that limit. Big things are good to save for.`;
    case 'paused':
      return 'Your parent or guardian has paused buying for now. You can ask them about it.';
    case 'revoked':
      return 'I can’t buy things any more. Please talk to your parent or guardian.';
    case 'no_adult_proof':
      return 'This shop needs a parent or guardian check first. Please ask your parent or guardian.';
    case 'registry_unavailable':
      return 'The shop could not check my badge just now. We can try again later.';
    case 'payment_invalid':
    case 'settlement_failed':
      return short
        ? `There is not enough in your jar for ${item.name} yet. You can earn more with lessons.`
        : 'The shop could not take the payment. We can try again later.';
    default:
      return 'The shop said no this time. Please ask your parent or guardian if you want to know more.';
  }
}

/** The card for the end of a purchase attempt. */
export function cardForPurchase(result: BuyResult, balanceBefore?: string | null): Card {
  if (result.outcome === 'bought') {
    return { type: 'receipt', transaction: result.transaction, explorerUrl: result.explorerUrl, item: result.item, balanceMicroCcd: result.balanceMicroCcd };
  }
  if (result.outcome === 'refused') {
    return { type: 'refusal', reason: result.reason, detail: kidRefusal(result.reason, result.item, balanceBefore), item: result.item, auditUrl: result.auditUrl };
  }
  return {
    type: 'refusal',
    reason: result.unsure ? 'unsure' : 'not_reached',
    detail: result.unsure
      ? 'I’m not sure if the shop took the money. Please ask your parent or guardian to check your jar before we try again.'
      : 'I could not reach the shop. Nothing was taken from your jar. We can try again later.',
    item: result.item,
    auditUrl: null,
    unsure: result.unsure,
  };
}
