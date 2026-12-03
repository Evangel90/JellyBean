import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MAX_SAVED, chatHistory } from './history.ts';

const fresh = () => chatHistory(join(mkdtempSync(join(tmpdir(), 'jb-chat-')), 'chat.json'));

describe('the saved conversation', () => {
  it('starts empty and keeps each turn in order, per agent', () => {
    const h = fresh();
    expect(h.load('1')).toEqual([]);
    h.append('1', 'hi', 'hello', []);
    h.append('1', 'what can I buy?', 'a book', [{ type: 'lesson' } as never]);
    h.append('2', 'other child', 'other answer', []);
    expect(h.load('1').map((m) => [m.role, m.content])).toEqual([['user', 'hi'], ['assistant', 'hello'], ['user', 'what can I buy?'], ['assistant', 'a book']]);
    expect(h.load('1')[1]!.cards).toBeUndefined();
    expect(h.load('1')[3]!.cards).toHaveLength(1);
    expect(h.load('2')).toHaveLength(2);
  });

  it('drops the oldest turns past the cap and still starts with the child', () => {
    const h = fresh();
    for (let i = 0; i < MAX_SAVED; i++) h.append('1', `q${i}`, `a${i}`, []);
    const kept = h.load('1');
    expect(kept).toHaveLength(MAX_SAVED);
    expect(kept[0]!.role).toBe('user');
    expect(kept.at(-1)!.content).toBe(`a${MAX_SAVED - 1}`);
  });

  it('forgets one agent without touching another', () => {
    const h = fresh();
    h.append('1', 'hi', 'hello', []);
    h.append('2', 'hi', 'hello', []);
    h.clear('1');
    expect(h.load('1')).toEqual([]);
    expect(h.load('2')).toHaveLength(2);
  });
});
