// Shared by the shop screens: how a catalogue item is drawn, and the plain words for a shop's "no".
import { band, ccd } from '@/lib/live';
import { hasPicture } from './pictures';

// Picture for each item: an icon and two colour pairs (the shop's own muted palette, and the child app's).
const LOOKS = {
  'book-001': { icon: 'i-book', store: ['#E8E1F2', '#4B3A84'], kid: ['#E9E3FF', '#5236C8'] },
  'starmap-001': { icon: 'i-target', store: ['#DDE4EA', '#2D4A62'], kid: ['#DCEEFC', '#1D5CB4'] },
  'seeds-001': { icon: 'i-gift', store: ['#F2DCCF', '#B5532E'], kid: ['#DCF2E6', '#12704F'] },
  'kite-001': { icon: 'i-play', store: ['#E4E9DE', '#1F3D2B'], kid: ['#DCEEFC', '#1D5CB4'] },
  'puzzle-001': { icon: 'i-gift', store: ['#F1E6C9', '#7A5A12'], kid: ['#FCEFCC', '#8A5300'] },
  'game-13': { icon: 'i-play', store: ['#DDE4EA', '#2D4A62'], kid: ['#FBE3E7', '#AF2440'] },
  'console-001': { icon: 'i-gift', store: ['#F2DCCF', '#B5532E'], kid: ['#FFE7D7', '#9E4116'] },
};
const SPARE = [
  { icon: 'i-gift', store: ['#E4E9DE', '#1F3D2B'], kid: ['#E9E3FF', '#5236C8'] },
  { icon: 'i-bag', store: ['#F1E6C9', '#7A5A12'], kid: ['#FCEFCC', '#8A5300'] },
  { icon: 'i-store', store: ['#DDE4EA', '#2D4A62'], kid: ['#DCF2E6', '#12704F'] },
];

/** { icon, bg, fg } for an item. `palette` is 'store' or 'kid'. Unknown items get a steady spare look. */
export function lookOf(id, palette = 'store') {
  const look = LOOKS[id] ?? SPARE[[...String(id)].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % SPARE.length];
  const [bg, fg] = look[palette];
  return { icon: look.icon, bg, fg };
}

// Which drawing each of the outside shop's items gets. Family shop items name their own picture.
const PICTURE_BY_ID = {
  'book-001': 'book',
  'starmap-001': 'map',
  'seeds-001': 'seeds',
  'kite-001': 'kite',
  'puzzle-001': 'puzzle',
  'game-13': 'game',
  'console-001': 'console',
};

/** The key of the drawing for an item (see pictures.jsx). Items we know nothing about get a shopping bag. */
export function pictureOf(item) {
  if (item?.picture && hasPicture(item.picture)) return item.picture;
  return PICTURE_BY_ID[item?.id] ?? (item?.kind === 'treat' ? 'star' : 'bag');
}

export const ageLabel = (minAge) => (minAge ? `${minAge}+` : 'All ages');

/** Lowest age in a band such as "8-12". The shop's guard uses the lowest age too. */
export function lowestAge(ageBand) {
  const match = ageBand?.match(/^(\d{1,2})(?:-\d{1,2})?$/);
  return match ? Number(match[1]) : null;
}

/** An amount as a child reads it everywhere else on their screens: "2.00 CCD", "1.50 CCD". */
export const plain = (micro) => `${ccd(micro)} CCD`;

/**
 * Whether this agent could buy the item, judged the way the shop will judge it.
 * This only decides what the child's screen shows; the shop still checks for itself.
 * Returns { can } or { can: false, code, why, saveable }.
 */
export function eligibility(item, agent) {
  const price = BigInt(item.priceMicroCcd);
  const cap = agent.maxPerPurchaseMicroCcd ? BigInt(agent.maxPerPurchaseMicroCcd) : null;
  const balance = BigInt(agent.balanceMicroCcd ?? '0');
  if (agent.status !== 'active') return { can: false, code: 'paused', why: 'Buying is paused' };
  if (item.minAge != null) {
    const age = lowestAge(agent.ageBand);
    if (age == null || age < item.minAge) return { can: false, code: 'age_gate', why: `For ages ${item.minAge} and up` };
  }
  if (cap == null) return { can: false, code: 'over_cap', why: 'Your parent or guardian has not set a limit yet' };
  if (price > cap) return { can: false, code: 'over_cap', why: `More than ${plain(cap)} at a time. Ask your parent or guardian` };
  if (price > balance) return { can: false, code: 'short', why: `You need ${plain(price - balance)} more`, saveable: true };
  return { can: true };
}

// A shop's reason code -> what the shop tells the buyer, and what Bean tells the child.
// `i` is the item, `a` what is known about the agent (may be missing on the shop's side).
const WORDS = {
  age_gate: {
    short: 'age limit',
    shop: (i, a) => `${i.name} is for ages ${i.minAge ?? '?'} and up${a?.ageBand ? `, and this agent’s age band is ${band(a.ageBand)}` : ''}.`,
    kid: (i, a) => `${i.name} is for ages ${i.minAge ?? '?'} and up.${a?.ageBand ? ` You are in the ${band(a.ageBand)} group.` : ''}`,
  },
  over_cap: {
    short: 'over the agent’s limit',
    shop: (i, a) =>
      a?.maxPerPurchaseMicroCcd
        ? `${i.name} costs ${ccd(i.priceMicroCcd)} CCD. This agent can spend up to ${ccd(a.maxPerPurchaseMicroCcd)} CCD per purchase.`
        : `${i.name} costs ${ccd(i.priceMicroCcd)} CCD, which is above the limit set for this agent.`,
    kid: (i, a) =>
      a?.maxPerPurchaseMicroCcd
        ? `${i.name} costs ${plain(i.priceMicroCcd)}. You can spend up to ${plain(a.maxPerPurchaseMicroCcd)} at a time.`
        : `${i.name} costs more than you can spend at a time.`,
  },
  paused: {
    short: 'agent paused',
    shop: () => 'This agent is paused by its parent or guardian, so no shop can take payment from it for now.',
    kid: () => 'Your parent or guardian has paused buying for now. You can ask them about it.',
  },
  revoked: {
    short: 'agent revoked',
    shop: () => 'This agent has been revoked by its owner and can no longer pay.',
    kid: () => 'I can’t buy things any more. Please talk to your parent or guardian.',
  },
  no_adult_proof: {
    short: 'no verified adult',
    shop: () => 'We only sell to agents with a verified adult behind them, and none is recorded for this one yet.',
    kid: () => 'This shop needs a parent or guardian check first. Please ask your parent or guardian.',
  },
  no_badge: { short: 'no badge', shop: () => 'No agent badge was presented.', kid: () => 'The shop could not see my badge.' },
  unknown_agent: {
    short: 'badge not recognised',
    shop: () => 'This badge does not belong to a registered agent.',
    kid: () => 'The shop did not know my badge. Please tell your parent or guardian.',
  },
  registry_unavailable: {
    short: 'badge check unavailable',
    shop: () => 'We could not check the badge just now, so we did not take payment. Please try again in a moment.',
    kid: () => 'The shop could not check my badge just now. We can try again later.',
  },
  wrong_wallet: {
    short: 'wrong wallet',
    shop: () => 'The payment did not come from the agent’s registered wallet.',
    kid: () => 'The shop could not take the payment. Please tell your parent or guardian.',
  },
  bad_memo: {
    short: 'unclear payment note',
    shop: () => 'The payment did not say what it was for, so we did not take it.',
    kid: () => 'The shop could not take the payment. Please tell your parent or guardian.',
  },
  payment_invalid: {
    short: 'payment not valid',
    shop: () => 'The payment could not be verified.',
    kid: () => 'The shop could not take the payment. We can try again later.',
  },
  settlement_failed: {
    short: 'payment failed',
    shop: () => 'The payment could not be completed.',
    kid: () => 'The payment did not go through. We can try again later.',
  },
};

/** Plain words for a refusal. `who` is 'shop' or 'kid'. */
export function refusalWords(reason, item, agent, who = 'shop') {
  const words = WORDS[reason];
  if (!words) return { short: 'the shop said no', text: who === 'kid' ? 'The shop said no this time.' : 'The purchase was refused.' };
  return { short: words.short, text: words[who](item, agent) };
}
