'use client';
// The one celebration in the product: a reward landing in the jar. A bean drops in, the jar gains a bean
// and the number counts up. With reduced motion everything simply shows its final state.
import { useEffect, useState } from 'react';
import { Bean, Jar } from '@/components/art/Bean';
import { ExplorerLink } from '@/components/Bits';
import { ccd, shortHash } from '@/lib/live';

const CSS = `
.lsn-stage{position:relative;width:min(180px,46vw);flex:none}
.lsn-stage svg{display:block;width:100%;height:auto}
.lsn-drop{position:absolute;left:50%;top:-18%;width:30%;margin-left:-15%;opacity:0;animation:lsn-drop 900ms cubic-bezier(.5,0,.8,.4) 150ms 1 both}
.lsn-drop svg{width:100%;height:auto}
.lsn-pop{animation:lsn-pop 520ms cubic-bezier(.34,1.56,.64,1) 950ms 1 both}
.lsn-plus{animation:lsn-rise 480ms cubic-bezier(.2,.8,.2,1) 1050ms 1 both}
@keyframes lsn-drop{0%{opacity:0;transform:translateY(-40%) rotate(-30deg)}15%{opacity:1}80%{opacity:1}100%{opacity:0;transform:translateY(190%) rotate(40deg)}}
@keyframes lsn-pop{0%{transform:scale(1)}45%{transform:scale(1.06)}100%{transform:scale(1)}}
@keyframes lsn-rise{0%{opacity:0;transform:translateY(8px)}100%{opacity:1;transform:none}}
@media (prefers-reduced-motion: reduce){.lsn-drop{display:none}.lsn-pop,.lsn-plus{animation:none}}
`;

const BEAN_MICRO = 500_000; // one bean drawn in the jar for each half CCD, up to a full jar
const beansFor = (micro) => Math.max(0, Math.min(12, Math.ceil(Number(micro) / BEAN_MICRO)));

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return reduced;
}

/** Counts from `from` to `to` (numbers of microCCD) once the bean has landed. */
function useCountUp(from, to, still) {
  const [value, setValue] = useState(from);
  useEffect(() => {
    if (still || from === to) {
      setValue(to);
      return undefined;
    }
    let frame;
    let start;
    const DELAY = 950;
    const LENGTH = 900;
    const tick = (time) => {
      start ??= time;
      const t = Math.min(1, Math.max(0, (time - start - DELAY) / LENGTH));
      const eased = 1 - (1 - t) ** 3;
      setValue(Math.round(from + (to - from) * eased));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [from, to, still]);
  return value;
}

/**
 * @param rewardMicroCcd  what was paid
 * @param beforeMicroCcd  the jar before the reward (may be null if the balance could not be read)
 * @param afterMicroCcd   the jar after the reward (may be null)
 * @param explorerUrl     the payment on the block explorer
 * @param transaction     the payment's hash
 */
export function RewardMoment({ rewardMicroCcd, beforeMicroCcd, afterMicroCcd, explorerUrl, transaction }) {
  const reduced = useReducedMotion();
  const known = beforeMicroCcd != null && afterMicroCcd != null;
  const from = known ? Number(beforeMicroCcd) : 0;
  const to = known ? Number(afterMicroCcd) : Number(rewardMicroCcd);
  const shown = useCountUp(from, to, reduced);
  const landed = reduced || shown > from || from === to;
  const after = Math.max(1, beansFor(to));
  const before = Math.max(0, Math.min(after - 1, beansFor(from)));

  return (
    <div className="col" style={{ alignItems: 'center', gap: 16, textAlign: 'center' }}>
      <style>{CSS}</style>
      <div className="lsn-stage" role="img" aria-label={known ? `Your jar now holds ${ccd(afterMicroCcd)} CCD` : 'Your jar with a new bean in it'}>
        <span className="lsn-drop" aria-hidden="true"><Bean color="honey" size={54} /></span>
        <div className="lsn-pop"><Jar fill={landed ? after : before} size={180} /></div>
      </div>
      <div className="col" style={{ alignItems: 'center', gap: 6 }}>
        <span className="t-label" style={{ fontSize: 14 }}>{known ? 'In my jar' : 'Added to my jar'}</span>
        <span className="amt xl" aria-hidden="true">{ccd(shown)}<span className="cur">CCD</span></span>
        <span className="pill pill-active lsn-plus"><span className="ic i-gift" aria-hidden="true"></span>+{ccd(rewardMicroCcd)} CCD reward</span>
      </div>
      {explorerUrl ? (
        <span className="t-xs t-3 row wrap" style={{ gap: 6, justifyContent: 'center' }}>
          <span className="testnet">Testnet</span>
          <ExplorerLink href={explorerUrl}>See the payment {shortHash(transaction)}</ExplorerLink>
        </span>
      ) : null}
    </div>
  );
}
