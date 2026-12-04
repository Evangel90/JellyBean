// The child's conversation with their agent.
// With ANTHROPIC_API_KEY set the agent is Claude with tools. If Claude cannot answer and GEMINI_API_KEY
// is set, Gemini answers with the same tools and rules. If neither can, a small rule-based helper
// answers the common requests (`mode: 'simple'`). Whichever it is, the agent acts only through
// this API's own public routes, and a purchase needs a clear yes from the child first.
import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import Anthropic from '@anthropic-ai/sdk';
import { FAMILY_HEADER, currentFamily, stateFile } from './family-context.ts';
import { findAgent } from './family.ts';
import { canSign, fail, signing } from './shared.ts';
import { claudeTurn } from './chat/claude.ts';
import { GeminiError, geminiTurn } from './chat/gemini.ts';
import type { Card, ChatMessage } from './chat/confirm.ts';
import { chatHistory } from './chat/history.ts';
import { simpleTurn } from './chat/simple.ts';
import { httpToolbox } from './chat/tools.ts';

export const MAX_MESSAGE_CHARS = 500;
export const MAX_MESSAGES = 20;
/** A turn that finishes within this long is answered in the same request; a longer one gets a ticket. */
const ANSWER_INLINE_MS = 8_000;
const KEEP_MS = 15 * 60_000;
const MAX_TICKETS = 200;

type Answer = { reply: string; cards: Card[]; mode: 'claude' | 'gemini' | 'simple' };

/**
 * Checks and trims what the browser sent: the last 20 messages, each at most 500 characters, ending
 * with the child's message. Returns an error word when it cannot be used.
 */
export function readMessages(input: unknown): ChatMessage[] | string {
  if (!Array.isArray(input) || !input.length || input.length > 200) return 'invalid_messages';
  const all: ChatMessage[] = [];
  for (const m of input as { role?: unknown; content?: unknown }[]) {
    if (!m || (m.role !== 'user' && m.role !== 'assistant') || typeof m.content !== 'string') return 'invalid_messages';
    all.push({ role: m.role, content: m.content.trim() });
  }
  const latest = all[all.length - 1]!;
  if (latest.role !== 'user' || !latest.content) return 'last_message_must_be_from_the_child';
  if (latest.content.length > MAX_MESSAGE_CHARS) return 'message_too_long';
  const recent = all.slice(-MAX_MESSAGES).filter((m) => m.content);
  // A model conversation starts with the child; older text is cut to the cap rather than refused.
  while (recent.length && recent[0]!.role !== 'user') recent.shift();
  return recent.map((m) => ({ role: m.role, content: m.content.slice(0, MAX_MESSAGE_CHARS) }));
}

export function chatRoutes() {
  const router = Router();
  const parent = currentFamily().owner;
  const base = `http://localhost:${process.env.PORT ?? 4020}`;
  // The agent's tools call this same API over HTTP. Each call says which family it is for.
  // (When an API key is set, auth.ts adds it to every call this process makes to itself.)
  const self = { [FAMILY_HEADER]: currentFamily().id };

  const history = chatHistory(() => stateFile('chat.json'));

  /** True when the agent is this family's own. A conversation is private to the family it belongs to. */
  const mine = async (tokenId: string) => (await findAgent(tokenId))?.owner_account === parent.address;
  const busy = new Set<string>();
  const tickets = new Map<string, { at: number; tokenId: string; answer?: { status: number; body: Record<string, unknown> } }>();
  const sweep = () => {
    for (const [id, ticket] of tickets) if (Date.now() - ticket.at > KEEP_MS) tickets.delete(id);
  };

  /** Runs one turn to its end. Never throws. */
  async function turn(tokenId: string, messages: ChatMessage[]): Promise<{ status: number; body: Record<string, unknown> }> {
    try {
      // The agent's own public record: who owns it, what it is called and its age band.
      const res = await fetch(`${base}/agents/${tokenId}`, { headers: self, signal: AbortSignal.timeout(20_000) });
      const view = (await res.json().catch(() => null)) as { owner?: string; ageBand?: string | null; profile?: { agent?: string } } | null;
      if (res.status === 404) return { status: 404, body: { error: view && (view as { error?: string }).error === 'not_your_agent' ? 'not_your_agent' : 'not_found' } };
      if (!res.ok || !view) return { status: 502, body: { error: 'The agent could not be read just now' } };
      if (view.owner !== parent.address) return { status: 403, body: { error: 'not_your_agent' } };

      const tools = httpToolbox(base, tokenId, self);
      const persona = { agent: view.profile?.agent ?? 'Bean', ageBand: view.ageBand ?? null };
      let answer: Answer | undefined;
      if (process.env.ANTHROPIC_API_KEY) {
        try {
          answer = { ...(await claudeTurn(messages, tools, persona)), mode: 'claude' };
        } catch (err) {
          // Claude could not be reached or refused the request: the next one in line answers.
          if (err instanceof Anthropic.AuthenticationError) console.error('chat: the Anthropic API key was not accepted');
          else if (err instanceof Anthropic.RateLimitError) console.error('chat: rate limited by the Anthropic API');
          else if (err instanceof Anthropic.APIError) console.error(`chat: Anthropic API error ${err.status}: ${err.message}`);
          else console.error('chat: Claude turn failed:', (err as Error).message);
        }
      }
      // A model throws only before it has tried a purchase, so the same message is safe to hand on.
      if (!answer && process.env.GEMINI_API_KEY) {
        try {
          answer = { ...(await geminiTurn(messages, tools, persona)), mode: 'gemini' };
        } catch (err) {
          if (err instanceof GeminiError) console.error(`chat: Gemini API error ${err.status ?? ''}: ${err.message}`);
          else console.error('chat: Gemini turn failed:', (err as Error).message);
        }
      }
      answer ??= { ...(await simpleTurn(messages, tools, persona)), mode: 'simple' };
      try {
        history.append(tokenId, messages[messages.length - 1]!.content, answer.reply, answer.cards);
      } catch (err) {
        console.error('chat: the conversation could not be saved:', (err as Error).message);
      }
      return { status: 200, body: { status: 'done', ...answer } };
    } catch (err) {
      console.error('chat failure:', err);
      return { status: 502, body: { error: String((err as Error).message ?? err) } };
    }
  }

  // The saved conversation, so the page can show it again and the agent can remember it.
  router.get('/agents/:tokenId/chat/history', async (req, res) => {
    if (!/^\d{1,12}$/.test(req.params.tokenId)) return void res.status(400).json({ error: 'invalid_token_id' });
    try {
      if (!(await mine(req.params.tokenId))) return void res.status(404).json({ error: 'not_your_agent' });
      res.json({ messages: history.load(req.params.tokenId) });
    } catch (err) {
      fail(res, err);
    }
  });

  // Forgets the saved conversation. Nothing on chain changes.
  router.delete('/agents/:tokenId/chat/history', async (req, res) => {
    if (!/^\d{1,12}$/.test(req.params.tokenId)) return void res.status(400).json({ error: 'invalid_token_id' });
    try {
      if (!(await mine(req.params.tokenId))) return void res.status(404).json({ error: 'not_your_agent' });
    } catch (err) {
      return void fail(res, err);
    }
    if (busy.has(req.params.tokenId)) return void res.status(429).json({ error: 'one_turn_at_a_time' });
    history.clear(req.params.tokenId);
    res.json({ messages: [] });
  });

  router.post('/agents/:tokenId/chat', async (req, res) => {
    const tokenId = req.params.tokenId;
    if (!/^\d{1,12}$/.test(tokenId)) return void res.status(400).json({ error: 'invalid_token_id' });
    // The agent can spend, and here the API holds its key. Without that there is no conversation.
    if (!canSign()) return void res.status(403).json({ error: 'agent_keys_not_held_here' });
    const messages = readMessages((req.body as { messages?: unknown } | undefined)?.messages);
    if (typeof messages === 'string') return void res.status(400).json({ error: messages });
    if (busy.has(tokenId)) return void res.status(429).json({ error: 'one_turn_at_a_time' });
    sweep();
    if (tickets.size >= MAX_TICKETS) return void res.status(503).json({ error: 'too_many_conversations_in_progress' });

    busy.add(tokenId);
    const id = randomUUID();
    const ticket: { at: number; tokenId: string; answer?: { status: number; body: Record<string, unknown> } } = { at: Date.now(), tokenId };
    tickets.set(id, ticket);
    const done = turn(tokenId, messages).then((answer) => {
      ticket.answer = answer;
      busy.delete(tokenId);
      return answer;
    });

    // Most turns are quick. One that buys something takes about half a minute: that gets a ticket.
    const quick = await Promise.race([done, new Promise<null>((resolve) => setTimeout(() => resolve(null), ANSWER_INLINE_MS))]);
    if (quick) {
      tickets.delete(id);
      return void res.status(quick.status).json(quick.body);
    }
    res.status(202).json({ status: 'pending', id });
  });

  // The answer to a turn that was still running when its POST returned. Kept for 15 minutes.
  router.get('/agents/:tokenId/chat/:id', (req, res) => {
    const ticket = tickets.get(req.params.id);
    if (!ticket || ticket.tokenId !== req.params.tokenId) return void res.status(404).json({ error: 'unknown_turn' });
    if (!ticket.answer) return void res.json({ status: 'pending' });
    if (ticket.answer.status !== 200) return void res.json({ status: 'failed', httpStatus: ticket.answer.status, error: ticket.answer.body.error });
    res.json(ticket.answer.body);
  });

  // Lets the screen say up front whether it is talking to the AI or the simple helper.
  router.get('/chat/mode', (_req, res) => void res.json({ mode: process.env.ANTHROPIC_API_KEY ? 'claude' : process.env.GEMINI_API_KEY ? 'gemini' : 'simple', enabled: canSign(), devSigner: canSign(), signing: signing() }));

  return router;
}
