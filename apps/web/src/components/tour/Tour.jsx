'use client';
// The demo tour: a guide that walks a first-time visitor through the demo family, one stop at a time,
// lighting up the part of the page it is talking about. It lives in the root layout, so it carries
// on while the visitor moves between pages, and it remembers where it was across a full reload.
//
// It opens by itself the first time someone lands on the demo family's home page, and again from
// "Take the tour". It never opens for a real family. The page under it stays usable: the visitor can
// press the real buttons while the guide is open.
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Bean } from '@/components/art/Bean';
import { useTheme } from '@/lib/theme';
import { STEPS, indexOf } from './steps';
import './tour.css';

const RUN_KEY = 'jb-tour'; // { step, agent, item } while a tour is open
const SEEN_KEY = 'jb-tour-seen'; // set once the tour has opened by itself on this browser
const START = 'jb-tour:start';
const FIND_MS = 5000; // how long to wait for a page to show the part a stop points at
const EDGE = 12;
const PAD = 8;

/** Opens the tour from its first stop. Safe to call from any screen. */
export function startTour() {
  window.dispatchEvent(new Event(START));
}

const stored = (key) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};
const store = (key, value) => {
  try {
    if (value == null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Storage can be blocked. The tour then lasts until the next full reload.
  }
};

/** The lowest age in a band such as "8-12". */
const youngest = (ageBand) => Number(String(ageBand ?? '').split('-')[0]) || 0;

/**
 * Which agent and which shop item the tour uses: an active agent with money in its jar, and
 * something that agent is allowed to buy, so pressing Pay on the shop stop ends in a sale.
 */
async function pickCast() {
  const read = (path) => fetch(path).then((res) => (res.ok ? res.json() : null)).catch(() => null);
  const [family, shop] = await Promise.all([read('/api/family'), read('/api/shops/outside/items')]);
  const agents = (family?.agents ?? []).filter((a) => a.status !== 'revoked');
  const richest = (list) => [...list].sort((a, b) => Number(b.balanceMicroCcd ?? 0) - Number(a.balanceMicroCcd ?? 0))[0];
  const agent = richest(agents.filter((a) => a.status === 'active')) ?? richest(agents);
  const items = shop?.items ?? [];
  const allowed = agent
    ? items.filter((item) => {
        const price = Number(item.priceMicroCcd);
        const limit = Number(agent.maxPerPurchaseMicroCcd ?? 0);
        return (item.minAge ?? 0) <= youngest(agent.ageBand) && (!limit || price <= limit) && price <= Number(agent.balanceMicroCcd ?? 0);
      })
    : [];
  return { agent: agent ? String(agent.tokenId) : null, item: (allowed[0] ?? items[0])?.id ?? null };
}

/** Where the card goes for a lit-up part at `rect`, given the card's own size. */
function place(rect, card, view) {
  const width = Math.min(card.width, view.width - EDGE * 2);
  const clampX = (x) => Math.max(EDGE, Math.min(x, view.width - width - EDGE));
  const clampY = (y) => Math.max(EDGE, Math.min(y, view.height - card.height - EDGE));
  const gap = PAD + 12;
  if (view.width < 640) {
    // A phone: the card is a sheet, on whichever half of the screen the lit-up part is not.
    // The lit-up part is scrolled to the top of the screen, so the sheet is at the bottom unless the part cannot move (a bar fixed to the bottom).
    return rect.top > view.height * 0.45 ? { left: EDGE, top: EDGE, sheet: 'top' } : { left: EDGE, top: Math.max(EDGE, view.height - card.height - EDGE), sheet: 'bottom' };
  }
  if (view.height - rect.bottom >= card.height + gap + EDGE) return { left: clampX(rect.left), top: rect.bottom + gap };
  if (rect.top >= card.height + gap + EDGE) return { left: clampX(rect.left), top: rect.top - gap - card.height };
  if (view.width - rect.right >= width + gap + EDGE) return { left: rect.right + gap, top: clampY(rect.top) };
  if (rect.left >= width + gap + EDGE) return { left: rect.left - gap - width, top: clampY(rect.top) };
  // No room beside it (a part as tall as the screen): sit in the corner, over it.
  return { left: view.width - width - EDGE, top: Math.max(EDGE, view.height - card.height - EDGE) };
}

export default function Tour() {
  const pathname = usePathname();
  const router = useRouter();
  const theme = useTheme();
  const [run, setRun] = useState(null);
  const [rect, setRect] = useState(null); // the lit-up part, in viewport coordinates
  const [searching, setSearching] = useState(false);
  const [away, setAway] = useState(false); // the visitor wandered off the stop's page
  const [size, setSize] = useState({ width: 380, height: 300 });
  const [view, setView] = useState({ width: 1280, height: 800 });
  const card = useRef(null);
  const cast = useRef(null); // the promise that fills in agent and item
  const moving = useRef(false); // the tour itself is changing page
  const asked = useRef(false);

  const save = useCallback((next) => {
    setRun(next);
    store(RUN_KEY, next ? JSON.stringify(next) : null);
  }, []);

  const begin = useCallback(() => {
    store(SEEN_KEY, '1');
    const first = { step: 0, agent: null, item: null };
    save(first);
    cast.current = pickCast().then((found) => {
      setRun((now) => {
        if (!now) return now;
        const next = { ...now, ...found };
        store(RUN_KEY, JSON.stringify(next));
        return next;
      });
      return found;
    });
    if (window.location.pathname !== '/parent') {
      moving.current = true;
      router.push('/parent');
    }
  }, [router, save]);

  // Pick up a tour that was open before a reload, and listen for "Take the tour".
  useEffect(() => {
    try {
      const saved = JSON.parse(stored(RUN_KEY) ?? 'null');
      if (saved && Number.isInteger(saved.step) && STEPS[saved.step]) setRun({ step: saved.step, agent: saved.agent ?? null, item: saved.item ?? null });
    } catch {
      store(RUN_KEY, null);
    }
    window.addEventListener(START, begin);
    return () => window.removeEventListener(START, begin);
  }, [begin]);

  // The first time the demo family's home opens on this browser, the tour opens with it.
  useEffect(() => {
    if (pathname !== '/parent' || run || asked.current || stored(SEEN_KEY) || stored(RUN_KEY)) return;
    asked.current = true;
    fetch('/sign-in/who')
      .then((res) => (res.ok ? res.json() : null))
      .then((who) => {
        if (who?.demo && !stored(SEEN_KEY)) begin();
      })
      .catch(() => null);
  }, [pathname, run, begin]);

  const step = run ? STEPS[run.step] : null;
  const here = Boolean(step && step.at.test(pathname));

  // Follow the visitor. If they did what a stop asked (tapped a child, opened an agent) they are now
  // on a later stop's page, so the tour moves there with them.
  useEffect(() => {
    if (!run || !step) return;
    if (here) {
      moving.current = false;
      return;
    }
    // A kid page that needs a child chosen first sends the browser to "Who's here?".
    if (pathname === '/kid/who' && step.side === 'kid') return void save({ ...run, step: indexOf('who') });
    if (moving.current) return;
    const ahead = STEPS.findIndex((s, i) => i > run.step && s.at.test(pathname));
    if (ahead > -1) save({ ...run, step: ahead });
  }, [pathname, run, step, here, save]);

  // Off the stop's page for more than a moment: shrink to a small "tour paused" bar.
  useEffect(() => {
    if (!run || here) return void setAway(false);
    const timer = setTimeout(() => setAway(true), 1500);
    return () => clearTimeout(timer);
  }, [run, here, pathname]);

  // Find the part this stop points at, bring it into view and keep track of where it is.
  useEffect(() => {
    setRect(null);
    if (!step || !here || !step.target) return void setSearching(false);
    setSearching(true);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const started = Date.now();
    let element = null;
    let lastHeight = 0;
    let frame = 0;
    let stopped = false;
    // On a phone the guide is a sheet over the bottom half, so the part goes to the top; on a wide screen it goes to the middle.
    const show = () => element.scrollIntoView({ block: window.innerWidth < 640 || element.getBoundingClientRect().height > window.innerHeight * 0.7 ? 'start' : 'center', behavior: calm ? 'auto' : 'smooth' });
    const tick = () => {
      if (stopped) return;
      if (!element || !element.isConnected) {
        element = document.querySelector(step.target);
        if (element) {
          lastHeight = element.getBoundingClientRect().height;
          show();
        }
      }
      if (element) {
        const box = element.getBoundingClientRect();
        // A page that is still loading grows under the guide; follow it for the first few seconds.
        if (Math.abs(box.height - lastHeight) > 40 && Date.now() - started < 4000) {
          lastHeight = box.height;
          show();
        }
        setSearching(false);
        setRect((old) => (old && old.top === box.top && old.left === box.left && old.width === box.width && old.height === box.height ? old : { top: box.top, left: box.left, width: box.width, height: box.height, right: box.right, bottom: box.bottom }));
      } else if (Date.now() - started > FIND_MS) {
        setSearching(false); // the page has no such part right now; the card shows in the middle instead
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      stopped = true;
      cancelAnimationFrame(frame);
    };
  }, [step, here]);

  useEffect(() => {
    const measure = () => setView({ width: window.innerWidth, height: window.innerHeight });
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  useLayoutEffect(() => {
    if (!card.current) return;
    const box = card.current.getBoundingClientRect();
    setSize((old) => (Math.abs(old.width - box.width) < 1 && Math.abs(old.height - box.height) < 1 ? old : { width: box.width, height: box.height }));
  });

  const end = useCallback(() => save(null), [save]);

  /** Leaves child mode. False when this server asks for the family passcode to do it. */
  const leaveChildMode = async () => {
    try {
      const res = await fetch('/kid/session/leave', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' });
      return res.ok;
    } catch {
      return false;
    }
  };

  const [busy, setBusy] = useState(false);
  const go = async (index) => {
    if (!run || busy || index < 0) return;
    setBusy(true);
    try {
      if (index >= STEPS.length) {
        // The last stop is on a child's page; "Back to the parent pages" has to leave child mode first.
        const left = await leaveChildMode();
        end();
        return void window.location.assign(left ? '/parent' : '/kid/who?parent=1');
      }
      const target = STEPS[index];
      let people = { agent: run.agent, item: run.item };
      if ((!people.agent || !people.item) && target.href.length) {
        people = (await (cast.current ?? (cast.current = pickCast()))) ?? people;
        if (!people.agent) return; // the demo family could not be read; stay on this stop
      }
      const next = { step: index, agent: people.agent, item: people.item };
      const href = target.href(people);
      // Parent pages are closed in child mode, so going back to one means leaving it.
      if (step.side === 'kid' && target.side !== 'kid') {
        if (!(await leaveChildMode())) return void window.location.assign('/kid/who?parent=1');
        moving.current = true; // or the tour would follow the visitor straight back to this page
        save(next);
        return void window.location.assign(href);
      }
      save(next);
      if (!target.at.test(pathname) || href.includes('?')) {
        moving.current = true;
        router.push(href);
      }
    } finally {
      setBusy(false);
    }
  };

  // Keys: Escape ends the tour, the arrows move between stops (unless the visitor is typing).
  const keys = useRef(null);
  keys.current = (event) => {
    if (!run || away) return;
    if (event.key === 'Escape') return void end();
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName ?? '') || event.target?.isContentEditable) return;
    if (event.key === 'ArrowRight' && !step.wait) go(run.step + 1);
    if (event.key === 'ArrowLeft' && run.step > 0) go(run.step - 1);
  };
  useEffect(() => {
    const onKey = (event) => keys.current?.(event);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // A new stop is announced by moving focus to its card.
  const shown = Boolean(run && here && !searching);
  useEffect(() => {
    if (shown) card.current?.focus({ preventScroll: true });
  }, [shown, run?.step]);

  if (!run || !step) return null;

  if (!here) {
    if (!away) return null;
    return (
      <div className="jb jb-tour" data-theme={theme}>
        <div className="tour-paused" role="status">
          <Bean color="grape" face mood="wink" size={30} />
          <span className="grow">Tour paused at stop {run.step + 1} of {STEPS.length}</span>
          <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => go(run.step)}>Carry on</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={end}>End</button>
        </div>
      </div>
    );
  }

  if (searching) return <div className="jb jb-tour" data-theme={theme}><div className="tour-veil" aria-hidden="true"></div></div>;

  const lit = rect
    ? { top: Math.max(4, rect.top - PAD), left: Math.max(4, rect.left - PAD), right: Math.min(view.width - 4, rect.right + PAD), bottom: Math.min(view.height - 4, rect.bottom + PAD) }
    : null;
  const spot = lit ? place({ top: lit.top, left: lit.left, right: lit.right, bottom: lit.bottom, height: lit.bottom - lit.top, width: lit.right - lit.left }, size, view) : null;
  const last = run.step === STEPS.length - 1;

  return (
    <div className="jb jb-tour" data-theme={theme}>
      {lit ? (
        <div className="tour-light" aria-hidden="true" style={{ top: lit.top, left: lit.left, width: Math.max(0, lit.right - lit.left), height: Math.max(0, lit.bottom - lit.top) }}></div>
      ) : (
        <div className="tour-scrim" aria-hidden="true"></div>
      )}
      <section
        key={step.id}
        ref={card}
        className={`tour-card ${spot ? (spot.sheet ? `sheet ${spot.sheet}` : 'beside') : 'middle'}`}
        style={spot ? { top: spot.top, left: spot.left } : undefined}
        role="dialog"
        aria-labelledby="tour-title"
        aria-describedby="tour-body"
        tabIndex={-1}
      >
        <header className="tour-head">
          <Bean color="grape" face mood={last ? 'wink' : 'happy'} size={38} />
          <span className="tour-count">Stop {run.step + 1} of {STEPS.length}</span>
          <button type="button" className="btn btn-ghost btn-icon tour-x" aria-label="End the tour" title="End the tour" onClick={end}>
            <span className="ic i-x" aria-hidden="true"></span>
          </button>
        </header>
        <h2 className="tour-title" id="tour-title">{step.title}</h2>
        <p className="tour-body" id="tour-body">{step.body}</p>
        {step.points ? (
          <ul className="tour-points">{step.points.map((point) => <li key={point}><span className="ic i-check sm" aria-hidden="true"></span>{point}</li>)}</ul>
        ) : null}
        {step.chain ? (
          <p className="tour-chain"><span className="ic i-shield sm" aria-hidden="true"></span><span><strong>On Concordium:</strong> {step.chain}</span></p>
        ) : null}
        {step.tryIt ? (
          <p className="tour-try"><span className="ic i-play sm" aria-hidden="true"></span><span><strong>Try it:</strong> {step.tryIt}</span></p>
        ) : null}
        <div className="tour-bar" role="progressbar" aria-label="Tour progress" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={run.step + 1}>
          <span style={{ width: `${((run.step + 1) / STEPS.length) * 100}%` }}></span>
        </div>
        <footer className="tour-foot">
          {run.step === 0 ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={end}>Not now</button>
          ) : (
            <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => go(run.step - 1)}>Back</button>
          )}
          <span className="grow"></span>
          {last ? <button type="button" className="btn btn-ghost btn-sm" onClick={end}>Stay here</button> : null}
          {step.wait ? null : (
            <button type="button" className="btn btn-primary btn-sm" disabled={busy} onClick={() => go(run.step + 1)}>
              {step.next ?? 'Next'}
              {last ? null : <span className="ic i-chevron sm" aria-hidden="true"></span>}
            </button>
          )}
        </footer>
      </section>
    </div>
  );
}
