// The conversation when Claude is connected, through the official SDK. The agent's character, tools
// and spending rules are in agent.ts.
import Anthropic from '@anthropic-ai/sdk';
import { DECLINED, MAX_STEPS, TOOLS, openTurn, systemPrompt, type Persona } from './agent.ts';
import type { ChatMessage } from './confirm.ts';
import type { Turn } from './simple.ts';
import type { Toolbox } from './tools.ts';

export const MODEL = 'claude-haiku-5-5';

const CLAUDE_TOOLS: Anthropic.Tool[] = TOOLS.map((tool) => ({ name: tool.name, description: tool.description, strict: true, input_schema: tool.schema }));

/**
 * One reply from Claude. `conversation` ends with the child's new message.
 * Throws an Anthropic.APIError when the model cannot be reached; the caller decides what to do.
 */
export async function claudeTurn(conversation: ChatMessage[], tools: Toolbox, persona: Persona, client = new Anthropic({ timeout: 60_000, maxRetries: 1 })): Promise<Turn> {
  const turn = openTurn(conversation, tools);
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
        tools: CLAUDE_TOOLS,
        messages,
      });
    } catch (err) {
      if (!turn.attempted()) throw err;
      console.error('chat: Claude failed after a purchase attempt:', (err as Error).message);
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
      reply = DECLINED;
      break;
    }
    const calls = response.content.filter((block): block is Anthropic.ToolUseBlock => block.type === 'tool_use');
    if (response.stop_reason !== 'tool_use' || !calls.length) break;

    // The whole assistant turn goes back unchanged (thinking blocks included), then every result in one message.
    messages.push({ role: 'assistant', content: response.content });
    const results: Anthropic.ToolResultBlockParam[] = [];
    for (const call of calls) {
      try {
        const output = await turn.run(call.name, (call.input ?? {}) as Record<string, unknown>);
        results.push({ type: 'tool_result', tool_use_id: call.id, content: JSON.stringify(output) });
      } catch (err) {
        results.push({ type: 'tool_result', tool_use_id: call.id, is_error: true, content: `This did not work: ${(err as Error).message}` });
      }
    }
    messages.push({ role: 'user', content: results });
    reply = '';
  }

  return turn.finish(reply);
}
