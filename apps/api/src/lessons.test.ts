import { describe, expect, it } from 'vitest';
import { LESSONS, lessonById, markAnswers, publicLesson } from './lessons-content.ts';
import { DAILY_CAP, DEFAULT_REWARD, PENDING_MS, claim, decide, earnedToday, emptyState, enabledOf, lessonNames, release, rewardOf, settle } from './lessons.ts';

const lesson = lessonById('needs-wants')!;
const right = lesson.questions.map((q) => q.answer);
const noon = new Date('2026-12-02T12:00:00Z');

describe('lesson content', () => {
  it('has five lessons, each with 4 to 5 steps and 3 questions whose answer is one of the options', () => {
    expect(LESSONS).toHaveLength(5);
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(5);
    for (const l of LESSONS) {
      expect(l.steps.length).toBeGreaterThanOrEqual(4);
      expect(l.steps.length).toBeLessThanOrEqual(5);
      expect(l.questions).toHaveLength(3);
      for (const q of l.questions) {
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.answer).toBeLessThan(q.options.length);
        expect(q.explanation.length).toBeGreaterThan(0);
      }
      // The id travels in a 256-byte payment memo next to the agent's id.
      expect(l.id.length).toBeLessThanOrEqual(24);
    }
  });

  it('never sends answers or explanations with the public lesson', () => {
    for (const l of LESSONS) {
      const sent = JSON.stringify(publicLesson(l));
      expect(sent).not.toContain('"answer"');
      expect(sent).not.toContain('"explanation"');
    }
  });

  it('names every lesson for the timeline', () => {
    expect(lessonNames()['needs-wants']).toBe('Needs and wants');
    expect(Object.keys(lessonNames())).toHaveLength(5);
  });
});

describe('marking', () => {
  it('passes a full score', () => {
    expect(markAnswers(lesson, right)).toEqual({ passed: true, correct: 3, total: 3, wrong: [] });
  });

  it('says which questions were wrong, with the explanation and without the right option', () => {
    const picks = [...right];
    picks[1] = (right[1]! + 1) % lesson.questions[1]!.options.length;
    const marked = markAnswers(lesson, picks)!;
    expect(marked.passed).toBe(false);
    expect(marked.correct).toBe(2);
    expect(marked.wrong).toEqual([{ question: 1, explanation: lesson.questions[1]!.explanation }]);
    expect(JSON.stringify(marked)).not.toContain('answer');
  });

  it('rejects answers that do not fit the lesson', () => {
    expect(markAnswers(lesson, undefined)).toBeUndefined();
    expect(markAnswers(lesson, 'abc')).toBeUndefined();
    expect(markAnswers(lesson, right.slice(0, 2))).toBeUndefined();
    expect(markAnswers(lesson, [...right, 0])).toBeUndefined();
    expect(markAnswers(lesson, [right[0], right[1], 99])).toBeUndefined();
    expect(markAnswers(lesson, [right[0], right[1], -1])).toBeUndefined();
    expect(markAnswers(lesson, [right[0], right[1], 1.5])).toBeUndefined();
    expect(markAnswers(lesson, [right[0], right[1], String(right[2])])).toBeUndefined();
  });
});

describe('reward rules', () => {
  it('defaults to 0.5 CCD and switched on, until the parent says otherwise', () => {
    const state = emptyState();
    expect(rewardOf(state, 'saving')).toBe(DEFAULT_REWARD);
    expect(DEFAULT_REWARD).toBe(500_000n);
    expect(enabledOf(state, 'saving')).toBe(true);
    state.lessons.saving = { rewardMicroCcd: '250000', enabled: false };
    expect(rewardOf(state, 'saving')).toBe(250_000n);
    expect(enabledOf(state, 'saving')).toBe(false);
  });

  it('pays a lesson once per agent', () => {
    const state = emptyState();
    expect(decide(state, '1628', 'saving', 500_000n, noon)).toBe('pay');
    claim(state, '1628', 'saving', 500_000n, noon);
    // While the payment is on its way a second request is held off.
    expect(decide(state, '1628', 'saving', 500_000n, noon)).toBe('in_progress');
    settle(state, '1628', 'saving', 'abc123');
    expect(decide(state, '1628', 'saving', 500_000n, noon)).toBe('already_done');
    // Not the next day either, and not at a new price.
    expect(decide(state, '1628', 'saving', 1_000_000n, new Date('2026-12-09T12:00:00Z'))).toBe('already_done');
    // Another agent has its own record.
    expect(decide(state, '1645', 'saving', 500_000n, noon)).toBe('pay');
  });

  it('lets the child try again when the payment failed, but never drops a paid reward', () => {
    const state = emptyState();
    claim(state, '1628', 'saving', 500_000n, noon);
    release(state, '1628', 'saving');
    expect(decide(state, '1628', 'saving', 500_000n, noon)).toBe('pay');

    claim(state, '1628', 'saving', 500_000n, noon);
    settle(state, '1628', 'saving', 'abc123');
    release(state, '1628', 'saving');
    expect(decide(state, '1628', 'saving', 500_000n, noon)).toBe('already_done');
  });

  it('forgets a payment that never finished after ten minutes', () => {
    const state = emptyState();
    claim(state, '1628', 'saving', 500_000n, noon);
    const later = new Date(noon.getTime() + PENDING_MS + 1);
    expect(decide(state, '1628', 'saving', 500_000n, later)).toBe('pay');
    expect(earnedToday(state, '1628', later)).toBe(0n);
  });

  it('stops at 2 CCD a day for one agent and starts again the next day', () => {
    const state = emptyState();
    for (const id of ['needs-wants', 'saving', 'earning', 'prices']) {
      expect(decide(state, '1628', id, 500_000n, noon)).toBe('pay');
      claim(state, '1628', id, 500_000n, noon);
      settle(state, '1628', id, `tx-${id}`);
    }
    expect(earnedToday(state, '1628', noon)).toBe(DAILY_CAP);
    expect(decide(state, '1628', 'safe-online', 500_000n, noon)).toBe('daily_cap');
    // The cap is per agent.
    expect(decide(state, '1645', 'safe-online', 500_000n, noon)).toBe('pay');
    // A new UTC day.
    const tomorrow = new Date('2026-12-03T00:00:01Z');
    expect(earnedToday(state, '1628', tomorrow)).toBe(0n);
    expect(decide(state, '1628', 'safe-online', 500_000n, tomorrow)).toBe('pay');
  });

  it('counts a reward on its way towards the day, and refuses one that would go over', () => {
    const state = emptyState();
    claim(state, '1628', 'saving', 1_500_000n, noon);
    expect(earnedToday(state, '1628', noon)).toBe(1_500_000n);
    expect(decide(state, '1628', 'earning', 1_000_000n, noon)).toBe('daily_cap');
    expect(decide(state, '1628', 'earning', 500_000n, noon)).toBe('pay');
  });

  it('finishes a lesson with no reward without a payment', () => {
    const state = emptyState();
    const entry = claim(state, '1628', 'saving', 0n, noon);
    expect(entry.pending).toBeUndefined();
    expect(decide(state, '1628', 'saving', 0n, noon)).toBe('already_done');
  });
});
