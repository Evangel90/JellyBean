'use client';
// The rich parts of the agent's replies in the child's chat: an item, a receipt, a kind "no",
// a lesson and a goal. Each one is drawn from a card the API sent with the reply.
import Link from 'next/link';
import { ExplorerLink } from '@/components/Bits';
import { kidHref } from '@/components/ChildShell';
import { ageLabel, lookOf } from '@/components/shop/catalogue';
import { ccd } from '@/lib/live';
import { goalPercent } from './words';

const WIDE = { alignSelf: 'flex-start', width: '100%', maxWidth: 480 };
const amount = (micro) => (/^\d+$/.test(String(micro)) ? ccd(micro) : null);

function ItemCard({ card, onAnswer }) {
  const look = lookOf(card.id, 'kid');
  const price = amount(card.priceMicroCcd);
  return (
    <div className="col" style={{ ...WIDE, gap: 10 }}>
      <div className="card row" style={{ gap: 14, borderWidth: 2, padding: 14 }}>
        <span style={{ width: 64, height: 64, borderRadius: 16, background: look.bg, display: 'grid', placeItems: 'center', flex: 'none' }}>
          <span className={`ic ${look.icon}`} aria-hidden="true" style={{ color: look.fg, width: 30, height: 30 }}></span>
        </span>
        <div className="col grow" style={{ gap: 4 }}>
          <strong style={{ fontSize: 17, overflowWrap: 'anywhere' }}>{card.name}</strong>
          <span className="row wrap" style={{ gap: 8 }}>
            {price ? <span className="amt">{price}<span className="cur">CCD</span></span> : null}
            <span className="age">{ageLabel(card.minAge)}</span>
          </span>
          {card.shopName ? <span className="t-sm t-3">{card.shopName}</span> : null}
        </div>
      </div>
      {card.offer && onAnswer ? (
        <div className="row wrap" style={{ gap: 10 }}>
          <button type="button" className="btn btn-primary" onClick={() => onAnswer('Yes, buy it')}>Yes, buy it</button>
          <button type="button" className="btn btn-secondary" onClick={() => onAnswer('Not now')}>Not now</button>
        </div>
      ) : null}
    </div>
  );
}

function ReceiptCard({ card }) {
  const price = amount(card.item?.priceMicroCcd);
  const left = amount(card.balanceMicroCcd);
  return (
    <div className="card col" style={{ ...WIDE, gap: 8, borderWidth: 2 }}>
      <strong className="row" style={{ gap: 8 }}>
        <span className="ic i-check" aria-hidden="true" style={{ color: 'var(--pos)' }}></span>
        Receipt
      </strong>
      <div className="row between" style={{ gap: 12 }}>
        <span style={{ overflowWrap: 'anywhere', minWidth: 0 }}>{card.item?.name ?? 'Your item'}</span>
        {price ? <span className="amt">−{price}<span className="cur">CCD</span></span> : null}
      </div>
      {card.item?.shopName ? (
        <div className="row between t-sm t-2"><span>From</span><span>{card.item.shopName}</span></div>
      ) : null}
      {left ? (
        <div className="row between t-sm t-2"><span>Jar now</span><span>{left} CCD</span></div>
      ) : null}
      {card.explorerUrl ? <ExplorerLink href={card.explorerUrl}>See the record</ExplorerLink> : null}
    </div>
  );
}

const NO_TITLE = {
  age_gate: 'That one is for older kids',
  over_cap: 'That one is too big for one go',
  paused: 'Buying is paused',
  unsure: 'Something went wrong',
  not_reached: 'I could not reach the shop',
};

function RefusalCard({ card, agent }) {
  const problem = card.reason === 'unsure' || card.reason === 'not_reached';
  return (
    <div className="refusal" style={{ ...WIDE, maxWidth: 520 }}>
      <span className="ri"><span className={`ic ${problem ? 'i-alert' : 'i-info'} lg`} aria-hidden="true"></span></span>
      <div className="col" style={{ gap: 8 }}>
        <h4 style={{ fontSize: 18 }}>{NO_TITLE[card.reason] ?? 'Not this time'}</h4>
        <p style={{ fontSize: 16 }}>{card.detail}</p>
        {problem ? null : <p style={{ fontSize: 16 }}>Nothing was taken from your jar.</p>}
        <div className="row wrap" style={{ gap: 10 }}>
          {card.reason === 'over_cap' ? (
            <Link className="btn btn-secondary btn-sm" href={kidHref('/kid/goals', agent)}>
              <span className="ic i-target sm" aria-hidden="true"></span>
              Save for it
            </Link>
          ) : null}
          {card.auditUrl ? <ExplorerLink href={card.auditUrl}>See the record</ExplorerLink> : null}
        </div>
      </div>
    </div>
  );
}

function LessonCard({ card, agent }) {
  const reward = amount(card.rewardMicroCcd);
  const facts = [typeof card.steps === 'number' ? `${card.steps} steps` : null, reward ? `earn ${reward} CCD` : null].filter(Boolean).join(' · ');
  return (
    <Link className="lesson" href={kidHref(`/kid/lesson?lesson=${encodeURIComponent(card.id)}`, agent)} style={{ ...WIDE, textDecoration: 'none', color: 'inherit' }}>
      <span className="art" style={{ background: 'var(--brand-soft)', color: 'var(--brand-ink)' }}>
        <span className="ic i-book lg" aria-hidden="true"></span>
      </span>
      <div className="grow">
        <span className="t-sm t-3">{card.status === 'done' ? 'Lesson · done' : 'Lesson'}</span>
        <div><strong style={{ overflowWrap: 'anywhere' }}>{card.title}</strong></div>
        {facts ? <div className="t-sm t-3">{facts}</div> : null}
      </div>
      <span className="ic i-chevron lg" aria-hidden="true"></span>
    </Link>
  );
}

function GoalCard({ card, agent }) {
  const target = amount(card.targetMicroCcd);
  if (!target || BigInt(card.targetMicroCcd) <= 0n) return null;
  const pct = goalPercent(card);
  const mine = amount(card.mineMicroCcd);
  return (
    <Link className="card col" href={kidHref('/kid/goals', agent)} style={{ ...WIDE, gap: 10, borderWidth: 2, textDecoration: 'none', color: 'inherit' }}>
      <span className="row" style={{ gap: 8 }}>
        <span className="ic i-target" aria-hidden="true" style={{ color: 'var(--brand-ink)' }}></span>
        <strong style={{ overflowWrap: 'anywhere' }}>{card.name}</strong>
        {card.status === 'paid' ? <span className="pill pill-active" style={{ marginLeft: 'auto', flex: 'none' }}>Finished</span> : null}
      </span>
      <div className="progress" role="progressbar" aria-label={`${card.name}: ${pct} percent saved`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <span style={{ width: `${pct}%` }}></span>
      </div>
      <span className="t-sm t-2">
        {amount(card.savedMicroCcd) ?? '0.00'} of {target} CCD saved{mine && BigInt(card.mineMicroCcd) > 0n ? ` · you added ${mine} CCD` : ''}
      </span>
    </Link>
  );
}

/**
 * @param card      one card from the chat API
 * @param agent     agent token id, kept in links
 * @param onAnswer  given only for the newest reply: called with the child's answer to an offer
 */
const GO_PATHS = { home: '/kid', lessons: '/kid/lesson', shop: '/kid/shop', goals: '/kid/goals', jar: '/kid/activity' };
const GO_ICONS = { home: 'i-home', lessons: 'i-book', lesson: 'i-book', shop: 'i-store', goals: 'i-target', jar: 'i-clock' };

/** Where a "go" card leads, or null when it names a page this app does not have. */
export function goHref(card, agent) {
  if (card?.type !== 'go') return null;
  if (card.page === 'lesson') return card.lessonId ? kidHref(`/kid/lesson?lesson=${encodeURIComponent(card.lessonId)}`, agent) : null;
  return GO_PATHS[card.page] ? kidHref(GO_PATHS[card.page], agent) : null;
}

function GoCard({ card, agent, opening }) {
  const href = goHref(card, agent);
  if (!href) return null;
  return (
    <Link className="lesson" href={href} style={{ ...WIDE, textDecoration: 'none', color: 'inherit' }}>
      <span className="art" style={{ background: 'var(--brand-soft)', color: 'var(--brand-ink)' }}>
        <span className={`ic ${GO_ICONS[card.page] ?? 'i-chevron'} lg`} aria-hidden="true"></span>
      </span>
      <div className="grow">
        <span className="t-sm t-3" role={opening ? 'status' : undefined}>{opening ? 'Opening…' : card.page === 'lesson' ? 'Open the lesson' : 'Open'}</span>
        <div><strong style={{ overflowWrap: 'anywhere' }}>{card.label}</strong></div>
      </div>
      <span className="ic i-chevron lg" aria-hidden="true"></span>
    </Link>
  );
}

export function ChatCard({ card, agent, onAnswer, opening }) {
  switch (card?.type) {
    case 'item': return <ItemCard card={card} onAnswer={onAnswer} />;
    case 'receipt': return <ReceiptCard card={card} />;
    case 'refusal': return <RefusalCard card={card} agent={agent} />;
    case 'lesson': return <LessonCard card={card} agent={agent} />;
    case 'goal': return <GoalCard card={card} agent={agent} />;
    case 'go': return <GoCard card={card} agent={agent} opening={opening} />;
    default: return null;
  }
}
