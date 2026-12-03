// Words and small sums shared by the child's home and "My jar" screens: what happened to the jar,
// said kindly, in sentences an eight-year-old can read.
import { ccd, useApi } from '@/lib/live';

const WHY_NO = {
  age_gate: 'It is for older kids.',
  over_cap: 'It cost more than you can spend in one go.',
  paused: 'Your parent or guardian had paused buying.',
  revoked: 'Buying was switched off.',
  no_adult_proof: 'The shop needed a parent or guardian check first.',
  payment_invalid: 'The payment did not go through.',
  settlement_failed: 'The payment did not go through.',
};

const abs = (micro) => {
  const n = BigInt(micro ?? '0');
  return n < 0n ? -n : n;
};

/**
 * One thing that happened -> what the child reads.
 * `names` maps lesson, goal and family-shop item ids to their names, where known.
 * Returns { ico, icon, title, detail, amount, tone } (amount is '' for a "no").
 */
export function kidEvent(event, names = {}) {
  const thing = event.itemName ?? names[event.itemId] ?? null;
  const amount = ccd(abs(event.amountMicroCcd));
  switch (event.type) {
    case 'earn':
      return { ico: 'in', icon: 'i-gift', title: 'You earned money', detail: thing ? `For finishing “${thing}”.` : 'For finishing a lesson.', amount: `+${amount}`, tone: 'pos' };
    case 'allowance':
      return { ico: 'in', icon: 'i-calendar', title: 'Your parent or guardian added money', detail: 'It went into your jar.', amount: `+${amount}`, tone: 'pos' };
    case 'goal':
      return { ico: 'goal', icon: 'i-target', title: 'You saved for a goal', detail: thing ? `It went to “${thing}”.` : 'It went to a family goal.', amount, tone: '' };
    case 'refused':
      return {
        ico: 'no',
        icon: 'i-info',
        title: `The shop said no${thing ? ` to ${thing}` : ''}`,
        detail: `${WHY_NO[event.reason] ?? 'The shop did not sell it this time.'} Nothing was taken from your jar.`,
        amount: '',
        tone: '',
      };
    default:
      return { ico: 'out', icon: 'i-bag', title: thing ? `You bought ${thing}` : 'You bought something', detail: event.shop ? `From ${event.shop}.` : '', amount: `−${amount}`, tone: 'neg' };
  }
}

/** Events (newest first) -> [{ label: 'Today', events: [...] }, ...]. */
export function byDay(events) {
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const groups = [];
  for (const event of events) {
    const date = new Date(event.time);
    const key = date.toDateString();
    const label =
      key === today.toDateString() ? 'Today'
      : key === yesterday.toDateString() ? 'Yesterday'
      : date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    const last = groups[groups.length - 1];
    if (last && last.key === key) last.events.push(event);
    else groups.push({ key, label, events: [event] });
  }
  return groups;
}

export const timeOf = (iso) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

/** Total of one kind of event, as a positive microCCD bigint. */
export const sumOf = (events, type) => events.filter((e) => e.type === type).reduce((total, e) => total + abs(e.amountMicroCcd), 0n);

/** How many beans to draw in the jar (0 to 12): one bean for every half CCD, and a full jar from 6 CCD. */
export function jarFill(balanceMicroCcd) {
  const micro = BigInt(balanceMicroCcd ?? '0');
  if (micro <= 0n) return 0;
  const beans = (micro + 499_999n) / 500_000n;
  return Number(beans > 12n ? 12n : beans);
}

/**
 * Lessons, goals and family-shop items for one agent. These parts of the API may not be running:
 * anything that fails or looks wrong comes back as null ("nothing to show yet"), never as sample data.
 */
export function useExtras(tokenId) {
  const lessonsApi = useApi(`/lessons?agent=${tokenId}`);
  const goalsApi = useApi(`/goals?agent=${tokenId}`);
  const familyApi = useApi('/shops/family/items');
  const lessons = Array.isArray(lessonsApi.data?.lessons)
    ? lessonsApi.data.lessons.filter((l) => l && typeof l.id === 'string' && typeof l.title === 'string' && l.enabled !== false)
    : null;
  const goals = Array.isArray(goalsApi.data?.goals)
    ? goalsApi.data.goals.filter((g) => g && typeof g.id === 'string' && typeof g.name === 'string' && /^\d+$/.test(String(g.targetMicroCcd)) && BigInt(g.targetMicroCcd) > 0n)
    : null;
  const names = {};
  for (const lesson of lessons ?? []) names[lesson.id] = lesson.title;
  for (const goal of goals ?? []) names[goal.id] = goal.name;
  for (const item of Array.isArray(familyApi.data?.items) ? familyApi.data.items : []) if (item?.id && item?.name) names[item.id] = item.name;
  const reload = () => {
    lessonsApi.reload();
    goalsApi.reload();
    familyApi.reload();
  };
  return { lessons, goals, names, reload };
}

/** Whole percent of a goal that is saved, 0 to 100. */
export function goalPercent(goal) {
  const target = BigInt(goal.targetMicroCcd);
  const saved = BigInt(/^\d+$/.test(String(goal.savedMicroCcd)) ? goal.savedMicroCcd : '0');
  const pct = Number((saved * 100n) / target);
  return Math.max(0, Math.min(100, pct));
}
