// What a child and their agent have said to each other, kept between visits so the agent remembers.
// One short transcript per agent, in a JSON file next to the rest of the family's state. Nothing
// here goes on chain. The child or the parent can clear it.
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SECRETS_DIR } from '@jellybean/concordium';
import type { Card, ChatMessage } from './confirm.ts';

export interface SavedMessage extends ChatMessage {
  at: string;
  cards?: Card[];
}

/** The most that is kept for one agent. Older messages fall off the start. */
export const MAX_SAVED = 60;

/** `where` is the file, or a function that names it at each read and write (one file per family). */
export function chatHistory(where: string | (() => string) = join(SECRETS_DIR, 'chat.json')) {
  const path = () => (typeof where === 'string' ? where : where());
  const read = (): Record<string, SavedMessage[]> => {
    const file = path();
    if (!existsSync(file)) return {};
    try {
      return JSON.parse(readFileSync(file, 'utf8')) as Record<string, SavedMessage[]>;
    } catch {
      return {};
    }
  };
  const write = (all: Record<string, SavedMessage[]>) => {
    const file = path();
    const tmp = `${file}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(all), { mode: 0o600 });
    renameSync(tmp, file);
  };

  return {
    load: (tokenId: string): SavedMessage[] => read()[tokenId] ?? [],
    /** Saves one finished turn: what the child said and what the agent answered. */
    append(tokenId: string, said: string, reply: string, cards: Card[]): void {
      const all = read();
      const at = new Date().toISOString();
      const next = [...(all[tokenId] ?? []), { role: 'user' as const, content: said, at }, { role: 'assistant' as const, content: reply, at, ...(cards.length ? { cards } : {}) }];
      const kept = next.slice(-MAX_SAVED);
      // A transcript starts with the child, so a trimmed one never opens on half a turn.
      while (kept.length && kept[0]!.role !== 'user') kept.shift();
      all[tokenId] = kept;
      write(all);
    },
    clear(tokenId: string): void {
      const all = read();
      if (!(tokenId in all)) return;
      delete all[tokenId];
      write(all);
    },
  };
}
