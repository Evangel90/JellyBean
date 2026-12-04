// The conversation when Gemini answers: the backup for when Claude cannot be reached. Plain HTTPS to
// Google's API, no SDK. The agent's character, tools and spending rules are in agent.ts.
import { DECLINED, MAX_STEPS, TOOLS, openTurn, systemPrompt, type Persona } from './agent.ts';
import type { ChatMessage } from './confirm.ts';
import type { Turn } from './simple.ts';
import type { Toolbox } from './tools.ts';

/** Tried in order. The first that answers carries the whole turn. */
export const GEMINI_MODELS = (process.env.GEMINI_MODEL ?? 'gemini-flash-lite-latest,gemini-2.5-flash,gemini-flash-latest').split(',').map((m) => m.trim()).filter(Boolean);
const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';

export class GeminiError extends Error {
  constructor(
    message: string,
    public status: number | null,
  ) {
    super(message);
  }
}

/** Gemini's schema dialect: no additionalProperties, and "string or null" is `nullable`. */
export function geminiSchema(schema: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(schema)) {
    if (key === 'additionalProperties') continue;
    if (key === 'type' && Array.isArray(value)) {
      out.type = value.find((t) => t !== 'null');
      if (value.includes('null')) out.nullable = true;
    } else if (key === 'properties' && value && typeof value === 'object') {
      out.properties = Object.fromEntries(Object.entries(value as Record<string, Record<string, unknown>>).map(([name, prop]) => [name, geminiSchema(prop)]));
    } else out[key] = value;
  }
  return out;
}

const GEMINI_TOOLS = [{ functionDeclarations: TOOLS.map((tool) => ({ name: tool.name, description: tool.description, parameters: geminiSchema(tool.schema) })) }];

type Part = { text?: string; thought?: boolean; functionCall?: { name: string; args?: Record<string, unknown>; id?: string }; [key: string]: unknown };
type Content = { role: 'user' | 'model'; parts: Part[] };
interface Reply {
  candidates?: { content?: Content; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  error?: { message?: string };
}

export type Ask = (body: Record<string, unknown>) => Promise<Reply>;

async function post(model: string, body: Record<string, unknown>): Promise<Reply> {
  let res: Response;
  try {
    res = await fetch(`${ENDPOINT}/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY ?? '' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
  } catch (err) {
    throw new GeminiError(`${model} could not be reached: ${(err as Error).message}`, null);
  }
  const json = (await res.json().catch(() => null)) as Reply | null;
  if (!res.ok || !json) throw new GeminiError(`${model}: ${json?.error?.message ?? `HTTP ${res.status}`}`, res.status);
  return json;
}

/** Busy, over quota or unreachable: worth trying again or elsewhere. A bad key or a bad request is not. */
const passing = (err: unknown) => err instanceof GeminiError && (err.status === null || err.status === 429 || err.status >= 500);

/**
 * The sender for one turn. Free models are often busy, so the first call walks down GEMINI_MODELS
 * until one answers. Later calls stay with that model (its replies carry signatures only it accepts)
 * and try once more if it stumbles. The next turn starts with the model that answered this one.
 */
let lastGood: string | null = null;
export function googleAsk(models = GEMINI_MODELS, send = post, pauseMs = 1_500): Ask {
  let chosen: string | null = null;
  if (lastGood && models.includes(lastGood)) models = [lastGood, ...models.filter((m) => m !== lastGood)];
  return async (body) => {
    if (chosen) {
      try {
        return await send(chosen, body);
      } catch (err) {
        if (!passing(err)) throw err;
        await new Promise((resolve) => setTimeout(resolve, pauseMs));
        return send(chosen, body);
      }
    }
    let last: unknown = new GeminiError('No Gemini model is configured', null);
    for (const model of models) {
      try {
        const reply = await send(model, body);
        chosen = lastGood = model;
        return reply;
      } catch (err) {
        last = err;
        if (!passing(err)) break;
        console.error(`chat: ${(err as Error).message}`);
      }
    }
    throw last;
  };
}

/**
 * One reply from Gemini. `conversation` ends with the child's new message.
 * Throws a GeminiError when the model cannot be reached; the caller decides what to do.
 */
export async function geminiTurn(conversation: ChatMessage[], tools: Toolbox, persona: Persona, ask: Ask = googleAsk()): Promise<Turn> {
  const turn = openTurn(conversation, tools);
  const contents: Content[] = conversation.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
  let reply = '';

  for (let step = 0; step < MAX_STEPS; step += 1) {
    let response: Reply;
    try {
      response = await ask({
        systemInstruction: { parts: [{ text: systemPrompt(persona) }] },
        contents,
        tools: GEMINI_TOOLS,
        generationConfig: { maxOutputTokens: 4000 },
      });
    } catch (err) {
      if (!turn.attempted()) throw err;
      console.error('chat: Gemini failed after a purchase attempt:', (err as Error).message);
      reply = '';
      break;
    }

    const candidate = response.candidates?.[0];
    const parts = candidate?.content?.parts ?? [];
    const blocked = response.promptFeedback?.blockReason || ['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII'].includes(candidate?.finishReason ?? '');
    // A blocked answer can be cut off mid-way: never run that turn's tools.
    if (blocked) {
      reply = DECLINED;
      break;
    }

    reply = parts
      .filter((part) => typeof part.text === 'string' && !part.thought)
      .map((part) => part.text)
      .join('') // Gemini splits one sentence across parts
      .trim();
    const calls = parts.filter((part) => part.functionCall);
    if (!calls.length) break;

    // The model's turn goes back unchanged (it carries signatures Gemini checks), then every result in one message.
    contents.push({ role: 'model', parts });
    const results: Part[] = [];
    for (const { functionCall: call } of calls) {
      let output: unknown;
      try {
        output = await turn.run(call!.name, call!.args ?? {});
      } catch (err) {
        output = { error: `This did not work: ${(err as Error).message}` };
      }
      results.push({ functionResponse: { name: call!.name, ...(call!.id ? { id: call!.id } : {}), response: output as Record<string, unknown> } });
    }
    contents.push({ role: 'user', parts: results });
    reply = '';
  }

  return turn.finish(reply);
}
